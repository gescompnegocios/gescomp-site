-- T-056: registro_acoes_admin e registrar_acao_admin. Banco descartável, após stubs e todas as migrações.
begin;
insert into auth.users (id, email) values
 ('00000000-0000-4000-8000-000000000801','adm@example.test'),
 ('00000000-0000-4000-8000-000000000802','aluna@example.test');
insert into public.perfis (id, papel, nome, email) values
 ('00000000-0000-4000-8000-000000000801','admin','Adm','adm@example.test'),
 ('00000000-0000-4000-8000-000000000802','aluno','Aluna','aluna@example.test');
insert into public.leads (id, codigo, nome, whatsapp, email) values
 ('00000000-0000-4000-8000-0000000008a1','GE-F801','Lead A','5511990000801','alvo@example.test'),
 ('00000000-0000-4000-8000-0000000008b1','GE-F802','Lead B','5511990000802','agendado@example.test');
insert into public.emails_log (tipo, para, status, ref_tabela, ref_id) values
 ('lembrete','agendado@example.test','agendado','leads','00000000-0000-4000-8000-0000000008b1');

-- Estrutura: RLS ligada, leitura só do admin, nenhuma permissão de escrita direta.
do $$ begin
  if not (select relrowsecurity from pg_class where oid = 'public.registro_acoes_admin'::regclass) then raise exception 'sem RLS'; end if;
  if has_table_privilege('authenticated', 'public.registro_acoes_admin', 'insert')
     or has_table_privilege('authenticated', 'public.registro_acoes_admin', 'update')
     or has_table_privilege('authenticated', 'public.registro_acoes_admin', 'delete')
     or has_table_privilege('anon', 'public.registro_acoes_admin', 'select')
     or has_table_privilege('service_role', 'public.registro_acoes_admin', 'insert') then raise exception 'permissão de tabela demais'; end if;
  if has_function_privilege('anon', 'public.registrar_acao_admin(text,text,jsonb)', 'execute') then raise exception 'anon com EXECUTE'; end if;
  if not has_function_privilege('authenticated', 'public.registrar_acao_admin(text,text,jsonb)', 'execute') then raise exception 'authenticated sem EXECUTE'; end if;
end $$;

-- Não-admin (aluno logado e visitante) não registra.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000802';
do $$ begin
  begin perform public.registrar_acao_admin('exportar_csv_leads', null, '{"linhas": 3}');
    raise exception 'aluno registrou';
  exception when insufficient_privilege then null; end;
  begin insert into public.registro_acoes_admin (ator, acao) values ('00000000-0000-4000-8000-000000000802', 'excluir_lead');
    raise exception 'aluno inseriu direto';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.registrar_acao_admin('exportar_csv_leads');
    raise exception 'anon registrou';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.registro_acoes_admin) <> 0 then raise exception 'não-admin gravou algo'; end if;
end $$;

-- Admin registra; o ator é sempre quem está logado, nunca um valor enviado.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000801';
do $$ declare v uuid; begin
  v := public.registrar_acao_admin('exportar_csv_leads', null, '{"linhas": 3, "filtrado": true}');
  if v is null then raise exception 'sem id'; end if;
  if (select ator from public.registro_acoes_admin where id = v) <> '00000000-0000-4000-8000-000000000801' then raise exception 'ator errado'; end if;
  if (select detalhes->>'linhas' from public.registro_acoes_admin where id = v) <> '3' then raise exception 'detalhes perdidos'; end if;
  -- Valores recusados: ação fora da lista, alvo que não é id, texto livre ou lista nos detalhes.
  begin perform public.registrar_acao_admin('apagar_tudo'); raise exception 'ação inválida aceita';
  exception when check_violation then null; end;
  begin perform public.registrar_acao_admin('excluir_lead', 'maria@example.test'); raise exception 'alvo com e-mail aceito';
  exception when check_violation then null; end;
  begin perform public.registrar_acao_admin('exportar_csv_leads', null, '{"nome": "Maria"}'); raise exception 'texto nos detalhes aceito';
  exception when invalid_parameter_value then null; end;
  begin perform public.registrar_acao_admin('exportar_csv_leads', null, '[1,2]'); raise exception 'lista nos detalhes aceita';
  exception when invalid_parameter_value then null; end;
  begin perform public.registrar_acao_admin('exportar_csv_leads', null, '{"a": {"b": 1}}'); raise exception 'objeto aninhado aceito';
  exception when invalid_parameter_value then null; end;
  -- Escrita direta nem o admin tem; e não consegue alterar nem apagar o que foi registrado.
  begin insert into public.registro_acoes_admin (ator, acao) values ('00000000-0000-4000-8000-000000000801', 'excluir_lead');
    raise exception 'admin inseriu direto';
  exception when insufficient_privilege then null; end;
  begin update public.registro_acoes_admin set acao = 'excluir_lead'; raise exception 'admin atualizou';
  exception when insufficient_privilege then null; end;
  begin delete from public.registro_acoes_admin; raise exception 'admin apagou';
  exception when insufficient_privilege then null; end;
  if (select count(*) from public.registro_acoes_admin) <> 1 then raise exception 'admin deveria ler 1 linha'; end if;
