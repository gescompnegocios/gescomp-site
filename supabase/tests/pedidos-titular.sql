-- T-053: pedidos_titular, titular_pedido_criar e responder_pedido_titular. Banco descartável, após stubs e todas as migrações.
begin;
insert into auth.users (id, email) values
 ('00000000-0000-4000-8000-000000000901','adm@example.test'),
 ('00000000-0000-4000-8000-000000000902','aluna@example.test');
insert into public.perfis (id, papel, nome, email) values
 ('00000000-0000-4000-8000-000000000901','admin','Adm','adm@example.test'),
 ('00000000-0000-4000-8000-000000000902','aluno','Aluna','aluna@example.test');

-- Estrutura: RLS ligada, ninguém escreve direto, só o servidor cria, só o admin muda o status.
do $$ begin
  if not (select relrowsecurity from pg_class where oid = 'public.pedidos_titular'::regclass) then raise exception 'sem RLS'; end if;
  if has_table_privilege('anon', 'public.pedidos_titular', 'select')
     or has_table_privilege('anon', 'public.pedidos_titular', 'insert')
     or has_table_privilege('authenticated', 'public.pedidos_titular', 'insert')
     or has_table_privilege('authenticated', 'public.pedidos_titular', 'update')
     or has_table_privilege('authenticated', 'public.pedidos_titular', 'delete')
     or has_table_privilege('service_role', 'public.pedidos_titular', 'select')
     or has_table_privilege('service_role', 'public.pedidos_titular', 'insert') then raise exception 'permissão de tabela demais'; end if;
  if has_function_privilege('anon', 'public.titular_pedido_criar(text,text,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.titular_pedido_criar(text,text,text,text)', 'execute') then raise exception 'criar executável pelo navegador'; end if;
  if not has_function_privilege('service_role', 'public.titular_pedido_criar(text,text,text,text)', 'execute') then raise exception 'service_role sem EXECUTE'; end if;
  if has_function_privilege('anon', 'public.responder_pedido_titular(uuid,text)', 'execute') then raise exception 'anon responde'; end if;
  if not has_function_privilege('authenticated', 'public.responder_pedido_titular(uuid,text)', 'execute') then raise exception 'authenticated sem EXECUTE'; end if;
end $$;

-- O servidor cria; visitante e aluno não criam, nem por função nem por tabela.
set local role anon;
do $$ begin
  begin perform public.titular_pedido_criar('Maria Souza', 'maria@example.test', 'acesso'); raise exception 'anon criou';
  exception when undefined_function or insufficient_privilege then null; end;
  begin perform public.titular_pedido_criar('Maria Souza', 'maria@example.test', 'correcao'); raise exception 'anon criou';
  exception when insufficient_privilege then null; end;
  begin insert into public.pedidos_titular (nome, email, tipo) values ('X Y', 'x@example.test', 'outro'); raise exception 'anon inseriu';
  exception when insufficient_privilege then null; end;
  begin perform count(*) from public.pedidos_titular; raise exception 'anon leu';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000902';
do $$ begin
  begin perform public.titular_pedido_criar('Maria Souza', 'maria@example.test', 'correcao'); raise exception 'aluno criou por função';
  exception when insufficient_privilege then null; end;
  begin insert into public.pedidos_titular (nome, email, tipo) values ('X Y', 'x@example.test', 'outro'); raise exception 'aluno inseriu';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role service_role;
do $$ declare p1 text; p2 text; p3 text; begin
  begin insert into public.pedidos_titular (nome, email, tipo) values ('X Y', 'x@example.test', 'outro'); raise exception 'service_role inseriu direto';
  exception when insufficient_privilege then null; end;
  -- pedido válido: e-mail normalizado, descrição opcional, prazo de 15 dias, protocolo de 8 caracteres
  p1 := public.titular_pedido_criar('  Maria Souza ', ' Maria@Example.TEST ', 'correcao', null);
  if p1 !~ '^[0-9A-F]{8}$' then raise exception 'protocolo inválido: %', p1; end if;
  -- pedido igual e ainda aberto nas últimas 24 h: devolve o mesmo protocolo, sem nova linha
  p2 := public.titular_pedido_criar('Maria Souza', 'maria@example.test', 'correcao', 'de novo');
  if p2 <> p1 then raise exception 'repetição virou outro pedido'; end if;
  -- outro tipo é outro pedido
  p3 := public.titular_pedido_criar('Maria Souza', 'maria@example.test', 'exclusao', '  Quero apagar tudo.  ');
  if p3 = p1 then raise exception 'tipo diferente reaproveitou protocolo'; end if;
  -- valores inválidos são recusados pelo próprio banco
  begin perform public.titular_pedido_criar('Maria Souza', 'maria@example.test', 'apagar_tudo'); raise exception 'tipo inválido aceito';
  exception when check_violation then null; end;
  begin perform public.titular_pedido_criar('Maria Souza', 'sem-arroba', 'outro'); raise exception 'e-mail inválido aceito';
  exception when check_violation then null; end;
  begin perform public.titular_pedido_criar('M', 'maria@example.test', 'outro'); raise exception 'nome curto aceito';
  exception when check_violation then null; end;
  begin perform public.titular_pedido_criar('Maria Souza', 'maria@example.test', 'outro', repeat('a', 1001)); raise exception 'descrição enorme aceita';
  exception when check_violation then null; end;
