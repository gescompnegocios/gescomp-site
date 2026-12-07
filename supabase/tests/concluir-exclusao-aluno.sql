-- T-067: concluir_exclusao_aluno (admin conclui exclusão ou anonimização a partir da fila da T-043).
-- Banco descartável, após stubs e todas as migrações. Falha com exception.
begin;
-- O stub não tem estas colunas/tabelas do Supabase; criadas aqui para exercitar o caminho real da função.
alter table storage.objects add column if not exists owner_id text;
alter table auth.users add column banned_until timestamptz, add column encrypted_password text,
  add column phone text, add column raw_user_meta_data jsonb;
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade);
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade);

-- ..a01 admin · ..a02 X (sem vínculo: exclui) · ..a03 Y (com pagamento e encontro: anonimiza)
-- ..a04 Z (intacto) · ..a05 S (crédito livre) · ..a06 F (encontro futuro) · ..a07 E (e-mail agendado)
insert into auth.users (id, email, encrypted_password, phone, raw_user_meta_data) values
 ('00000000-0000-4000-8000-000000000a01','adm@example.test',null,null,null),
 ('00000000-0000-4000-8000-000000000a02','xavier@example.test','hash-x','5511990000a02','{"nome":"Xavier"}'),
 ('00000000-0000-4000-8000-000000000a03','yara@example.test','hash-y','5511990000a03','{"nome":"Yara"}'),
 ('00000000-0000-4000-8000-000000000a04','zeca@example.test','hash-z','5511990000a04','{"nome":"Zeca"}'),
 ('00000000-0000-4000-8000-000000000a05','sara@example.test','hash-s',null,null),
 ('00000000-0000-4000-8000-000000000a06','fabio@example.test','hash-f',null,null),
 ('00000000-0000-4000-8000-000000000a07','eva@example.test','hash-e',null,null);
insert into auth.sessions (user_id) values
 ('00000000-0000-4000-8000-000000000a03'),('00000000-0000-4000-8000-000000000a03'),('00000000-0000-4000-8000-000000000a04');
insert into auth.identities (user_id) values
 ('00000000-0000-4000-8000-000000000a03'),('00000000-0000-4000-8000-000000000a04');
insert into public.perfis (id, papel, nome, email) values
 ('00000000-0000-4000-8000-000000000a01','admin','Adm','adm@example.test'),
 ('00000000-0000-4000-8000-000000000a02','aluno','Xavier Souza','xavier@example.test'),
 ('00000000-0000-4000-8000-000000000a03','aluno','Yara Lima','yara@example.test'),
 ('00000000-0000-4000-8000-000000000a04','aluno','Zeca Rocha','zeca@example.test'),
 ('00000000-0000-4000-8000-000000000a05','aluno','Sara Dias','sara@example.test'),
 ('00000000-0000-4000-8000-000000000a06','aluno','Fabio Reis','fabio@example.test'),
 ('00000000-0000-4000-8000-000000000a07','aluno','Eva Costa','eva@example.test');
insert into public.leads (id, codigo, nome, whatsapp, email, cidade, uf, dificuldade, observacoes, ip_hash, utm) values
 ('00000000-0000-4000-8000-000000000b02','GE-A002','Xavier Souza','5511990000a02','xavier@example.test','Aracaju','SE','dificuldade X','obs X','iphashx','{"a":"1"}'),
 ('00000000-0000-4000-8000-000000000b03','GE-A003','Yara Lima','5511990000a03','yara@example.test','Maceió','AL','dificuldade Y','obs Y','iphashy','{"a":"2"}'),
 ('00000000-0000-4000-8000-000000000b04','GE-A004','Zeca Rocha','5511990000a04','zeca@example.test','Recife','PE','dificuldade Z','obs Z','iphashz','{"a":"3"}');
