-- T-054: excluir_lead (exclusão real de interessado pelo admin) e anonimização em emails_log.
-- Banco descartável, após stubs e todas as migrações. Falha com exception.
begin;
insert into auth.users (id, email) values
 ('00000000-0000-4000-8000-000000000601','adm@example.test'),
 ('00000000-0000-4000-8000-000000000602','aluna@example.test'),
 ('00000000-0000-4000-8000-000000000603','outra@example.test');
insert into public.perfis (id, papel, nome, email) values
 ('00000000-0000-4000-8000-000000000601','admin','Adm','adm@example.test'),
 ('00000000-0000-4000-8000-000000000602','aluno','Aluna','aluna@example.test'),
 ('00000000-0000-4000-8000-000000000603','aluno','Outra','outra@example.test');
-- A: interessado comum (apagável) · B: outro interessado (deve ficar intacto) · C: já é aluna ativa
-- D: com e-mail agendado · E: com pedido de checkout · F: aluno inativo
insert into public.leads (id, codigo, nome, whatsapp, email) values
 ('00000000-0000-4000-8000-0000000006a1','GE-D601','Lead A','5511990000601','alvo@example.test'),
 ('00000000-0000-4000-8000-0000000006b1','GE-D602','Lead B','5511990000602','intacto@example.test'),
 ('00000000-0000-4000-8000-0000000006c1','GE-D603','Lead C','5511990000603','aluna@example.test'),
 ('00000000-0000-4000-8000-0000000006d1','GE-D604','Lead D','5511990000604','agendado@example.test'),
 ('00000000-0000-4000-8000-0000000006e1','GE-D605','Lead E','5511990000605','pedido@example.test'),
 ('00000000-0000-4000-8000-0000000006f1','GE-D606','Lead F','5511990000606','outra@example.test');
insert into public.alunos (id, lead_id, nome, email, whatsapp, ativo) values
 ('00000000-0000-4000-8000-000000000602','00000000-0000-4000-8000-0000000006c1','Aluna','aluna@example.test','5511990000603',true),
 ('00000000-0000-4000-8000-000000000603','00000000-0000-4000-8000-0000000006f1','Outra','outra@example.test','5511990000606',false);
insert into public.convites (id, lead_id, token_hash, encontros_total, expira_em) values
 ('00000000-0000-4000-8000-0000000006a2','00000000-0000-4000-8000-0000000006a1','hash-a',1, now() + interval '7 days'),
 ('00000000-0000-4000-8000-0000000006b2','00000000-0000-4000-8000-0000000006b1','hash-b',1, now() + interval '7 days'),
 ('00000000-0000-4000-8000-0000000006d2','00000000-0000-4000-8000-0000000006d1','hash-d',1, now() + interval '7 days');
insert into public.cadastro_tentativas (convite_id, email) values
 ('00000000-0000-4000-8000-0000000006a2','alvo@example.test'),
 ('00000000-0000-4000-8000-0000000006b2','intacto@example.test');
insert into public.consentimentos (titular_tipo, lead_id, tipo, versao, texto_sha256, acao, origem) values
 ('lead','00000000-0000-4000-8000-0000000006a1','privacidade','v1',repeat('a',64),'aceito','funil'),
 ('lead','00000000-0000-4000-8000-0000000006b1','privacidade','v1',repeat('a',64),'aceito','funil');
