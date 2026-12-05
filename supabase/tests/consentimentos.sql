-- T-050: consentimentos (RLS, só acréscimo, um titular) e compatibilidade com a exclusão de conta (T-043).
-- Banco descartável, após stubs e todas as migrações. Falha com exception.
begin;
-- Colunas que o stub não tem e excluir_conta_aluno consulta (mesmo ajuste de excluir-conta-pglite.cjs).
alter table auth.users add column if not exists raw_app_meta_data jsonb;
alter table storage.objects add column if not exists owner uuid;
alter table storage.objects add column if not exists owner_id text;
insert into auth.users (id, email) values
 ('00000000-0000-4000-8000-000000000501','a@example.test'),
 ('00000000-0000-4000-8000-000000000502','b@example.test'),
 ('00000000-0000-4000-8000-000000000503','adm@example.test');
insert into public.perfis (id, papel, nome, email) values
 ('00000000-0000-4000-8000-000000000501','aluno','A','a@example.test'),
 ('00000000-0000-4000-8000-000000000502','aluno','B','b@example.test'),
 ('00000000-0000-4000-8000-000000000503','admin','Adm','adm@example.test');
insert into public.leads (id, codigo, nome, whatsapp, email) values
 ('00000000-0000-4000-8000-000000000511','GE-C501','Lead A','5511990000501','a@example.test'),
 ('00000000-0000-4000-8000-000000000512','GE-C502','Lead B','5511990000502','b@example.test');
insert into public.alunos (id, lead_id, nome, email, whatsapp) values
 ('00000000-0000-4000-8000-000000000501','00000000-0000-4000-8000-000000000511','A','a@example.test','5511990000501'),
 ('00000000-0000-4000-8000-000000000502','00000000-0000-4000-8000-000000000512','B','b@example.test','5511990000502');

-- service_role grava; o titular precisa ser exatamente um.
set local role service_role;
insert into public.consentimentos (titular_tipo, aluno_user_id, tipo, versao, texto_sha256, acao, origem) values
 ('aluno','00000000-0000-4000-8000-000000000501','privacidade','v1',repeat('a',64),'aceito','cadastro'),
 ('aluno','00000000-0000-4000-8000-000000000501','privacidade','v1',repeat('a',64),'revogado','painel'),
 ('aluno','00000000-0000-4000-8000-000000000502','regras','v1',repeat('b',64),'aceito','cadastro');
insert into public.consentimentos (titular_tipo, lead_id, tipo, versao, texto_sha256, acao, origem) values
 ('lead','00000000-0000-4000-8000-000000000511','privacidade','v1',repeat('a',64),'aceito','funil');
do $$ begin
  begin  -- dois titulares
    insert into public.consentimentos (titular_tipo, aluno_user_id, lead_id, tipo, versao, texto_sha256, acao, origem)
    values ('aluno','00000000-0000-4000-8000-000000000501','00000000-0000-4000-8000-000000000511','privacidade','v1',repeat('a',64),'aceito','funil');
    raise exception 'dois titulares aceitos';
  exception when check_violation then null; end;
  begin  -- nenhum titular
    insert into public.consentimentos (titular_tipo, tipo, versao, texto_sha256, acao, origem)
    values ('lead','privacidade','v1',repeat('a',64),'aceito','funil');
    raise exception 'sem titular aceito';
  exception when check_violation then null; end;
  begin  -- UPDATE bloqueado até para o service_role
    update public.consentimentos set versao = 'v9';
    raise exception 'UPDATE permitido';
  exception when sqlstate '42501' or sqlstate '55000' then null; end;
  begin  -- DELETE direto bloqueado
    delete from public.consentimentos;
    raise exception 'DELETE direto permitido';
  exception when sqlstate '42501' or sqlstate '55000' then null; end;
end $$;
reset role;

-- O gatilho barra UPDATE/DELETE/TRUNCATE mesmo para o dono (superusuário do teste).
do $$ begin
  begin update public.consentimentos set versao = 'v9'; raise exception 'UPDATE permitido';
  exception when sqlstate '55000' then null; end;
  begin delete from public.consentimentos; raise exception 'DELETE direto permitido';
  exception when sqlstate '55000' then null; end;
  begin truncate public.consentimentos; raise exception 'TRUNCATE permitido';
  exception when sqlstate '55000' then null; end;
  if (select count(*) from public.consentimentos) <> 4 then raise exception 'linhas alteradas'; end if;
end $$;

-- RLS: aluno A lê só os dele (2), B só o dele (1), admin tudo (4); anon nada; ninguém escreve.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000501';
do $$ declare n int; begin
  select count(*) into n from public.consentimentos;
  if n <> 2 then raise exception 'aluno A viu % linhas (esperado 2)', n; end if;
  if exists (select 1 from public.consentimentos where aluno_user_id = '00000000-0000-4000-8000-000000000502') then
    raise exception 'aluno A leu consentimento de B'; end if;
  begin
    insert into public.consentimentos (titular_tipo, aluno_user_id, tipo, versao, texto_sha256, acao, origem)
    values ('aluno','00000000-0000-4000-8000-000000000501','privacidade','v1',repeat('a',64),'revogado','painel');
    raise exception 'aluno inseriu direto';
  exception when insufficient_privilege then null; end;
  begin update public.consentimentos set acao = 'aceito'; raise exception 'aluno atualizou';
  exception when insufficient_privilege then null; end;
  begin delete from public.consentimentos; raise exception 'aluno apagou';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000502';
do $$ begin
  if (select count(*) from public.consentimentos) <> 1 then raise exception 'aluno B deveria ver 1 linha'; end if;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000503';
do $$ begin
  if (select count(*) from public.consentimentos) <> 4 then raise exception 'admin deveria ver 4 linhas'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform 1 from public.consentimentos; raise exception 'anon leu';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- T-043: a exclusão de conta segue funcionando e leva o histórico do titular junto (cascata).
do $$ begin
  if public.excluir_conta_aluno('00000000-0000-4000-8000-000000000501','a@example.test') <> 'excluida' then
    raise exception 'exclusão de conta não concluiu';
  end if;
  if exists (select 1 from public.consentimentos where aluno_user_id = '00000000-0000-4000-8000-000000000501'
             or lead_id = '00000000-0000-4000-8000-000000000511') then
    raise exception 'consentimentos do titular excluído ficaram';
  end if;
  if (select count(*) from public.consentimentos) <> 1 then raise exception 'cascata apagou o de outro titular'; end if;
end $$;
rollback;