insert into public.alunos (id, lead_id, nome, email, whatsapp, cpf, data_nascimento, cidade, uf, situacao, instituicao, crc, expectativa) values
 ('00000000-0000-4000-8000-000000000a02','00000000-0000-4000-8000-000000000b02','Xavier Souza','xavier@example.test','5511990000a02','11111111111','2000-01-01','Aracaju','SE','estudante','UFS','crc-x','quer X'),
 ('00000000-0000-4000-8000-000000000a03','00000000-0000-4000-8000-000000000b03','Yara Lima','yara@example.test','5511990000a03','22222222222','1999-02-02','Maceió','AL','atuando','UFAL','crc-y','quer Y'),
 ('00000000-0000-4000-8000-000000000a04','00000000-0000-4000-8000-000000000b04','Zeca Rocha','zeca@example.test','5511990000a04','33333333333','1998-03-03','Recife','PE','atuando','UFPE','crc-z','quer Z'),
 ('00000000-0000-4000-8000-000000000a05',null,'Sara Dias','sara@example.test','5511990000a05',null,null,null,null,null,null,null,null),
 ('00000000-0000-4000-8000-000000000a06',null,'Fabio Reis','fabio@example.test','5511990000a06',null,null,null,null,null,null,null,null),
 ('00000000-0000-4000-8000-000000000a07',null,'Eva Costa','eva@example.test','5511990000a07',null,null,null,null,null,null,null,null);
insert into public.alunos_notas (aluno_id, texto) values
 ('00000000-0000-4000-8000-000000000a03','nota privada de Yara'),('00000000-0000-4000-8000-000000000a04','nota privada de Zeca');
insert into public.convites (id, lead_id, token_hash, encontros_total, valor, status, observacao, expira_em, aluno_id) values
 ('00000000-0000-4000-8000-000000000c03','00000000-0000-4000-8000-000000000b03','hash-y',2,270,'usado','obs convite Yara', now() + interval '7 days','00000000-0000-4000-8000-000000000a03'),
 ('00000000-0000-4000-8000-000000000c04','00000000-0000-4000-8000-000000000b04','hash-z',1,100,'usado','obs convite Zeca', now() + interval '7 days','00000000-0000-4000-8000-000000000a04');
insert into public.cadastro_tentativas (convite_id, email) values
 ('00000000-0000-4000-8000-000000000c03','yara@example.test'),('00000000-0000-4000-8000-000000000c04','zeca@example.test');
insert into public.consentimentos (titular_tipo, aluno_user_id, tipo, versao, texto_sha256, acao, origem) values
 ('aluno','00000000-0000-4000-8000-000000000a02','privacidade','v1',repeat('a',64),'aceito','cadastro'),
 ('aluno','00000000-0000-4000-8000-000000000a03','privacidade','v1',repeat('a',64),'aceito','cadastro'),
 ('aluno','00000000-0000-4000-8000-000000000a04','privacidade','v1',repeat('a',64),'aceito','cadastro');
insert into public.consentimentos (titular_tipo, lead_id, tipo, versao, texto_sha256, acao, origem) values
 ('lead','00000000-0000-4000-8000-000000000b02','privacidade','v1',repeat('a',64),'aceito','funil');
-- Y: contratação paga, 2 encontros já realizados. Z: igual (deve ficar intacto). S: 2 créditos livres. F: encontro futuro.
insert into public.contratacoes (id, aluno_id, convite_id, encontros_total, valor, observacao, status) values
 ('00000000-0000-4000-8000-000000000d03','00000000-0000-4000-8000-000000000a03','00000000-0000-4000-8000-000000000c03',2,270,'obs contratação Yara','concluida'),
 ('00000000-0000-4000-8000-000000000d04','00000000-0000-4000-8000-000000000a04','00000000-0000-4000-8000-000000000c04',1,100,'obs contratação Zeca','concluida'),
 ('00000000-0000-4000-8000-000000000d05','00000000-0000-4000-8000-000000000a05',null,2,0,null,'aguardando_agendamento'),
 ('00000000-0000-4000-8000-000000000d06','00000000-0000-4000-8000-000000000a06',null,1,0,null,'em_andamento');
insert into public.encontros (id, contratacao_id, aluno_id, numero, inicio, fim, status) values
 ('00000000-0000-4000-8000-000000000e03','00000000-0000-4000-8000-000000000d03','00000000-0000-4000-8000-000000000a03',1, now() - interval '9 days', now() - interval '9 days' + interval '1 hour','realizado'),
 ('00000000-0000-4000-8000-000000000e13','00000000-0000-4000-8000-000000000d03','00000000-0000-4000-8000-000000000a03',2, now() - interval '5 days', now() - interval '5 days' + interval '1 hour','falta'),
 ('00000000-0000-4000-8000-000000000e04','00000000-0000-4000-8000-000000000d04','00000000-0000-4000-8000-000000000a04',1, now() - interval '4 days', now() - interval '4 days' + interval '1 hour','realizado'),
 ('00000000-0000-4000-8000-000000000e06','00000000-0000-4000-8000-000000000d06','00000000-0000-4000-8000-000000000a06',1, now() + interval '3 days', now() + interval '3 days 1 hour','agendado');
