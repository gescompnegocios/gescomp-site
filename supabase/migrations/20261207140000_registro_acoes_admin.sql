-- T-056 (LGPD): registro das ações sensíveis do administrador (quem fez o quê e quando).
-- NÃO guarda dado pessoal: o alvo é só um id e os detalhes só têm números ou booleanos (ex.: quantidade de linhas).
-- Só de acréscimo (como consentimentos, T-050): ninguém atualiza, apaga nem esvazia, nem pelo servidor.
-- Só o admin lê. A gravação é só pela função registrar_acao_admin (admin) ou por funções do servidor que a chamam.
create table public.registro_acoes_admin (
  id        uuid primary key default gen_random_uuid(),
  ator      uuid not null,   -- sem FK de propósito: o histórico sobrevive à exclusão do usuário
  acao      text not null check (acao in ('exportar_csv_leads', 'excluir_lead')),
  alvo      text check (alvo ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  detalhes  jsonb not null default '{}'::jsonb check (jsonb_typeof(detalhes) = 'object' and pg_column_size(detalhes) <= 512),
  criado_em timestamptz not null default now()
);
create index registro_acoes_admin_criado_idx on public.registro_acoes_admin (criado_em desc);

alter table public.registro_acoes_admin enable row level security;
revoke all on public.registro_acoes_admin from public, anon, authenticated, service_role;
grant select on public.registro_acoes_admin to authenticated;
create policy admin_le on public.registro_acoes_admin
  for select to authenticated using (public.is_admin());

create function public.registro_acoes_admin_imutavel()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'registro_acoes_admin é só de acréscimo: % não permitido', tg_op using errcode = '55000';
end $$;
revoke all on function public.registro_acoes_admin_imutavel() from public, anon, authenticated;
create trigger registro_acoes_admin_sem_alterar before update or delete on public.registro_acoes_admin
  for each row execute function public.registro_acoes_admin_imutavel();
create trigger registro_acoes_admin_sem_truncar before truncate on public.registro_acoes_admin
  for each statement execute function public.registro_acoes_admin_imutavel();

-- Grava uma linha com o administrador logado como ator. Devolve o id do registro.
create function public.registrar_acao_admin(p_acao text, p_alvo text default null, p_detalhes jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Apenas o administrador registra ações' using errcode = '42501';
  end if;
  p_detalhes := coalesce(p_detalhes, '{}'::jsonb);
  -- Só números e booleanos: texto livre poderia carregar nome, e-mail ou telefone.
  if jsonb_typeof(p_detalhes) <> 'object'
     or exists (select 1 from jsonb_each(p_detalhes) e where jsonb_typeof(e.value) not in ('number', 'boolean')) then
    raise exception 'Detalhes do registro só aceitam números e booleanos' using errcode = '22023';
  end if;
  insert into public.registro_acoes_admin (ator, acao, alvo, detalhes)
  values ((select auth.uid()), p_acao, p_alvo, p_detalhes) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.registrar_acao_admin(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.registrar_acao_admin(text, text, jsonb) to authenticated;

-- excluir_lead (T-054/T-055) passa a registrar a exclusão na MESMA transação: se o registro falhar, a exclusão
-- é desfeita. Recusas não registram nada (nada foi feito). O alvo é o id do interessado; nenhum dado dele.
create or replace function public.excluir_lead(p_lead_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_resultado text;
begin
  if not public.is_admin() then
    raise exception 'Apenas o administrador pode excluir interessados' using errcode = '42501';
  end if;
  v_resultado := public.excluir_lead_interno(p_lead_id);
  if v_resultado = 'excluido' then
    perform public.registrar_acao_admin('excluir_lead', p_lead_id::text);
  end if;
  return v_resultado;
end $$;