insert into public.emails_log (id, tipo, para, assunto, status, erro, ref_tabela, ref_id) values
 -- do lead A: pelo ref do lead, pelo ref do convite e só pelo destinatário
 ('00000000-0000-4000-8000-0000000006a3','lembrete','alvo@example.test','Falta pouco, Lead: conclua seu cadastro','enviado',null,'convites','00000000-0000-4000-8000-0000000006a2'),
 ('00000000-0000-4000-8000-0000000006a4','falha','alvo@example.test','Assunto com nome','falhou','Resend recusou alvo@example.test','leads','00000000-0000-4000-8000-0000000006a1'),
 ('00000000-0000-4000-8000-0000000006a5','aviso','gabriela@example.test','Novo interessado: Lead A (tema)','enviado',null,'leads','00000000-0000-4000-8000-0000000006a1'),
 ('00000000-0000-4000-8000-0000000006a6','avulso','ALVO@example.test ','Avulso','enviado',null,null,null),
 -- do lead B: não pode mudar
 ('00000000-0000-4000-8000-0000000006b3','lembrete','intacto@example.test','Assunto de B','enviado',null,'convites','00000000-0000-4000-8000-0000000006b2'),
 -- do lead D: agendado
 ('00000000-0000-4000-8000-0000000006d3','lembrete','agendado@example.test','Agendado','agendado',null,'convites','00000000-0000-4000-8000-0000000006d2'),
 -- da aluna F (inativa, mesmo e-mail do lead): sem ref, pertence à conta dela
 ('00000000-0000-4000-8000-0000000006f3','boas_vindas','outra@example.test','Boas-vindas','enviado',null,null,null);
insert into public.checkout_hml_pedidos (id, encontros, formato, centavos, lead_id) values
 ('00000000-0000-4000-8000-0000000006e2',1,'x',100,'00000000-0000-4000-8000-0000000006e1');

-- Não-admin (aluno logado, visitante) recebe erro e nada muda.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000602';
do $$ begin
  begin perform public.excluir_lead('00000000-0000-4000-8000-0000000006a1');
    raise exception 'aluno executou excluir_lead';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.excluir_lead('00000000-0000-4000-8000-0000000006a1');
    raise exception 'anon executou excluir_lead';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Um usuário logado sem papel de admin chega à função (EXECUTE de authenticated) e é barrado dentro dela.
do $$ begin
  if has_function_privilege('anon', 'public.excluir_lead(uuid)', 'execute') then raise exception 'anon com EXECUTE'; end if;
  if not has_function_privilege('authenticated', 'public.excluir_lead(uuid)', 'execute') then raise exception 'authenticated sem EXECUTE'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000603';
do $$ begin
  begin perform public.excluir_lead('00000000-0000-4000-8000-0000000006a1');
    raise exception 'não-admin apagou';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if not exists (select 1 from public.leads where id = '00000000-0000-4000-8000-0000000006a1') then
    raise exception 'lead A sumiu sem ser admin'; end if;
end $$;

-- Admin.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000601';
do $$ begin
  if public.excluir_lead('00000000-0000-4000-8000-000000000999') <> 'nao_encontrado' then raise exception 'id inexistente'; end if;
  if public.excluir_lead('00000000-0000-4000-8000-0000000006c1') <> 'aluno_ativo' then raise exception 'lead convertido não foi recusado'; end if;
  if public.excluir_lead('00000000-0000-4000-8000-0000000006d1') <> 'email_agendado' then raise exception 'e-mail agendado não bloqueou'; end if;
  if public.excluir_lead('00000000-0000-4000-8000-0000000006e1') <> 'pedido_checkout' then raise exception 'pedido de checkout não bloqueou'; end if;
  -- Recusas não alteram nada.
  if (select count(*) from public.leads) <> 6 then raise exception 'recusa apagou lead'; end if;
  if (select count(*) from public.alunos where lead_id = '00000000-0000-4000-8000-0000000006c1') <> 1 then raise exception 'aluna perdeu o vínculo'; end if;
  if public.excluir_lead('00000000-0000-4000-8000-0000000006a1') <> 'excluido' then raise exception 'lead A não excluído'; end if;
  if public.excluir_lead('00000000-0000-4000-8000-0000000006a1') <> 'nao_encontrado' then raise exception 'repetição'; end if;
end $$;
reset role;