insert into public.emails_log (id, tipo, para, assunto, status, erro, ref_tabela, ref_id) values
 ('00000000-0000-4000-8000-000000000f01','boas_vindas','xavier@example.test','Boas-vindas, Xavier','enviado',null,null,null),
 ('00000000-0000-4000-8000-000000000f02','lembrete','yara@example.test','Lembrete para Yara','enviado',null,'alunos','00000000-0000-4000-8000-000000000a03'),
 ('00000000-0000-4000-8000-000000000f03','falha','yara@example.test','Assunto Yara','falhou','Resend recusou yara@example.test','convites','00000000-0000-4000-8000-000000000c03'),
 ('00000000-0000-4000-8000-000000000f04','aviso','gabriela@example.test','Nova aluna: Yara Lima','enviado',null,'leads','00000000-0000-4000-8000-000000000b03'),
 ('00000000-0000-4000-8000-000000000f05','boas_vindas','zeca@example.test','Boas-vindas, Zeca','enviado',null,'alunos','00000000-0000-4000-8000-000000000a04'),
 ('00000000-0000-4000-8000-000000000f07','lembrete','eva@example.test','Lembrete Eva','agendado',null,'alunos','00000000-0000-4000-8000-000000000a07');
-- A fila da T-043: todos pediram exclusão, menos nenhum extra.
insert into public.exclusoes_conta_pendentes (aluno_id) values
 ('00000000-0000-4000-8000-000000000a02'),('00000000-0000-4000-8000-000000000a03'),('00000000-0000-4000-8000-000000000a05'),
 ('00000000-0000-4000-8000-000000000a06'),('00000000-0000-4000-8000-000000000a07');

-- Permissões: só usuário logado chega à função; visitante não; aluno e visitante são barrados.
do $$ begin
  if has_function_privilege('anon', 'public.concluir_exclusao_aluno(uuid,text)', 'execute') then raise exception 'anon com EXECUTE'; end if;
  if has_function_privilege('service_role', 'public.concluir_exclusao_aluno(uuid,text)', 'execute') then raise exception 'service_role com EXECUTE'; end if;
  if not has_function_privilege('authenticated', 'public.concluir_exclusao_aluno(uuid,text)', 'execute') then raise exception 'authenticated sem EXECUTE'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a04';
do $$ begin
  begin perform public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a02', 'excluir');
    raise exception 'aluno concluiu exclusão';
  exception when insufficient_privilege then null; end;
  begin perform public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a03', 'anonimizar');
    raise exception 'aluno anonimizou';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a02', 'excluir');
    raise exception 'anon concluiu exclusão';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.alunos) <> 6 then raise exception 'não-admin alterou alunos'; end if;
  if (select count(*) from public.exclusoes_conta_pendentes where concluida_em is null) <> 5 then raise exception 'não-admin mexeu na fila'; end if;
  if (select count(*) from public.registro_acoes_admin) <> 0 then raise exception 'recusa de não-admin registrou ação'; end if;
end $$;

-- Admin: recusas não mudam nada e não registram.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';
do $$ begin
  begin perform public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a02', 'apagar');
    raise exception 'modo inválido aceito';
  exception when invalid_parameter_value then null; end;
  begin perform public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a02', null);
    raise exception 'modo nulo aceito';
  exception when invalid_parameter_value then null; end;
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000999', 'excluir') <> 'nao_encontrado' then raise exception 'pedido inexistente'; end if;
  -- Z não está na fila: não é pedido.
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a04', 'anonimizar') <> 'nao_encontrado' then raise exception 'aluno fora da fila'; end if;
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a05', 'excluir') <> 'creditos' then raise exception 'crédito livre não bloqueou excluir'; end if;
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a05', 'anonimizar') <> 'creditos' then raise exception 'crédito livre não bloqueou anonimizar'; end if;
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a06', 'excluir') <> 'encontro_agendado' then raise exception 'encontro futuro não bloqueou excluir'; end if;
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a06', 'anonimizar') <> 'encontro_agendado' then raise exception 'encontro futuro não bloqueou anonimizar'; end if;
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a07', 'anonimizar') <> 'email_agendado' then raise exception 'e-mail agendado não bloqueou'; end if;
  -- Y tem histórico financeiro e encontros: excluir é recusado (só anonimizar).
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a03', 'excluir') <> 'tem_historico' then raise exception 'histórico não bloqueou excluir'; end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.alunos) <> 6 or (select count(*) from auth.users) <> 7 then raise exception 'recusa apagou algo'; end if;
  if (select nome from public.alunos where id = '00000000-0000-4000-8000-000000000a05') <> 'Sara Dias' then raise exception 'recusa alterou a ficha'; end if;
  if (select count(*) from public.emails_log where para = 'anonimizado') <> 0 then raise exception 'recusa anonimizou e-mails'; end if;
  if (select count(*) from public.exclusoes_conta_pendentes where concluida_em is null) <> 5 then raise exception 'recusa mexeu na fila'; end if;
  if (select count(*) from public.registro_acoes_admin) <> 0 then raise exception 'recusa registrou ação'; end if;
