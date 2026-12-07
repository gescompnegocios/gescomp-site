-- T-069: alunos_inativos() e excluir_aluno_inativo() (contas sem acesso nem agendamento há mais de 90 dias).
-- Banco descartável, após stubs e todas as migrações. Falha com exception.
begin;
-- O stub não tem estas colunas/tabelas do Supabase; criadas aqui para exercitar o caminho real da exclusão.
alter table storage.objects add column if not exists owner_id text;
alter table auth.users add column banned_until timestamptz, add column encrypted_password text,
  add column phone text, add column raw_user_meta_data jsonb;
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade);
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade);

-- ..a01 admin
-- ..a12 I1  inativo, sem histórico            -> aparece; exclusão apaga tudo
-- ..a13 I2  inativo, com pagamento e encontro -> aparece; exclusão anonimiza
-- ..a14 R1  login há 10 dias                  -> não aparece (acesso recente)
-- ..a15 R2  sem login, encontro agendado (criado) há 20 dias, já realizado -> não aparece (agendamento recente)
-- ..a16 C1  sem atividade, mas com crédito livre -> não aparece
-- ..a17 F1  sem atividade, mas com encontro marcado -> não aparece
-- ..a18 N   conta recém-criada, sem login     -> não aparece
-- ..a19 R3  login há 89 dias (limite)         -> não aparece
-- ..a1a I3  login há 91 dias (limite)         -> aparece
insert into auth.users (id, email, last_sign_in_at) values
 ('00000000-0000-4000-8000-000000000a01','adm@example.test', now()),
 ('00000000-0000-4000-8000-000000000a12','i1@example.test', now() - interval '120 days'),
 ('00000000-0000-4000-8000-000000000a13','i2@example.test', null),
 ('00000000-0000-4000-8000-000000000a14','r1@example.test', now() - interval '10 days'),
 ('00000000-0000-4000-8000-000000000a15','r2@example.test', null),
 ('00000000-0000-4000-8000-000000000a16','c1@example.test', null),
 ('00000000-0000-4000-8000-000000000a17','f1@example.test', null),
 ('00000000-0000-4000-8000-000000000a18','n@example.test', null),
 ('00000000-0000-4000-8000-000000000a19','r3@example.test', now() - interval '89 days'),
 ('00000000-0000-4000-8000-000000000a1a','i3@example.test', now() - interval '91 days');
insert into auth.sessions (user_id) values ('00000000-0000-4000-8000-000000000a12');
insert into public.perfis (id, papel, nome, email) values
 ('00000000-0000-4000-8000-000000000a01','admin','Adm','adm@example.test'),
 ('00000000-0000-4000-8000-000000000a12','aluno','Inativo Um','i1@example.test'),
 ('00000000-0000-4000-8000-000000000a13','aluno','Inativo Dois','i2@example.test'),
 ('00000000-0000-4000-8000-000000000a14','aluno','Recente Um','r1@example.test'),
 ('00000000-0000-4000-8000-000000000a15','aluno','Recente Dois','r2@example.test'),
 ('00000000-0000-4000-8000-000000000a16','aluno','Com Credito','c1@example.test'),
 ('00000000-0000-4000-8000-000000000a17','aluno','Com Encontro','f1@example.test'),
 ('00000000-0000-4000-8000-000000000a18','aluno','Nova Conta','n@example.test'),
 ('00000000-0000-4000-8000-000000000a19','aluno','Limite Antes','r3@example.test'),
 ('00000000-0000-4000-8000-000000000a1a','aluno','Limite Depois','i3@example.test');
insert into public.alunos (id, nome, email, whatsapp, data_nascimento, criado_em) values
 ('00000000-0000-4000-8000-000000000a12','Inativo Um','i1@example.test','5511990000a12','1990-01-01', now() - interval '200 days'),
 ('00000000-0000-4000-8000-000000000a13','Inativo Dois','i2@example.test','5511990000a13','1991-01-01', now() - interval '200 days'),
 ('00000000-0000-4000-8000-000000000a14','Recente Um','r1@example.test','5511990000a14',null, now() - interval '200 days'),
 ('00000000-0000-4000-8000-000000000a15','Recente Dois','r2@example.test','5511990000a15',null, now() - interval '200 days'),
 ('00000000-0000-4000-8000-000000000a16','Com Credito','c1@example.test','5511990000a16',null, now() - interval '200 days'),
 ('00000000-0000-4000-8000-000000000a17','Com Encontro','f1@example.test','5511990000a17',null, now() - interval '200 days'),
 ('00000000-0000-4000-8000-000000000a18','Nova Conta','n@example.test','5511990000a18',null, now()),
 ('00000000-0000-4000-8000-000000000a19','Limite Antes','r3@example.test','5511990000a19',null, now() - interval '200 days'),
 ('00000000-0000-4000-8000-000000000a1a','Limite Depois','i3@example.test','5511990000a1a',null, now() - interval '200 days');
