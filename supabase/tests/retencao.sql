-- T-055: limpar_dados_vencidos (retenção). Banco descartável, após stubs e todas as migrações. Falha com exception.
begin;
insert into auth.users (id, email) values
 ('00000000-0000-4000-8000-000000000701','adm@example.test'),
 ('00000000-0000-4000-8000-000000000702','aluna@example.test'),
 ('00000000-0000-4000-8000-000000000703','inativa@example.test');
insert into public.perfis (id, papel, nome, email) values
 ('00000000-0000-4000-8000-000000000701','admin','Adm','adm@example.test'),
 ('00000000-0000-4000-8000-000000000702','aluno','Aluna','aluna@example.test'),
 ('00000000-0000-4000-8000-000000000703','aluno','Inativa','inativa@example.test');

-- Todos "velhos" (400 dias) salvo indicação. A: apagável · B: recente · C: convertido (aluna ativa)
-- D: pedido de checkout · E: e-mail agendado · F: link de cadastro ainda válido · G: aluno inativo ligado
-- H: 100 dias (só o ip_hash vence)
insert into public.leads (id, codigo, nome, whatsapp, email, status, ip_hash, criado_em) values
 ('00000000-0000-4000-8000-0000000007a1','GE-E701','Lead A','5511990000701','a@example.test','perdido','ip-a', now() - interval '400 days'),
 ('00000000-0000-4000-8000-0000000007b1','GE-E702','Lead B','5511990000702','b@example.test','novo','ip-b', now() - interval '5 days'),
 ('00000000-0000-4000-8000-0000000007c1','GE-E703','Lead C','5511990000703','aluna@example.test','cadastrado','ip-c', now() - interval '400 days'),
 ('00000000-0000-4000-8000-0000000007d1','GE-E704','Lead D','5511990000704','d@example.test','novo','ip-d', now() - interval '400 days'),
 ('00000000-0000-4000-8000-0000000007e1','GE-E705','Lead E','5511990000705','e@example.test','novo','ip-e', now() - interval '400 days'),
 ('00000000-0000-4000-8000-0000000007f1','GE-E706','Lead F','5511990000706','f@example.test','convite_enviado','ip-f', now() - interval '400 days'),
 ('00000000-0000-4000-8000-0000000007a7','GE-E707','Lead G','5511990000707','inativa@example.test','perdido','ip-g', now() - interval '400 days'),
 ('00000000-0000-4000-8000-0000000007a8','GE-E708','Lead H','5511990000708','h@example.test','novo','ip-h', now() - interval '100 days');
insert into public.alunos (id, lead_id, nome, email, whatsapp, ativo) values
 ('00000000-0000-4000-8000-000000000702','00000000-0000-4000-8000-0000000007c1','Aluna','aluna@example.test','5511990000703',true),
 ('00000000-0000-4000-8000-000000000703','00000000-0000-4000-8000-0000000007a7','Inativa','inativa@example.test','5511990000707',false);
insert into public.convites (id, lead_id, token_hash, encontros_total, expira_em, status) values
 ('00000000-0000-4000-8000-0000000007a2','00000000-0000-4000-8000-0000000007a1','hash-a',1, now() - interval '300 days','cancelado'),
 ('00000000-0000-4000-8000-0000000007b2','00000000-0000-4000-8000-0000000007b1','hash-b',1, now() + interval '7 days','usado'),
 ('00000000-0000-4000-8000-0000000007e2','00000000-0000-4000-8000-0000000007e1','hash-e',1, now() - interval '300 days','cancelado'),
 ('00000000-0000-4000-8000-0000000007f2','00000000-0000-4000-8000-0000000007f1','hash-f',1, now() + interval '7 days','ativo');
-- Tentativas: 1 velha com convite cancelado (sai) · 2 recente (fica) · 3 velha mas com convite ativo (fica)
-- · a do lead A é velha e sai junto com o lead (cascata) quando esse prazo ligar.
insert into public.cadastro_tentativas (convite_id, email, criado_em) values
 ('00000000-0000-4000-8000-0000000007a2','a@example.test', now() - interval '40 days'),
 ('00000000-0000-4000-8000-0000000007b2','b@example.test', now() - interval '2 days'),
 ('00000000-0000-4000-8000-0000000007f2','f@example.test', now() - interval '40 days');
insert into public.checkout_hml_pedidos (id, encontros, formato, centavos, lead_id) values
 ('00000000-0000-4000-8000-0000000007d2',1,'x',100,'00000000-0000-4000-8000-0000000007d1');