end $$;

-- Admin anonimiza Y (com contratação): sem dado pessoal, histórico mantido.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';
do $$ begin
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a03', 'anonimizar') <> 'anonimizado' then raise exception 'Y não anonimizada'; end if;
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a03', 'anonimizar') <> 'ja_concluido' then raise exception 'repetição'; end if;
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a03', 'excluir') <> 'ja_concluido' then raise exception 'repetição em outro modo'; end if;
end $$;
reset role;
do $$
declare y constant uuid := '00000000-0000-4000-8000-000000000a03';
begin
  -- Ficha e perfil sem dado pessoal; acesso desativado.
  if exists (select 1 from public.alunos where id = y and (nome <> 'Aluno anonimizado' or email like '%yara%' or whatsapp like '%a03%'
       or cpf is not null or data_nascimento is not null or cidade is not null or uf is not null or situacao is not null
       or instituicao is not null or crc is not null or expectativa is not null or ativo)) then raise exception 'ficha de Y ainda com dado pessoal ou ativa'; end if;
  if exists (select 1 from public.perfis where id = y and (nome <> 'Aluno anonimizado' or email like '%yara%')) then raise exception 'perfil de Y'; end if;
  if exists (select 1 from public.alunos_notas where aluno_id = y) then raise exception 'nota de Y ficou'; end if;
  -- Contratação e encontros mantidos (valor e contagem), sem texto livre.
  if (select valor from public.contratacoes where id = '00000000-0000-4000-8000-000000000d03') <> 270 then raise exception 'contratação de Y perdida'; end if;
  if (select observacao from public.contratacoes where id = '00000000-0000-4000-8000-000000000d03') is not null then raise exception 'observação da contratação ficou'; end if;
  if (select count(*) from public.encontros where aluno_id = y and status in ('realizado','falta')) <> 2 then raise exception 'encontros de Y perdidos'; end if;
  -- Interessado, convite e tentativa de cadastro.
  if exists (select 1 from public.leads where id = '00000000-0000-4000-8000-000000000b03' and (nome <> 'Aluno anonimizado'
       or whatsapp <> 'anonimizado' or email is not null or cidade is not null or uf is not null or dificuldade is not null
       or observacoes is not null or ip_hash is not null or utm <> '{}'::jsonb)) then raise exception 'lead de Y ainda com dado pessoal'; end if;
  if (select observacao from public.convites where id = '00000000-0000-4000-8000-000000000c03') is not null then raise exception 'observação do convite de Y'; end if;
  if (select email from public.cadastro_tentativas where convite_id = '00000000-0000-4000-8000-000000000c03') <> 'anonimizado' then raise exception 'tentativa de Y'; end if;
  -- E-mails: linhas mantidas, sem destinatário, assunto nem endereço no erro; o aviso da Gabriela mantém o destinatário.
  if (select count(*) from public.emails_log where id in ('00000000-0000-4000-8000-000000000f02','00000000-0000-4000-8000-000000000f03','00000000-0000-4000-8000-000000000f04')) <> 3 then raise exception 'e-mails de Y apagados'; end if;
  if exists (select 1 from public.emails_log where lower(para) like '%yara%' or assunto ilike '%yara%' or erro ilike '%yara%') then raise exception 'e-mail de Y em emails_log'; end if;
  if (select para from public.emails_log where id = '00000000-0000-4000-8000-000000000f04') <> 'gabriela@example.test' then raise exception 'destinatário da Gabriela'; end if;
  if (select status from public.emails_log where id = '00000000-0000-4000-8000-000000000f03') <> 'falhou' or (select erro from public.emails_log where id = '00000000-0000-4000-8000-000000000f03') is null then raise exception 'motivo da falha perdido'; end if;
  -- Login: bloqueado, sem senha nem telefone, sem sessões nem identidades.
  if exists (select 1 from auth.users where id = y and (email like '%yara%' or encrypted_password is not null
       or phone is not null or raw_user_meta_data <> '{}'::jsonb or banned_until is distinct from 'infinity'::timestamptz)) then raise exception 'conta de login de Y'; end if;
  if exists (select 1 from auth.sessions where user_id = y) or exists (select 1 from auth.identities where user_id = y) then raise exception 'sessão ou identidade de Y ficou'; end if;
  -- Fila marcada como concluída; registro sem dado pessoal.
  if (select concluida_em from public.exclusoes_conta_pendentes where aluno_id = y) is null then raise exception 'pedido de Y não concluído'; end if;
  if (select count(*) from public.registro_acoes_admin where acao = 'concluir_exclusao_aluno' and alvo = y::text
       and ator = '00000000-0000-4000-8000-000000000a01' and detalhes = '{"anonimizado": true}'::jsonb) <> 1 then raise exception 'registro de Y'; end if;
  -- Consentimentos são prova e não têm dado pessoal: ficam.
  if (select count(*) from public.consentimentos where aluno_user_id = y) <> 1 then raise exception 'consentimento de Y'; end if;
