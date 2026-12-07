-- T-053 (LGPD G04): canal do titular. Pedidos feitos em /privacidade/seus-direitos, com prazo de 15 dias (art. 19).
-- Só o admin lê (RLS). Ninguém escreve pelo navegador: a criação é só pela função titular_pedido_criar, que só o
-- servidor (service_role, Edge Function titular-pedido) executa; o status muda só por responder_pedido_titular (admin).
create table public.pedidos_titular (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null check (char_length(btrim(nome)) between 2 and 120),
  email         text not null check (char_length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  tipo          text not null check (tipo in ('confirmacao_acesso', 'correcao', 'exclusao', 'portabilidade',
                                              'compartilhamento', 'revogacao_consentimento', 'outro')),
  descricao     text check (descricao is null or char_length(descricao) <= 1000),
  status        text not null default 'aberto' check (status in ('aberto', 'em_andamento', 'respondido', 'recusado')),
  -- Número que a pessoa recebe ao enviar o pedido (as 8 primeiras letras do id).
  protocolo     text generated always as (upper(left(replace(id::text, '-', ''), 8))) stored,
  criado_em     timestamptz not null default now(),
  prazo_em      timestamptz not null default now() + interval '15 days',
  respondido_em timestamptz,
  check (prazo_em > criado_em),
  check ((status in ('respondido', 'recusado')) = (respondido_em is not null))
);
create index pedidos_titular_fila_idx on public.pedidos_titular (status, prazo_em);

alter table public.pedidos_titular enable row level security;
revoke all on public.pedidos_titular from public, anon, authenticated, service_role;
grant select on public.pedidos_titular to authenticated;
create policy admin_le on public.pedidos_titular
  for select to authenticated using (public.is_admin());

-- Cria o pedido (só o servidor). Valida de novo o que a Edge já validou. Um pedido igual (mesmo e-mail e tipo)
-- ainda aberto, feito nas últimas 24 h, não vira outro: devolve o mesmo protocolo (barra repetição por engano ou spam).
create function public.titular_pedido_criar(p_nome text, p_email text, p_tipo text, p_descricao text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_agora timestamptz := now();
  v_protocolo text;
begin
  select protocolo into v_protocolo from public.pedidos_titular
   where email = v_email and tipo = p_tipo and status in ('aberto', 'em_andamento')
     and criado_em >= v_agora - interval '24 hours'
   order by criado_em desc limit 1;
  if v_protocolo is not null then return v_protocolo; end if;
  insert into public.pedidos_titular (nome, email, tipo, descricao, criado_em, prazo_em)
  values (btrim(coalesce(p_nome, '')), v_email, p_tipo, nullif(btrim(coalesce(p_descricao, '')), ''),
          v_agora, v_agora + interval '15 days')
  returning protocolo into v_protocolo;
  return v_protocolo;
end $$;
revoke all on function public.titular_pedido_criar(text, text, text, text) from public, anon, authenticated;
grant execute on function public.titular_pedido_criar(text, text, text, text) to service_role;

-- Ações do administrador que o registro (T-056) aceita: entram o atendimento de pedidos e a planilha de alunos.
alter table public.registro_acoes_admin drop constraint registro_acoes_admin_acao_check;
alter table public.registro_acoes_admin add constraint registro_acoes_admin_acao_check
  check (acao in ('exportar_csv_leads', 'excluir_lead', 'exportar_csv_alunos', 'responder_pedido_titular'));

-- Muda o status de um pedido e registra a ação na MESMA transação (se o registro falhar, a mudança é desfeita).
-- O alvo é o id do pedido; os detalhes só dizem se o pedido foi encerrado (nenhum dado da pessoa).
create function public.responder_pedido_titular(p_id uuid, p_status text)
returns text language plpgsql security definer set search_path = '' as $$
declare v_linhas integer;
begin
  if not public.is_admin() then
    raise exception 'Apenas o administrador atende pedidos de titulares' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('aberto', 'em_andamento', 'respondido', 'recusado') then
    raise exception 'Status inválido' using errcode = '22023';
  end if;
  update public.pedidos_titular
     set status = p_status,
         respondido_em = case when p_status in ('respondido', 'recusado') then coalesce(respondido_em, now()) else null end
   where id = p_id;
  get diagnostics v_linhas = row_count;
  if v_linhas = 0 then return 'nao_encontrado'; end if;
  perform public.registrar_acao_admin('responder_pedido_titular', p_id::text,
    jsonb_build_object('encerrado', p_status in ('respondido', 'recusado')));
  return 'ok';
end $$;
revoke all on function public.responder_pedido_titular(uuid, text) from public, anon, authenticated;
grant execute on function public.responder_pedido_titular(uuid, text) to authenticated;