do $$ declare n int; begin
  if exists (select 1 from public.leads where id = '00000000-0000-4000-8000-0000000006a1') then raise exception 'lead A ficou'; end if;
  if exists (select 1 from public.convites where lead_id = '00000000-0000-4000-8000-0000000006a1') then raise exception 'convite de A ficou'; end if;
  if exists (select 1 from public.cadastro_tentativas where convite_id = '00000000-0000-4000-8000-0000000006a2') then raise exception 'tentativa de A ficou'; end if;
  if exists (select 1 from public.consentimentos where lead_id = '00000000-0000-4000-8000-0000000006a1') then raise exception 'consentimentos de A ficaram'; end if;
  -- emails_log: registro de envio mantido, sem e-mail, assunto nem texto de erro do titular.
  select count(*) into n from public.emails_log where id in
    ('00000000-0000-4000-8000-0000000006a3','00000000-0000-4000-8000-0000000006a4','00000000-0000-4000-8000-0000000006a6');
  if n <> 3 then raise exception 'registros de envio de A foram apagados (%)', n; end if;
  if exists (select 1 from public.emails_log where lower(para) like '%alvo@%' or erro like '%alvo@%') then
    raise exception 'e-mail de A ainda em emails_log'; end if;
  if (select count(*) from public.emails_log where para = 'anonimizado') <> 3 then raise exception 'esperava 3 destinatários anonimizados'; end if;
  if exists (select 1 from public.emails_log where id in
    ('00000000-0000-4000-8000-0000000006a3','00000000-0000-4000-8000-0000000006a4','00000000-0000-4000-8000-0000000006a5','00000000-0000-4000-8000-0000000006a6')
    and assunto is not null) then raise exception 'assunto de A ficou'; end if;
  if (select erro from public.emails_log where id = '00000000-0000-4000-8000-0000000006a4') is null then raise exception 'erro virou null (perde o motivo da falha)'; end if;
  if (select status from public.emails_log where id = '00000000-0000-4000-8000-0000000006a4') <> 'falhou' then raise exception 'status mudou'; end if;
  -- O aviso para a Gabriela mantém o destinatário (não é dado do titular); só perde o assunto com o nome.
  if (select para from public.emails_log where id = '00000000-0000-4000-8000-0000000006a5') <> 'gabriela@example.test' then raise exception 'destinatário da Gabriela alterado'; end if;
  -- Outros intactos: lead B (ficha, convite, tentativa, consentimento, e-mail), aluna, e-mail avulso da conta F.
  if (select count(*) from public.leads) <> 5 then raise exception 'esperava 5 leads'; end if;
  if (select count(*) from public.convites where lead_id = '00000000-0000-4000-8000-0000000006b1') <> 1 then raise exception 'convite de B'; end if;
  if (select email from public.cadastro_tentativas where convite_id = '00000000-0000-4000-8000-0000000006b2') <> 'intacto@example.test' then raise exception 'tentativa de B'; end if;
  if (select count(*) from public.consentimentos where lead_id = '00000000-0000-4000-8000-0000000006b1') <> 1 then raise exception 'consentimento de B'; end if;
  if (select para || '|' || assunto from public.emails_log where id = '00000000-0000-4000-8000-0000000006b3') <> 'intacto@example.test|Assunto de B' then raise exception 'e-mail de B alterado'; end if;
  if (select para || '|' || assunto from public.emails_log where id = '00000000-0000-4000-8000-0000000006f3') <> 'outra@example.test|Boas-vindas' then raise exception 'e-mail da conta F alterado'; end if;
end $$;

-- Aluno inativo ligado ao lead: o lead pode ser excluído e o aluno perde só o vínculo.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000601';
do $$ begin
  if public.excluir_lead('00000000-0000-4000-8000-0000000006f1') <> 'excluido' then raise exception 'lead com aluno inativo'; end if;
end $$;
reset role;
do $$ begin
  if not exists (select 1 from public.alunos where id = '00000000-0000-4000-8000-000000000603' and lead_id is null) then
    raise exception 'aluno inativo deveria ficar sem vínculo'; end if;
  if (select para from public.emails_log where id = '00000000-0000-4000-8000-0000000006f3') <> 'outra@example.test' then
    raise exception 'e-mail da conta do aluno não pode ser anonimizado'; end if;
end $$;
rollback;