end $$;

-- Admin exclui X (sem vínculo).
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';
do $$ begin
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a02', 'excluir') <> 'excluido' then raise exception 'X não excluído'; end if;
  if public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a02', 'excluir') <> 'nao_encontrado' then raise exception 'repetição de X'; end if;
end $$;
reset role;
do $$
declare x constant uuid := '00000000-0000-4000-8000-000000000a02';
begin
  if exists (select 1 from auth.users where id = x) or exists (select 1 from public.perfis where id = x)
     or exists (select 1 from public.alunos where id = x) or exists (select 1 from public.leads where id = '00000000-0000-4000-8000-000000000b02')
     or exists (select 1 from public.exclusoes_conta_pendentes where aluno_id = x)
     or exists (select 1 from public.consentimentos where aluno_user_id = x or lead_id = '00000000-0000-4000-8000-000000000b02') then raise exception 'X não foi apagado por inteiro'; end if;
  -- O registro de envio fica, anonimizado.
  if (select para || '|' || coalesce(assunto, 'null') from public.emails_log where id = '00000000-0000-4000-8000-000000000f01') <> 'anonimizado|null' then raise exception 'e-mail de X'; end if;
  if (select count(*) from public.registro_acoes_admin where acao = 'concluir_exclusao_aluno' and alvo = x::text and detalhes = '{"anonimizado": false}'::jsonb) <> 1 then raise exception 'registro de X'; end if;
  if (select count(*) from public.registro_acoes_admin) <> 2 then raise exception 'esperava 2 registros (só os dois concluídos)'; end if;
end $$;

-- Outro aluno (Z) e os pedidos recusados seguem intactos.
do $$
declare z constant uuid := '00000000-0000-4000-8000-000000000a04';
begin
  if exists (select 1 from public.alunos where id = z and (nome <> 'Zeca Rocha' or email <> 'zeca@example.test' or cpf <> '33333333333'
       or cidade <> 'Recife' or not ativo)) then raise exception 'ficha de Z alterada'; end if;
  if (select email from public.leads where id = '00000000-0000-4000-8000-000000000b04') <> 'zeca@example.test' then raise exception 'lead de Z'; end if;
  if (select observacao from public.contratacoes where id = '00000000-0000-4000-8000-000000000d04') <> 'obs contratação Zeca' then raise exception 'contratação de Z'; end if;
  if (select texto from public.alunos_notas where aluno_id = z) <> 'nota privada de Zeca' then raise exception 'nota de Z'; end if;
  if (select email || '|' || coalesce(encrypted_password, '') from auth.users where id = z) <> 'zeca@example.test|hash-z' then raise exception 'login de Z'; end if;
  if (select count(*) from auth.sessions where user_id = z) <> 1 or (select count(*) from auth.identities where user_id = z) <> 1 then raise exception 'sessão de Z'; end if;
  if (select para from public.emails_log where id = '00000000-0000-4000-8000-000000000f05') <> 'zeca@example.test' then raise exception 'e-mail de Z'; end if;
  if (select count(*) from public.alunos where id in ('00000000-0000-4000-8000-000000000a05','00000000-0000-4000-8000-000000000a06','00000000-0000-4000-8000-000000000a07')) <> 3 then raise exception 'pedidos recusados mexidos'; end if;
end $$;
rollback;