insert into public.emails_log (id, tipo, para, assunto, status, erro, ref_tabela, ref_id, criado_em) values
 ('00000000-0000-4000-8000-0000000007a3','lembrete','a@example.test','Falta pouco, Lead','enviado',null,'convites','00000000-0000-4000-8000-0000000007a2', now() - interval '400 days'),
 ('00000000-0000-4000-8000-0000000007a4','falha','x@example.test','Assunto','falhou','Resend recusou x@example.test',null,null, now() - interval '400 days'),
 ('00000000-0000-4000-8000-0000000007a5','aviso','gabriela@example.test','Novo interessado: Lead B','enviado',null,null,null, now() - interval '5 days'),
 ('00000000-0000-4000-8000-0000000007e3','lembrete','e@example.test','Agendado','agendado',null,'convites','00000000-0000-4000-8000-0000000007e2', now() - interval '400 days');

create function pg_temp.contagens() returns text language sql as $$
  select (select count(*) from public.leads) || '|' || (select count(*) from public.cadastro_tentativas) || '|'
    || (select count(*) from public.emails_log where para = 'anonimizado') || '|'
    || (select count(*) from public.leads where ip_hash is not null) || '|'
    || (select count(*) from public.emails_log where assunto is not null) $$;

do $$ declare antes text := pg_temp.contagens(); r jsonb; begin
  -- 1. Desde a T-069 os prazos nascem ligados (ver retencao-padrao.sql). Aqui eles são desligados (NULL) para
  --    testar cada categoria sozinha; com tudo NULL, nada acontece.
  if (select (retencao_tentativas_dias, retencao_emails_log_dias, retencao_leads_nao_convertidos_dias, retencao_ip_hash_dias,
              retencao_pedidos_titular_dias) from public.configuracoes) is distinct from row(30, 365, 365, 365, 1825) then
    raise exception 'prazos padrão errados'; end if;
  update public.configuracoes set retencao_tentativas_dias = null, retencao_emails_log_dias = null,
    retencao_leads_nao_convertidos_dias = null, retencao_ip_hash_dias = null, retencao_pedidos_titular_dias = null;
  r := public.limpar_dados_vencidos();
  if r <> '{"emails_log":0,"ip_hash":0,"leads_excluidos":0,"leads_recusados":0,"cadastro_tentativas":0,"pedidos_titular":0}'::jsonb then
    raise exception 'desligada devolveu %', r; end if;
  if pg_temp.contagens() <> antes then raise exception 'desligada alterou dados: % -> %', antes, pg_temp.contagens(); end if;

  -- 2. Só tentativas (30 dias): sai a velha com convite cancelado; a recente e a de convite ativo ficam.
  update public.configuracoes set retencao_tentativas_dias = 30;
  r := public.limpar_dados_vencidos();
  if r->>'cadastro_tentativas' <> '1' or r->>'leads_excluidos' <> '0' or r->>'emails_log' <> '0' or r->>'ip_hash' <> '0' then
    raise exception 'tentativas: %', r; end if;
  if (select count(*) from public.cadastro_tentativas) <> 2
     or not exists (select 1 from public.cadastro_tentativas where convite_id = '00000000-0000-4000-8000-0000000007b2')
     or not exists (select 1 from public.cadastro_tentativas where convite_id = '00000000-0000-4000-8000-0000000007f2') then
    raise exception 'tentativas erradas ficaram'; end if;
  if (select count(*) from public.leads) <> 8 then raise exception 'tentativas apagou lead'; end if;
  update public.configuracoes set retencao_tentativas_dias = null;

  -- 3. Só e-mails (365 dias): anonimiza os velhos (não apaga), mantém o recente e o agendado; repetir não muda mais nada.
  update public.configuracoes set retencao_emails_log_dias = 365;
  r := public.limpar_dados_vencidos();
  if r->>'emails_log' <> '2' or r->>'cadastro_tentativas' <> '0' then raise exception 'emails: %', r; end if;
  if (select count(*) from public.emails_log) <> 4 then raise exception 'emails_log perdeu linha'; end if;
  if exists (select 1 from public.emails_log where id in ('00000000-0000-4000-8000-0000000007a3','00000000-0000-4000-8000-0000000007a4')
             and (para <> 'anonimizado' or assunto is not null)) then raise exception 'velho não anonimizado'; end if;
  if (select erro from public.emails_log where id = '00000000-0000-4000-8000-0000000007a4') is null
     or (select erro from public.emails_log where id = '00000000-0000-4000-8000-0000000007a4') like '%x@example.test%' then
    raise exception 'erro não foi tratado'; end if;
  if (select status from public.emails_log where id = '00000000-0000-4000-8000-0000000007a4') <> 'falhou' then raise exception 'status mudou'; end if;
  if (select para || '|' || assunto from public.emails_log where id = '00000000-0000-4000-8000-0000000007a5') <> 'gabriela@example.test|Novo interessado: Lead B' then
    raise exception 'e-mail recente alterado'; end if;
  if (select para || '|' || assunto from public.emails_log where id = '00000000-0000-4000-8000-0000000007e3') <> 'e@example.test|Agendado' then
    raise exception 'e-mail agendado alterado'; end if;
  if (public.limpar_dados_vencidos())->>'emails_log' <> '0' then raise exception 'não é idempotente'; end if;
  update public.configuracoes set retencao_emails_log_dias = null;

  -- 4. Só ip_hash (90 dias): zera nas fichas com mais de 90 dias, que continuam existindo; a de 5 dias fica.
  update public.configuracoes set retencao_ip_hash_dias = 90;
  r := public.limpar_dados_vencidos();
  if r->>'ip_hash' <> '7' then raise exception 'ip_hash: %', r; end if;
  if (select count(*) from public.leads) <> 8 then raise exception 'ip_hash apagou lead'; end if;
  if (select ip_hash from public.leads where id = '00000000-0000-4000-8000-0000000007b1') <> 'ip-b' then raise exception 'ip_hash recente zerado'; end if;
  if (select count(*) from public.leads where ip_hash is not null) <> 1 then raise exception 'ip_hash velho ficou'; end if;
  update public.configuracoes set retencao_ip_hash_dias = null;

  -- 5. Só leads (365 dias): sai o A (com convite e tentativa, por cascata; e-mail dele anonimizado);
  --    ficam o recente, o convertido, o com aluno inativo, o de link ativo e o de 100 dias; D e E são recusados.
  update public.configuracoes set retencao_leads_nao_convertidos_dias = 365;
  r := public.limpar_dados_vencidos();
  if r->>'leads_excluidos' <> '1' or r->>'leads_recusados' <> '2' then raise exception 'leads: %', r; end if;
  if exists (select 1 from public.leads where id = '00000000-0000-4000-8000-0000000007a1') then raise exception 'lead A ficou'; end if;
  if exists (select 1 from public.convites where lead_id = '00000000-0000-4000-8000-0000000007a1') then raise exception 'convite de A ficou'; end if;
  if (select count(*) from public.leads) <> 7 then raise exception 'esperava 7 leads'; end if;
  if (select count(*) from public.leads where id in
     ('00000000-0000-4000-8000-0000000007b1','00000000-0000-4000-8000-0000000007c1','00000000-0000-4000-8000-0000000007d1',
      '00000000-0000-4000-8000-0000000007e1','00000000-0000-4000-8000-0000000007f1','00000000-0000-4000-8000-0000000007a7',
      '00000000-0000-4000-8000-0000000007a8')) <> 7 then raise exception 'lead que devia ficar sumiu'; end if;
  if not exists (select 1 from public.alunos where id = '00000000-0000-4000-8000-000000000703' and lead_id is not null) then raise exception 'aluno inativo perdeu o vínculo'; end if;
  if not exists (select 1 from public.checkout_hml_pedidos where id = '00000000-0000-4000-8000-0000000007d2') then raise exception 'pedido sumiu'; end if;
  if exists (select 1 from public.emails_log where lower(para) = 'a@example.test') then raise exception 'e-mail de A ficou no log'; end if;
  if (public.limpar_dados_vencidos())->>'leads_excluidos' <> '0' then raise exception 'segunda rodada excluiu'; end if;