insert into public.contratacoes (id, aluno_id, encontros_total, valor, status, criado_em) values
 ('00000000-0000-4000-8000-000000000d13','00000000-0000-4000-8000-000000000a13',1,100,'concluida', now() - interval '160 days'),
 ('00000000-0000-4000-8000-000000000d15','00000000-0000-4000-8000-000000000a15',1,0,'concluida', now() - interval '200 days'),
 ('00000000-0000-4000-8000-000000000d16','00000000-0000-4000-8000-000000000a16',2,0,'aguardando_agendamento', now() - interval '200 days'),
 ('00000000-0000-4000-8000-000000000d17','00000000-0000-4000-8000-000000000a17',1,0,'em_andamento', now() - interval '200 days');
insert into public.encontros (id, contratacao_id, aluno_id, numero, inicio, fim, status, criado_em) values
 ('00000000-0000-4000-8000-000000000e13','00000000-0000-4000-8000-000000000d13','00000000-0000-4000-8000-000000000a13',1, now() - interval '150 days', now() - interval '150 days' + interval '1 hour','realizado', now() - interval '155 days'),
 ('00000000-0000-4000-8000-000000000e15','00000000-0000-4000-8000-000000000d15','00000000-0000-4000-8000-000000000a15',1, now() - interval '10 days', now() - interval '10 days' + interval '1 hour','realizado', now() - interval '20 days'),
 ('00000000-0000-4000-8000-000000000e17','00000000-0000-4000-8000-000000000d17','00000000-0000-4000-8000-000000000a17',1, now() + interval '3 days', now() + interval '3 days 1 hour','agendado', now() - interval '200 days');

-- cpf não existe mais, nem na tabela nem nas funções.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and column_name ilike '%cpf%') then
    raise exception 'ainda há coluna cpf'; end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.prosrc ilike '%cpf%') then
    raise exception 'função ainda cita cpf'; end if;
end $$;

-- Permissões: só logado chama; e só admin passa.
do $$ begin
  if has_function_privilege('anon', 'public.alunos_inativos()', 'execute') or has_function_privilege('anon', 'public.excluir_aluno_inativo(uuid)', 'execute') then
    raise exception 'anon com EXECUTE'; end if;
  if has_function_privilege('service_role', 'public.alunos_inativos()', 'execute') or has_function_privilege('service_role', 'public.excluir_aluno_inativo(uuid)', 'execute') then
    raise exception 'service_role com EXECUTE'; end if;
  if has_function_privilege('authenticated', 'public.alunos_inativos_interno(uuid)', 'execute') then raise exception 'núcleo exposto'; end if;
  if not has_function_privilege('authenticated', 'public.alunos_inativos()', 'execute') then raise exception 'authenticated sem EXECUTE'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a14';   -- aluno comum
do $$ begin
  begin perform * from public.alunos_inativos(); raise exception 'aluno listou inativos';
  exception when insufficient_privilege then null; end;
  begin perform public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a12'); raise exception 'aluno excluiu inativo';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform * from public.alunos_inativos(); raise exception 'anon listou inativos';
  exception when insufficient_privilege then null; end;
  begin perform public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a12'); raise exception 'anon excluiu inativo';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.alunos) <> 9 or (select count(*) from public.registro_acoes_admin) <> 0 then
    raise exception 'não-admin alterou algo'; end if;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';   -- admin
