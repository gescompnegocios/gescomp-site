-- T-071 (LGPD, decisão 9): aviso à Gabriela quando chega um pedido do titular.
-- A Edge precisa saber se o pedido é NOVO (aviso) ou repetição das últimas 24 h (sem aviso) e quando vence o prazo.
-- `titular_pedido_registrar` tem a regra de antes e devolve isso; `titular_pedido_criar` continua igual para quem a usa
-- (devolve só o protocolo), agora como atalho da nova. Nenhum dado da pessoa sai na resposta.
create function public.titular_pedido_registrar(p_nome text, p_email text, p_tipo text, p_descricao text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_agora timestamptz := now();
  r record;
begin
  select protocolo, criado_em, prazo_em into r from public.pedidos_titular
   where email = v_email and tipo = p_tipo and status in ('aberto', 'em_andamento')
     and criado_em >= v_agora - interval '24 hours'
   order by criado_em desc limit 1;
  if found then
    return jsonb_build_object('protocolo', r.protocolo, 'novo', false, 'criado_em', r.criado_em, 'prazo_em', r.prazo_em);
  end if;
  insert into public.pedidos_titular (nome, email, tipo, descricao, criado_em, prazo_em)
  values (btrim(coalesce(p_nome, '')), v_email, p_tipo, nullif(btrim(coalesce(p_descricao, '')), ''),
          v_agora, v_agora + interval '15 days')
  returning protocolo, criado_em, prazo_em into r;
  return jsonb_build_object('protocolo', r.protocolo, 'novo', true, 'criado_em', r.criado_em, 'prazo_em', r.prazo_em);
end $$;
revoke all on function public.titular_pedido_registrar(text, text, text, text) from public, anon, authenticated;
grant execute on function public.titular_pedido_registrar(text, text, text, text) to service_role;

create or replace function public.titular_pedido_criar(p_nome text, p_email text, p_tipo text, p_descricao text default null)
returns text language sql security definer set search_path = '' as $$
  select public.titular_pedido_registrar(p_nome, p_email, p_tipo, p_descricao) ->> 'protocolo'
$$;
