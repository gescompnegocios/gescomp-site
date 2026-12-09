-- Editor de documentos legais. Preparação local; não aplicar sem aprovação.
-- Mesmo formato que a página pública consegue mostrar. Executado antes de persistir.
create function public.politica_formato_valido(d jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare s jsonb; k text; tem_texto boolean; ids text[] := '{}';
begin
  if jsonb_typeof(d) is distinct from 'object' or octet_length(d::text) > 200000 then return false; end if;
  foreach k in array array['titulo','descricao','situacao','atualizadoEm','avisoDeMinuta'] loop
    if jsonb_typeof(d->k) is distinct from 'string' or (k <> 'avisoDeMinuta' and trim(d->>k) = '') then return false; end if;
  end loop;
  if d->>'situacao' not in ('minuta','final') or (d->>'situacao' = 'minuta' and trim(d->>'avisoDeMinuta') = '') then return false; end if;
  if d->>'situacao' = 'final' and strpos(d::text, '[A DEFINIR]') > 0 then return false; end if;
  if jsonb_typeof(d->'introducao') is distinct from 'array' or jsonb_typeof(d->'secoes') is distinct from 'array' then return false; end if;
  if not exists (select 1 from jsonb_array_elements_text(d->'introducao') t where trim(t) <> '')
     or exists (select 1 from jsonb_array_elements(d->'introducao') t where jsonb_typeof(t) <> 'string')
     or jsonb_array_length(d->'secoes') = 0 then return false; end if;
  for s in select value from jsonb_array_elements(d->'secoes') loop
    if jsonb_typeof(s->'id') is distinct from 'string' or jsonb_typeof(s->'titulo') is distinct from 'string'
       or trim(s->>'id') = '' or trim(s->>'titulo') = '' or (s->>'id') = any(ids) then return false; end if;
    ids := array_append(ids, s->>'id');
    if s ? 'aDefinir' and jsonb_typeof(s->'aDefinir') <> 'string' then return false; end if;
    tem_texto := coalesce(trim(s->>'aDefinir'), '') <> '';
    if tem_texto and d->>'situacao' = 'final' then return false; end if;
    foreach k in array array['paragrafos','itens','depois'] loop
      if not s ? k then continue; end if;
      if jsonb_typeof(s->k) is distinct from 'array' then return false; end if;
      if exists (select 1 from jsonb_array_elements(s->k) t where jsonb_typeof(t) <> 'string') then return false; end if;
      tem_texto := tem_texto or exists (select 1 from jsonb_array_elements_text(s->k) t where trim(t) <> '');
    end loop;
    if not tem_texto then return false; end if;
  end loop;
  return true;
end $$;
revoke all on function public.politica_formato_valido(jsonb) from public, anon, authenticated;

create table public.politicas_rascunhos (
  slug text primary key check (slug in ('privacidade','regras','privacidade-institucional')),
  conteudo jsonb not null,
  revisao bigint not null default 1,
  alterado_em timestamptz not null default now()
);
create table public.politicas_versoes (
  id bigint generated always as identity primary key,
  slug text not null check (slug in ('privacidade','regras','privacidade-institucional')),
  conteudo jsonb not null,
  publicado_em timestamptz not null default now(),
  revisao_origem bigint not null,
  resumo text not null check (length(trim(resumo)) between 1 and 300),
  unique (slug, revisao_origem),
  publicado_por uuid references auth.users(id) on delete set null
);
create index politicas_versoes_slug_id on public.politicas_versoes (slug, id desc);
alter table public.politicas_rascunhos enable row level security;
alter table public.politicas_versoes enable row level security;
revoke all on public.politicas_rascunhos, public.politicas_versoes from anon, authenticated;

create function public.politica_publicada(p_slug text)
returns table(id bigint, conteudo jsonb, publicado_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select v.id, v.conteudo, v.publicado_em from public.politicas_versoes v
  where v.slug = p_slug order by v.id desc limit 1
$$;
create function public.politica_admin(p_slug text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  return jsonb_build_object('rascunho', (select to_jsonb(r) from public.politicas_rascunhos r where r.slug = p_slug),
    'historico', (select coalesce(jsonb_agg(to_jsonb(v) order by v.id desc), '[]'::jsonb)
      from public.politicas_versoes v where v.slug = p_slug));
end $$;
create function public.politica_salvar(p_slug text, p_conteudo jsonb, p_revisao bigint)
returns bigint language plpgsql security definer set search_path = '' as $$
declare nova bigint;
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  if p_slug not in ('privacidade','regras','privacidade-institucional') or not public.politica_formato_valido(p_conteudo) then raise exception 'Documento inválido'; end if;
  if p_revisao = 0 then
    insert into public.politicas_rascunhos(slug, conteudo) values(p_slug, p_conteudo)
      on conflict do nothing returning revisao into nova;
  else
    update public.politicas_rascunhos set conteudo = p_conteudo, revisao = revisao + 1, alterado_em = now()
      where slug = p_slug and revisao = p_revisao returning revisao into nova;
  end if;
  if nova is null then raise exception 'Rascunho alterado por outra sessão; recarregue antes de salvar' using errcode = '40001'; end if;
  return nova;
end $$;
create function public.politica_publicar(p_slug text, p_revisao bigint, p_resumo text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare doc jsonb; nova bigint;
begin
  if not public.is_admin() then raise exception 'Acesso negado' using errcode = '42501'; end if;
  select conteudo into doc from public.politicas_rascunhos where slug = p_slug and revisao = p_revisao for update;
  if doc is null then raise exception 'Rascunho alterado por outra sessão; recarregue antes de publicar' using errcode = '40001'; end if;
  select id into nova from public.politicas_versoes where slug = p_slug and revisao_origem = p_revisao;
  if nova is not null then return nova; end if;
  doc := jsonb_set(doc, '{atualizadoEm}', to_jsonb(to_char(now() at time zone 'America/Sao_Paulo','DD/MM/YYYY')));
  insert into public.politicas_versoes(slug,conteudo,publicado_por,revisao_origem,resumo)
    values(p_slug,doc,auth.uid(),p_revisao,trim(p_resumo)) returning id into nova;
  return nova;
end $$;
revoke all on function public.politica_publicada(text), public.politica_admin(text), public.politica_salvar(text,jsonb,bigint), public.politica_publicar(text,bigint,text) from public, anon, authenticated;
grant execute on function public.politica_publicada(text) to anon, authenticated;
grant execute on function public.politica_admin(text), public.politica_salvar(text,jsonb,bigint), public.politica_publicar(text,bigint,text) to authenticated;