end $$;

-- Quem pode executar: nem visitante, nem usuário logado (nem admin), nem o núcleo da exclusão.
do $$ begin
  if has_function_privilege('anon', 'public.limpar_dados_vencidos()', 'execute') then raise exception 'anon executa'; end if;
  if has_function_privilege('authenticated', 'public.limpar_dados_vencidos()', 'execute') then raise exception 'authenticated executa'; end if;
  if not has_function_privilege('service_role', 'public.limpar_dados_vencidos()', 'execute') then raise exception 'service_role sem EXECUTE'; end if;
  if has_function_privilege('anon', 'public.excluir_lead_interno(uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.excluir_lead_interno(uuid)', 'execute')
     or has_function_privilege('service_role', 'public.excluir_lead_interno(uuid)', 'execute') then raise exception 'núcleo exposto'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000701';
do $$ begin
  begin perform public.limpar_dados_vencidos(); raise exception 'admin executou pela API';
  exception when insufficient_privilege then null; end;
  begin perform public.excluir_lead_interno('00000000-0000-4000-8000-0000000007b1'); raise exception 'admin executou o núcleo';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.limpar_dados_vencidos(); raise exception 'anon executou';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role service_role;
do $$ begin
  if (public.limpar_dados_vencidos()) is null then raise exception 'service_role sem resultado'; end if;
end $$;
reset role;
rollback;