do $$ declare ids uuid[]; d integer; begin
  -- Lista: só I1, I2 e I3 cumprem as três condições.
  select array_agg(aluno_id order by aluno_id) into ids from public.alunos_inativos();
  if ids is distinct from array['00000000-0000-4000-8000-000000000a12','00000000-0000-4000-8000-000000000a13','00000000-0000-4000-8000-000000000a1a']::uuid[] then
    raise exception 'lista de inativos errada: %', ids; end if;
  select dias_sem_atividade into d from public.alunos_inativos() where aluno_id = '00000000-0000-4000-8000-000000000a12';
  if d not between 119 and 121 then raise exception 'dias de I1: %', d; end if;
  select dias_sem_atividade into d from public.alunos_inativos() where aluno_id = '00000000-0000-4000-8000-000000000a13';
  if d not between 149 and 151 then raise exception 'dias de I2 (último encontro): %', d; end if;
  -- Ordem: o mais antigo primeiro.
  if (select aluno_id from public.alunos_inativos() limit 1) <> '00000000-0000-4000-8000-000000000a13' then raise exception 'ordem'; end if;

  -- Recusas: nada muda e nada é registrado.
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000999') <> 'nao_encontrado' then raise exception 'inexistente'; end if;
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a14') <> 'nao_inativo' then raise exception 'login recente'; end if;
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a15') <> 'nao_inativo' then raise exception 'agendamento recente'; end if;
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a16') <> 'nao_inativo' then raise exception 'crédito livre'; end if;
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a17') <> 'nao_inativo' then raise exception 'encontro marcado'; end if;
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a18') <> 'nao_inativo' then raise exception 'conta nova'; end if;
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a19') <> 'nao_inativo' then raise exception '89 dias'; end if;
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a01') <> 'nao_inativo' then raise exception 'admin não é aluno'; end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.alunos) <> 9 or (select count(*) from auth.users) <> 10 then raise exception 'recusa apagou algo'; end if;
  if (select count(*) from public.registro_acoes_admin) <> 0 then raise exception 'recusa registrou ação'; end if;
  if (select count(*) from public.exclusoes_conta_pendentes) <> 0 then raise exception 'recusa deixou fila'; end if;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';
do $$ begin
  -- I1 não tem histórico: exclui tudo. I2 tem pagamento e encontro: anonimiza.
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a12') <> 'excluido' then raise exception 'I1 não excluído'; end if;
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a13') <> 'anonimizado' then raise exception 'I2 não anonimizado'; end if;
  -- Repetir não faz nada.
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a12') <> 'nao_encontrado' then raise exception 'I1 de novo'; end if;
  if public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000a13') <> 'ja_concluido' then raise exception 'I2 de novo'; end if;
  -- O anonimizado sai da lista; I3 continua nela.
  if (select count(*) from public.alunos_inativos()) <> 1
     or not exists (select 1 from public.alunos_inativos() where aluno_id = '00000000-0000-4000-8000-000000000a1a') then
    raise exception 'lista depois da exclusão'; end if;
end $$;
reset role;
do $$ begin
  if exists (select 1 from public.alunos where id = '00000000-0000-4000-8000-000000000a12')
     or exists (select 1 from public.perfis where id = '00000000-0000-4000-8000-000000000a12')
     or exists (select 1 from auth.users where id = '00000000-0000-4000-8000-000000000a12')
     or exists (select 1 from auth.sessions where user_id = '00000000-0000-4000-8000-000000000a12') then
    raise exception 'I1 deixou rastro'; end if;
  if exists (select 1 from public.alunos where id = '00000000-0000-4000-8000-000000000a13'
              and (nome <> 'Aluno anonimizado' or email not like '%@anonimizado.invalid' or data_nascimento is not null or ativo)) then
    raise exception 'I2 ainda com dado pessoal'; end if;
  if not exists (select 1 from public.contratacoes where id = '00000000-0000-4000-8000-000000000d13' and valor = 100)
     or not exists (select 1 from public.encontros where id = '00000000-0000-4000-8000-000000000e13') then
    raise exception 'histórico de I2 perdido'; end if;
  if (select count(*) from public.exclusoes_conta_pendentes) <> 0 then raise exception 'fila ficou com linha'; end if;
  -- Registro: uma ação 'excluir_aluno_inativo' por exclusão (só id e booleano), além da 'concluir_exclusao_aluno'.
  if (select count(*) from public.registro_acoes_admin where acao = 'excluir_aluno_inativo') <> 2 then raise exception 'ações não registradas'; end if;
  if not exists (select 1 from public.registro_acoes_admin where acao = 'excluir_aluno_inativo'
       and alvo = '00000000-0000-4000-8000-000000000a12' and detalhes = '{"anonimizado": false}'::jsonb
       and ator = '00000000-0000-4000-8000-000000000a01') then raise exception 'registro de I1'; end if;
  if not exists (select 1 from public.registro_acoes_admin where acao = 'excluir_aluno_inativo'
       and alvo = '00000000-0000-4000-8000-000000000a13' and detalhes = '{"anonimizado": true}'::jsonb) then raise exception 'registro de I2'; end if;
  -- Quem não é inativo ficou intacto.
  if (select count(*) from public.alunos where nome not in ('Aluno anonimizado')) <> 7 then raise exception 'outros alunos mexidos'; end if;
end $$;
rollback;