end $$;
reset role;

-- Aluno não lê (RLS): vê 0 linhas.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000802';
do $$ begin
  if (select count(*) from public.registro_acoes_admin) <> 0 then raise exception 'aluno leu o registro'; end if;
end $$;
reset role;

-- Mesmo com privilégio total (dono do banco), UPDATE, DELETE e TRUNCATE são recusados pelo gatilho.
do $$ begin
  begin update public.registro_acoes_admin set acao = 'excluir_lead'; raise exception 'update passou';
  exception when others then if sqlstate <> '55000' then raise; end if; end;
  begin delete from public.registro_acoes_admin; raise exception 'delete passou';
  exception when others then if sqlstate <> '55000' then raise; end if; end;
  begin truncate public.registro_acoes_admin; raise exception 'truncate passou';
  exception when others then if sqlstate <> '55000' then raise; end if; end;
  if (select count(*) from public.registro_acoes_admin) <> 1 then raise exception 'linha sumiu'; end if;
end $$;

-- excluir_lead grava a linha na mesma transação; recusa e não-admin não gravam.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000801';
do $$ declare antes bigint := (select count(*) from public.registro_acoes_admin); begin
  if public.excluir_lead('00000000-0000-4000-8000-0000000008b1') <> 'email_agendado' then raise exception 'esperava recusa'; end if;
  if public.excluir_lead('00000000-0000-4000-8000-000000000999') <> 'nao_encontrado' then raise exception 'esperava nao_encontrado'; end if;
  if (select count(*) from public.registro_acoes_admin) <> antes then raise exception 'recusa registrou'; end if;
  if public.excluir_lead('00000000-0000-4000-8000-0000000008a1') <> 'excluido' then raise exception 'não excluiu'; end if;
  if (select count(*) from public.registro_acoes_admin) <> antes + 1 then raise exception 'exclusão não registrou'; end if;
  if not exists (select 1 from public.registro_acoes_admin where acao = 'excluir_lead'
      and alvo = '00000000-0000-4000-8000-0000000008a1' and ator = '00000000-0000-4000-8000-000000000801' and detalhes = '{}'::jsonb) then
    raise exception 'linha da exclusão incorreta'; end if;
end $$;
reset role;
-- Nenhum dado pessoal do interessado excluído no registro.
do $$ begin
  if exists (select 1 from public.registro_acoes_admin r where r::text ilike '%alvo@example.test%' or r::text ilike '%Lead A%' or r::text like '%5511990000801%') then
    raise exception 'dado pessoal no registro'; end if;
end $$;
-- A exclusão e o registro andam juntos: sem ator admin nada é excluído nem registrado.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000802';
do $$ begin
  begin perform public.excluir_lead('00000000-0000-4000-8000-0000000008b1'); raise exception 'não-admin excluiu';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.registro_acoes_admin) <> 2 then raise exception 'esperava 2 linhas'; end if;
  if not exists (select 1 from public.leads where id = '00000000-0000-4000-8000-0000000008b1') then raise exception 'lead B sumiu'; end if;
end $$;
rollback;