end $$;
reset role;
do $$ declare r record; begin
  if (select count(*) from public.pedidos_titular) <> 2 then raise exception 'esperava 2 pedidos'; end if;
  select * into r from public.pedidos_titular where tipo = 'correcao';
  if r.email <> 'maria@example.test' or r.nome <> 'Maria Souza' or r.status <> 'aberto' or r.respondido_em is not null or r.descricao is not null
    then raise exception 'pedido gravado errado'; end if;
  if r.prazo_em <> r.criado_em + interval '15 days' then raise exception 'prazo diferente de 15 dias'; end if;
  if (select descricao from public.pedidos_titular where tipo = 'exclusao') <> 'Quero apagar tudo.' then raise exception 'descrição não aparada'; end if;
end $$;

-- Quem lê: só o admin. Aluno logado vê 0 linhas e não altera nada.
select set_config('teste.id', (select id::text from public.pedidos_titular where tipo = 'correcao'), true);
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000902';
do $$ begin
  if (select count(*) from public.pedidos_titular) <> 0 then raise exception 'aluno leu pedidos'; end if;
  begin perform public.responder_pedido_titular(current_setting('teste.id')::uuid, 'respondido'); raise exception 'aluno respondeu';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.responder_pedido_titular(current_setting('teste.id')::uuid, 'respondido'); raise exception 'anon respondeu';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if exists (select 1 from public.pedidos_titular where status <> 'aberto') then raise exception 'status mudou sem admin'; end if;
  if (select count(*) from public.registro_acoes_admin) <> 0 then raise exception 'registro sem admin'; end if;
end $$;

-- Admin: lê tudo, não escreve direto, muda o status só pela função, e cada mudança fica registrada.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000901';
do $$ declare v uuid := current_setting('teste.id')::uuid; begin
  if (select count(*) from public.pedidos_titular) <> 2 then raise exception 'admin deveria ler 2'; end if;
  begin update public.pedidos_titular set status = 'respondido'; raise exception 'admin atualizou direto';
  exception when insufficient_privilege then null; end;
  begin delete from public.pedidos_titular; raise exception 'admin apagou';
  exception when insufficient_privilege then null; end;
  begin perform public.responder_pedido_titular(v, 'feito'); raise exception 'status inválido aceito';
  exception when invalid_parameter_value then null; end;
  if public.responder_pedido_titular('00000000-0000-4000-8000-0000000009ff', 'respondido') <> 'nao_encontrado' then raise exception 'esperava nao_encontrado'; end if;
  if (select count(*) from public.registro_acoes_admin) <> 0 then raise exception 'recusa registrou'; end if;
  if public.responder_pedido_titular(v, 'em_andamento') <> 'ok' then raise exception 'não mudou'; end if;
  if (select respondido_em from public.pedidos_titular where id = v) is not null then raise exception 'em andamento com respondido_em'; end if;
  if public.responder_pedido_titular(v, 'respondido') <> 'ok' then raise exception 'não respondeu'; end if;
  if (select respondido_em from public.pedidos_titular where id = v) is null then raise exception 'respondido sem data'; end if;
  if public.responder_pedido_titular(v, 'recusado') <> 'ok' then raise exception 'não recusou'; end if;
  if public.responder_pedido_titular(v, 'aberto') <> 'ok' then raise exception 'não reabriu'; end if;
  if (select respondido_em from public.pedidos_titular where id = v) is not null then raise exception 'reaberto com respondido_em'; end if;
  if (select count(*) from public.registro_acoes_admin where acao = 'responder_pedido_titular'
        and alvo = v::text and ator = '00000000-0000-4000-8000-000000000901') <> 4 then raise exception 'esperava 4 registros'; end if;
  if (select count(*) from public.registro_acoes_admin where detalhes = '{"encerrado": true}'::jsonb) <> 2 then raise exception 'detalhes errados'; end if;
end $$;
reset role;
-- O registro não guarda dado da pessoa (nome, e-mail, texto do pedido).
do $$ begin
  if exists (select 1 from public.registro_acoes_admin r where r::text ilike '%maria%' or r::text ilike '%apagar%') then
    raise exception 'dado pessoal no registro'; end if;
end $$;
-- As ações antigas continuam aceitas e as novas também; texto fora da lista não.
do $$ begin
  insert into public.registro_acoes_admin (ator, acao) values
   ('00000000-0000-4000-8000-000000000901', 'exportar_csv_alunos'),
   ('00000000-0000-4000-8000-000000000901', 'exportar_csv_leads'),
   ('00000000-0000-4000-8000-000000000901', 'excluir_lead');
  begin insert into public.registro_acoes_admin (ator, acao) values ('00000000-0000-4000-8000-000000000901', 'apagar_tudo'); raise exception 'ação inválida aceita';
  exception when check_violation then null; end;
end $$;
rollback;
