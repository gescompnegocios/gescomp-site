-- T-069: com os prazos PADRÃO (30 / 365 / 365 / 365 dias e 1825 para pedidos do titular), só o vencido sai.
-- Banco descartável, após stubs e todas as migrações. Falha com exception.
begin;
do $$ begin
  if (select (retencao_tentativas_dias, retencao_emails_log_dias, retencao_leads_nao_convertidos_dias, retencao_ip_hash_dias,
              retencao_pedidos_titular_dias) from public.configuracoes) is distinct from row(30, 365, 365, 365, 1825) then
    raise exception 'prazos padrão não estão ligados'; end if;
end $$;

-- A: interessado de 400 dias, com tentativa de 40 dias (vence tudo) · B: de 100 dias, com tentativa de 3 dias (nada vence)
insert into public.leads (id, codigo, nome, whatsapp, email, status, ip_hash, criado_em) values
 ('00000000-0000-4000-8000-000000000a11','GE-R001','Velho','5511990000a11','velho@example.test','perdido','ip-velho', now() - interval '400 days'),
 ('00000000-0000-4000-8000-000000000a12','GE-R002','Recente','5511990000a12','recente@example.test','novo','ip-recente', now() - interval '100 days');
insert into public.convites (id, lead_id, token_hash, encontros_total, expira_em, status) values
 ('00000000-0000-4000-8000-000000000a21','00000000-0000-4000-8000-000000000a11','hash-velho',1, now() - interval '300 days','cancelado'),
 ('00000000-0000-4000-8000-000000000a22','00000000-0000-4000-8000-000000000a12','hash-recente',1, now() - interval '50 days','cancelado');
insert into public.cadastro_tentativas (convite_id, email, criado_em) values
 ('00000000-0000-4000-8000-000000000a21','velho@example.test', now() - interval '40 days'),
 ('00000000-0000-4000-8000-000000000a22','recente@example.test', now() - interval '3 days');
insert into public.emails_log (id, tipo, para, assunto, status, criado_em) values
 ('00000000-0000-4000-8000-000000000a31','lembrete','x@example.test','Velho','enviado', now() - interval '400 days'),
 ('00000000-0000-4000-8000-000000000a32','lembrete','y@example.test','Recente','enviado', now() - interval '100 days');
-- Pedidos do titular: P1 respondido há 6 anos (sai) · P2 respondido há 1 ano (fica) · P3 recusado há 4 anos (fica)
-- · P4 ainda aberto, criado há 6 anos (fica: pedido em aberto nunca é apagado).
insert into public.pedidos_titular (id, nome, email, tipo, status, criado_em, prazo_em, respondido_em) values
 ('00000000-0000-4000-8000-000000000a41','Pessoa Um','p1@example.test','exclusao','respondido', now() - interval '2200 days', now() - interval '2185 days', now() - interval '2190 days'),
 ('00000000-0000-4000-8000-000000000a42','Pessoa Dois','p2@example.test','correcao','respondido', now() - interval '370 days', now() - interval '355 days', now() - interval '365 days'),
 ('00000000-0000-4000-8000-000000000a43','Pessoa Tres','p3@example.test','outro','recusado', now() - interval '1470 days', now() - interval '1455 days', now() - interval '1460 days'),
 ('00000000-0000-4000-8000-000000000a44','Pessoa Quatro','p4@example.test','outro','aberto', now() - interval '2200 days', now() - interval '2185 days', null);

do $$ declare r jsonb; begin
  r := public.limpar_dados_vencidos();
  if r <> '{"cadastro_tentativas":1,"emails_log":1,"ip_hash":0,"leads_excluidos":1,"leads_recusados":0,"pedidos_titular":1}'::jsonb then
    raise exception 'padrão devolveu %', r; end if;
  if exists (select 1 from public.leads where id = '00000000-0000-4000-8000-000000000a11') then raise exception 'lead vencido ficou'; end if;
  if not exists (select 1 from public.leads where id = '00000000-0000-4000-8000-000000000a12' and ip_hash = 'ip-recente') then
    raise exception 'lead de 100 dias mexido'; end if;
  if (select count(*) from public.cadastro_tentativas) <> 1 then raise exception 'tentativas erradas'; end if;
  if (select para from public.emails_log where id = '00000000-0000-4000-8000-000000000a31') <> 'anonimizado'
     or (select para || '|' || assunto from public.emails_log where id = '00000000-0000-4000-8000-000000000a32') <> 'y@example.test|Recente' then
    raise exception 'emails errados'; end if;
  if exists (select 1 from public.pedidos_titular where id = '00000000-0000-4000-8000-000000000a41') then raise exception 'pedido de 6 anos ficou'; end if;
  if (select count(*) from public.pedidos_titular where id in ('00000000-0000-4000-8000-000000000a42','00000000-0000-4000-8000-000000000a43','00000000-0000-4000-8000-000000000a44')) <> 3 then
    raise exception 'pedido que devia ficar sumiu'; end if;
  -- ip_hash de 365 dias: o lead de 400 dias já saiu inteiro; segunda rodada não muda nada.
  if public.limpar_dados_vencidos() <> '{"cadastro_tentativas":0,"emails_log":0,"ip_hash":0,"leads_excluidos":0,"leads_recusados":0,"pedidos_titular":0}'::jsonb then
    raise exception 'segunda rodada alterou algo'; end if;
end $$;
rollback;
