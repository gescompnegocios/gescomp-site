-- T-070: excluir a conta de aluno que tem crédito (arrependimento até 7 dias, renúncia, "reembolso feito").
-- Banco descartável, após stubs e todas as migrações. Falha com exception.
begin;
alter table storage.objects add column if not exists owner_id text;
create function pg_temp.ck(ok boolean, msg text) returns void language plpgsql as $$
begin if ok is not true then raise exception '%', msg; end if; end $$;

-- ..a01 admin · A sem crédito · B crédito antigo (renúncia) · C arrependimento no dia 7 · D no dia 8
-- E compra recente + antiga · G encontro marcado · H cortesia (valor 0) · I sem nenhuma contratação
insert into auth.users (id, email) select ('00000000-0000-4000-8000-000000000' || n)::uuid, e || '@example.test'
  from (values ('a01','adm'),('a02','ana'),('a03','bia'),('a04','carla'),('a05','dani'),('a06','eva'),
               ('a07','gui'),('a08','hugo'),('a09','ivo')) v(n, e);
insert into public.perfis (id, papel, nome, email) select ('00000000-0000-4000-8000-000000000' || n)::uuid,
  case when n = 'a01' then 'admin' else 'aluno' end, 'Pessoa ' || e, e || '@example.test'
  from (values ('a01','adm'),('a02','ana'),('a03','bia'),('a04','carla'),('a05','dani'),('a06','eva'),
               ('a07','gui'),('a08','hugo'),('a09','ivo')) v(n, e);
insert into public.alunos (id, nome, email, whatsapp) select ('00000000-0000-4000-8000-000000000' || n)::uuid,
  'Pessoa ' || e, e || '@example.test', '5511990000' || n
  from (values ('a02','ana'),('a03','bia'),('a04','carla'),('a05','dani'),('a06','eva'),
               ('a07','gui'),('a08','hugo'),('a09','ivo')) v(n, e);
-- id da contratação = ..d + final do aluno
insert into public.contratacoes (id, aluno_id, encontros_total, valor, forma_pagamento, criado_em) values
 ('00000000-0000-4000-8000-000000000d02','00000000-0000-4000-8000-000000000a02', 2, 270, 'InfinitePay', now() - interval '30 days'),
 ('00000000-0000-4000-8000-000000000d03','00000000-0000-4000-8000-000000000a03', 4, 400, 'InfinitePay', now() - interval '20 days'),
 ('00000000-0000-4000-8000-000000000d04','00000000-0000-4000-8000-000000000a04', 4, 400, 'InfinitePay', now() - interval '7 days'),
 ('00000000-0000-4000-8000-000000000d05','00000000-0000-4000-8000-000000000a05', 2, 400, 'InfinitePay', now() - interval '8 days'),
 ('00000000-0000-4000-8000-000000000d06','00000000-0000-4000-8000-000000000a06', 2, 200, 'InfinitePay', now() - interval '3 days'),
 ('00000000-0000-4000-8000-000000000d16','00000000-0000-4000-8000-000000000a06', 2, 100, 'InfinitePay', now() - interval '30 days'),
 ('00000000-0000-4000-8000-000000000d07','00000000-0000-4000-8000-000000000a07', 1, 100, 'InfinitePay', now() - interval '2 days'),
 ('00000000-0000-4000-8000-000000000d08','00000000-0000-4000-8000-000000000a08', 1, 0,   'cortesia',    now() - interval '2 days');
insert into public.encontros (contratacao_id, aluno_id, numero, inicio, fim, status)
select c, a, n, now() - (d || ' days')::interval, now() - (d || ' days')::interval + interval '1 hour', s
from (values
 ('00000000-0000-4000-8000-000000000d02'::uuid,'00000000-0000-4000-8000-000000000a02'::uuid,1,25,'realizado'),
 ('00000000-0000-4000-8000-000000000d02'::uuid,'00000000-0000-4000-8000-000000000a02'::uuid,2,24,'falta'),
 ('00000000-0000-4000-8000-000000000d03'::uuid,'00000000-0000-4000-8000-000000000a03'::uuid,1,15,'realizado'),
 ('00000000-0000-4000-8000-000000000d03'::uuid,'00000000-0000-4000-8000-000000000a03'::uuid,2,14,'falta'),
 ('00000000-0000-4000-8000-000000000d04'::uuid,'00000000-0000-4000-8000-000000000a04'::uuid,1,5,'realizado')
) t(c, a, n, d, s);
insert into public.encontros (contratacao_id, aluno_id, numero, inicio, fim, status) values
 ('00000000-0000-4000-8000-000000000d07','00000000-0000-4000-8000-000000000a07', 1, now() + interval '3 days', now() + interval '3 days 1 hour', 'agendado');

-- Permissões das funções novas.
do $$ begin
  perform pg_temp.ck(not has_function_privilege('anon', 'public.solicitar_exclusao_conta(uuid,text,text,text,text)', 'execute'), 'anon solicita');
  perform pg_temp.ck(not has_function_privilege('authenticated', 'public.solicitar_exclusao_conta(uuid,text,text,text,text)', 'execute'), 'authenticated solicita');
  perform pg_temp.ck(has_function_privilege('service_role', 'public.solicitar_exclusao_conta(uuid,text,text,text,text)', 'execute'), 'service_role não solicita');
  perform pg_temp.ck(not has_function_privilege('authenticated', 'public.exclusao_creditos_interno(uuid)', 'execute'), 'authenticated no núcleo');
  perform pg_temp.ck(not has_function_privilege('service_role', 'public.exclusao_creditos_interno(uuid)', 'execute'), 'service_role no núcleo');
  perform pg_temp.ck(not has_function_privilege('anon', 'public.marcar_reembolso_exclusao(uuid,date)', 'execute'), 'anon marca reembolso');
  perform pg_temp.ck(has_function_privilege('authenticated', 'public.marcar_reembolso_exclusao(uuid,date)', 'execute'), 'authenticated sem EXECUTE');
  perform pg_temp.ck(not has_function_privilege('anon', 'public.exclusao_conta_situacao()', 'execute'), 'anon vê a situação');
end $$;

-- (a) sem crédito livre: fluxo de sempre. Ana (compra paga, tudo usado) vai para análise, sem modalidade.
-- Ivo (nada a guardar) é excluído na hora. Pedido com modalidade e sem crédito ignora a modalidade.
do $$ begin
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a02', 'ana@example.test', 'renuncia', 'RENUNCIO AOS MEUS CRÉDITOS', 'renuncia-v1') = 'em_analise', 'sem crédito: análise');
  perform pg_temp.ck((select modalidade || creditos_renunciados || creditos_reembolso from public.exclusoes_conta_pendentes where aluno_id = '00000000-0000-4000-8000-000000000a02') = 'sem_credito00', 'sem crédito grava modalidade');
  perform pg_temp.ck((select count(*) from public.registros_creditos_encerrados) = 0, 'sem crédito gravou registro financeiro');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a09', 'ivo@example.test') = 'excluida', 'Ivo não excluído');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a09', 'ivo@example.test') = 'recusada', 'repetição de Ivo');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'outro@example.test', 'renuncia', 'RENUNCIO AOS MEUS CRÉDITOS', 'renuncia-v1') = 'recusada', 'e-mail de outra pessoa');
end $$;

-- Crédito antigo sem renúncia é recusado; encontro marcado também; nada é gravado nas recusas.
do $$ begin
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test') = 'creditos', 'crédito sem modalidade');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test', 'invente') = 'creditos', 'modalidade inventada');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test', 'arrependimento') = 'prazo', 'arrependimento com compra de 20 dias');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a07', 'gui@example.test', 'renuncia', 'RENUNCIO AOS MEUS CRÉDITOS', 'renuncia-v1') = 'encontro_agendado', 'encontro marcado');
  -- texto errado: minúsculas, sem acento, vazio, nulo, versão errada ou ausente
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test', 'renuncia', 'renuncio aos meus créditos', 'renuncia-v1') = 'confirmacao', 'minúsculas');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test', 'renuncia', 'RENUNCIO AOS MEUS CREDITOS', 'renuncia-v1') = 'confirmacao', 'sem acento');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test', 'renuncia', '', 'renuncia-v1') = 'confirmacao', 'vazio');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test', 'renuncia', null, 'renuncia-v1') = 'confirmacao', 'nulo');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test', 'renuncia', 'RENUNCIO AOS MEUS CRÉDITOS', 'renuncia-v0') = 'confirmacao', 'versão errada');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test', 'renuncia', 'RENUNCIO AOS MEUS CRÉDITOS', null) = 'confirmacao', 'versão ausente');
  perform pg_temp.ck((select count(*) from public.exclusoes_conta_pendentes) = 1, 'recusa criou pedido');   -- só o de Ana
  perform pg_temp.ck((select count(*) from public.registros_creditos_encerrados) = 0, 'recusa gravou registro financeiro');
end $$;

-- (c) Renúncia certa (com espaços nas pontas) passa e fica registrada; repetir não duplica.
do $$ begin
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test', 'renuncia', '  RENUNCIO AOS MEUS CRÉDITOS ', 'renuncia-v1') = 'em_analise', 'renúncia certa');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a03', 'bia@example.test', 'renuncia', 'RENUNCIO AOS MEUS CRÉDITOS', 'renuncia-v1') = 'em_analise', 'repetição');
  perform pg_temp.ck((select modalidade || ':' || creditos_renunciados || ':' || creditos_reembolso || ':' || valor_reembolso
                        from public.exclusoes_conta_pendentes where aluno_id = '00000000-0000-4000-8000-000000000a03') = 'renuncia:2:0:0.00', 'pedido da renúncia');
  perform pg_temp.ck((select count(*) from public.registros_creditos_encerrados where contratacao_id = '00000000-0000-4000-8000-000000000d03') = 1, 'renúncia duplicada ou ausente');
  perform pg_temp.ck((select tipo || ':' || creditos || ':' || valor || ':' || versao_texto || ':' || comprada_em::text
                        from public.registros_creditos_encerrados where contratacao_id = '00000000-0000-4000-8000-000000000d03')
                      = 'renuncia:2:200.00:renuncia-v1:' || ((now() at time zone 'America/Sao_Paulo')::date - 20)::text, 'dados da renúncia');
  perform pg_temp.ck((select criado_em from public.registros_creditos_encerrados where contratacao_id = '00000000-0000-4000-8000-000000000d03') >= now() - interval '1 minute', 'data da renúncia');
  -- O registro financeiro não tem nenhuma coluna de pessoa.
  perform pg_temp.ck((select string_agg(column_name, ',' order by column_name) from information_schema.columns
                       where table_schema = 'public' and table_name = 'registros_creditos_encerrados')
    = 'comprada_em,contratacao_id,creditos,criado_em,data_reembolso,forma_pagamento,id,tipo,valor,versao_texto', 'colunas do registro financeiro');
end $$;

-- (b) Arrependimento: dia 7 passa, dia 8 não; só o crédito não usado entra; valor proporcional.
do $$ begin
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a05', 'dani@example.test', 'arrependimento') = 'prazo', 'dia 8 passou');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a05', 'dani@example.test', 'renuncia', 'RENUNCIO AOS MEUS CRÉDITOS', 'renuncia-v1') = 'em_analise', 'dia 8 pode renunciar');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a08', 'hugo@example.test', 'arrependimento') = 'prazo', 'cortesia (valor 0) não tem o que devolver');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a04', 'carla@example.test', 'arrependimento') = 'em_analise', 'dia 7 não passou');
  perform pg_temp.ck((select modalidade || ':' || creditos_reembolso || ':' || valor_reembolso || ':' || creditos_renunciados
                        from public.exclusoes_conta_pendentes where aluno_id = '00000000-0000-4000-8000-000000000a04') = 'arrependimento:3:300.00:0', 'pedido do arrependimento');
  perform pg_temp.ck((select tipo || ':' || creditos || ':' || valor || ':' || coalesce(versao_texto, '-')
                        from public.registros_creditos_encerrados where contratacao_id = '00000000-0000-4000-8000-000000000d04') = 'reembolso_pedido:3:300.00:-', 'registro do pedido de reembolso');
  -- Eva: compra de 3 dias (2 créditos, R$ 200) e compra de 30 dias (2 créditos, R$ 100): exige renunciar ao antigo.
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a06', 'eva@example.test', 'arrependimento') = 'renuncia_necessaria', 'crédito antigo sem renúncia');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a06', 'eva@example.test', 'arrependimento', 'RENUNCIO', 'renuncia-v1') = 'renuncia_necessaria', 'frase errada no arrependimento');
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a06', 'eva@example.test', 'arrependimento', 'RENUNCIO AOS MEUS CRÉDITOS', 'renuncia-v1') = 'em_analise', 'arrependimento com renúncia do antigo');
  perform pg_temp.ck((select modalidade || ':' || creditos_reembolso || ':' || valor_reembolso || ':' || creditos_renunciados
                        from public.exclusoes_conta_pendentes where aluno_id = '00000000-0000-4000-8000-000000000a06') = 'arrependimento:2:200.00:2', 'pedido de Eva');
  perform pg_temp.ck((select string_agg(tipo || ':' || valor, ',' order by tipo) from public.registros_creditos_encerrados
                       where contratacao_id in ('00000000-0000-4000-8000-000000000d06', '00000000-0000-4000-8000-000000000d16')) = 'reembolso_pedido:200.00,renuncia:100.00', 'registros de Eva');
end $$;

-- Cortesia (valor 0) pode renunciar; a exclusão completa guarda o registro sem a pessoa.
do $$ begin
  perform pg_temp.ck(public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000a08', 'hugo@example.test', 'renuncia', 'RENUNCIO AOS MEUS CRÉDITOS', 'renuncia-v1') = 'em_analise', 'renúncia da cortesia');
end $$;

-- Situação para a tela: saldo e o que dá para devolver (a própria conta; anônimo não vê).
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a04';
do $$ declare s jsonb := public.exclusao_conta_situacao(); begin
  perform pg_temp.ck(s->>'livres' = '3' and s->>'reembolso_creditos' = '3' and (s->>'reembolso_valor')::numeric = 300
                     and s->'pedido'->>'modalidade' = 'arrependimento', 'situação da Carla: ' || s::text);
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a07';
do $$ declare s jsonb := public.exclusao_conta_situacao(); begin
  perform pg_temp.ck((s->>'encontro_agendado')::boolean and s->'pedido' = 'null'::jsonb and s->>'livres' = '1' and s->>'reembolso_creditos' = '1',
                     'situação do Gui: ' || s::text);
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.exclusao_conta_situacao(); raise exception 'anon vê a situação';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Com pedido aberto o aluno não agenda; sem pedido passa da trava (e cai nas regras de sempre).
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a03';
do $$ begin
  begin perform public.agendar_encontro('00000000-0000-4000-8000-000000000d03', now() + interval '3 days'); raise exception 'agendou com pedido aberto';
  exception when sqlstate 'P0001' then
    perform pg_temp.ck(sqlerrm like '%pediu a exclusão%', 'mensagem do bloqueio: ' || sqlerrm);
  end;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a07';
do $$ begin
  begin perform public.agendar_encontro('00000000-0000-4000-8000-000000000d07', now() + interval '3 days'); raise exception 'esperava recusa de regra comum';
  exception when sqlstate 'P0001' then
    perform pg_temp.ck(sqlerrm not like '%pediu a exclusão%', 'bloqueio indevido: ' || sqlerrm);
  end;
end $$;

-- Quem não é admin não conclui nem marca reembolso.
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a04';
do $$ begin
  begin perform public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a04', 'anonimizar'); raise exception 'aluno concluiu';
  exception when insufficient_privilege then null; end;
  begin perform public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000a04', current_date); raise exception 'aluno marcou reembolso';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  perform pg_temp.ck((select reembolso_feito_em from public.exclusoes_conta_pendentes where aluno_id = '00000000-0000-4000-8000-000000000a04') is null, 'não-admin marcou');
  perform pg_temp.ck((select count(*) from public.registro_acoes_admin) = 0, 'recusa registrou ação');
end $$;

-- Admin: concluir o arrependimento sem "reembolso feito" é recusado (Carla e Eva), em qualquer modo.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';
do $$ begin
  perform pg_temp.ck(public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a04', 'anonimizar') = 'reembolso_pendente', 'concluiu sem reembolso (anonimizar)');
  perform pg_temp.ck(public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a04', 'excluir') = 'reembolso_pendente', 'concluiu sem reembolso (excluir)');
  -- Datas inválidas e pedidos que não são de arrependimento.
  perform pg_temp.ck(public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000a04', null) = 'data_invalida', 'data nula');
  perform pg_temp.ck(public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000a04', (now() at time zone 'America/Sao_Paulo')::date + 1) = 'data_invalida', 'data futura');
  perform pg_temp.ck(public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000a04', (now() at time zone 'America/Sao_Paulo')::date - 1) = 'data_invalida', 'data antes do pedido');
  perform pg_temp.ck(public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000a03', current_date) = 'sem_reembolso', 'renúncia não tem reembolso');
  perform pg_temp.ck(public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000999', current_date) = 'nao_encontrado', 'pedido inexistente');
end $$;
reset role;
do $$ begin
  perform pg_temp.ck((select reembolso_feito_em from public.exclusoes_conta_pendentes where aluno_id = '00000000-0000-4000-8000-000000000a04') is null, 'recusa marcou reembolso');
  perform pg_temp.ck((select count(*) from public.registro_acoes_admin) = 0, 'recusas registraram ação');
  perform pg_temp.ck((select count(*) from public.registros_creditos_encerrados where tipo = 'reembolso_feito') = 0, 'recusa gravou reembolso feito');
end $$;

-- Admin marca o reembolso da Carla (hoje) e conclui; os créditos são zerados.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';
do $$ begin
  perform pg_temp.ck(public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000a04', (now() at time zone 'America/Sao_Paulo')::date) = 'ok', 'marcar reembolso');
  perform pg_temp.ck(public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000a04', (now() at time zone 'America/Sao_Paulo')::date) = 'ja_marcado', 'marcar de novo');
  perform pg_temp.ck(public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a04', 'excluir') = 'tem_historico', 'pagamento exige anonimizar');
  perform pg_temp.ck(public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a04', 'anonimizar') = 'anonimizado', 'concluir Carla');
  perform pg_temp.ck(public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000a04', current_date) = 'ja_concluido', 'marcar depois de concluir');
end $$;
reset role;
do $$ begin
  perform pg_temp.ck((select status from public.contratacoes where id = '00000000-0000-4000-8000-000000000d04') = 'cancelada', 'créditos da Carla não foram zerados');
  perform pg_temp.ck(not exists (select 1 from public.exclusao_creditos_interno('00000000-0000-4000-8000-000000000a04')), 'Carla ainda tem crédito livre');
  perform pg_temp.ck((select tipo || ':' || creditos || ':' || valor || ':' || data_reembolso::text from public.registros_creditos_encerrados
                       where tipo = 'reembolso_feito') = 'reembolso_feito:3:300.00:' || (now() at time zone 'America/Sao_Paulo')::date::text, 'registro do reembolso feito');
  perform pg_temp.ck((select count(*) from public.registro_acoes_admin where acao = 'marcar_reembolso_exclusao'
       and alvo = '00000000-0000-4000-8000-000000000a04' and detalhes = '{"creditos": 3, "valor": 300.00}'::jsonb) = 1, 'ação do reembolso: ' ||
       (select coalesce(string_agg(detalhes::text, ';'), 'nenhuma') from public.registro_acoes_admin where acao = 'marcar_reembolso_exclusao'));
  perform pg_temp.ck((select count(*) from public.registro_acoes_admin where acao = 'concluir_exclusao_aluno'
       and alvo = '00000000-0000-4000-8000-000000000a04' and detalhes = '{"anonimizado": true, "reembolso": true, "creditos_zerados": 3}'::jsonb) = 1, 'ação de concluir Carla');
  -- Nenhum registro de ação carrega texto (só números e booleanos).
  perform pg_temp.ck(not exists (select 1 from public.registro_acoes_admin r, jsonb_each(r.detalhes) e where jsonb_typeof(e.value) not in ('number', 'boolean')), 'texto no registro de ações');
end $$;

-- Renúncia (Bia): excluir recusa (há pagamento), anonimizar zera o saldo; crédito novo depois do pedido barra Eva.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';
do $$ begin
  perform pg_temp.ck(public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a03', 'excluir') = 'tem_historico', 'Bia excluir');
  perform pg_temp.ck(public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a03', 'anonimizar') = 'anonimizado', 'Bia anonimizar');
  perform pg_temp.ck(public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000a06', (now() at time zone 'America/Sao_Paulo')::date) = 'ok', 'reembolso de Eva');
end $$;
reset role;
insert into public.contratacoes (aluno_id, encontros_total, valor) values ('00000000-0000-4000-8000-000000000a06', 1, 50);
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';
do $$ begin
  perform pg_temp.ck(public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a06', 'anonimizar') = 'creditos', 'crédito novo depois do pedido');
  -- Sem pedido de crédito, o crédito livre segue bloqueando (T-067): Dani renunciou, então passa; um pedido "sem_credito" com crédito não.
  perform pg_temp.ck(public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a05', 'anonimizar') = 'anonimizado', 'Dani anonimizar');
end $$;
reset role;
do $$ begin
  perform pg_temp.ck((select status from public.contratacoes where id = '00000000-0000-4000-8000-000000000d03') = 'cancelada', 'créditos da Bia não foram zerados');
  perform pg_temp.ck((select count(*) from public.registros_creditos_encerrados where tipo = 'renuncia' and contratacao_id = '00000000-0000-4000-8000-000000000d03') = 1, 'renúncia da Bia sumiu');
end $$;

-- Hugo (cortesia, sem nada a guardar) é excluído de verdade; o registro da renúncia continua, sem ele.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';
do $$ begin
  -- Cortesia sem encontros nem pagamento: pode apagar por inteiro.
  perform pg_temp.ck(public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000a08', 'excluir') = 'excluido', 'Hugo excluído');
end $$;
reset role;
do $$ begin
  perform pg_temp.ck(not exists (select 1 from auth.users where id = '00000000-0000-4000-8000-000000000a08')
                     and not exists (select 1 from public.contratacoes where id = '00000000-0000-4000-8000-000000000d08'), 'Hugo não foi apagado');
  perform pg_temp.ck((select tipo || ':' || creditos || ':' || valor from public.registros_creditos_encerrados
                       where contratacao_id = '00000000-0000-4000-8000-000000000d08') = 'renuncia:1:0.00', 'renúncia de Hugo não sobreviveu');
end $$;

-- Só de acréscimo: nem o dono do banco altera, apaga ou esvazia.
do $$ begin
  begin update public.registros_creditos_encerrados set creditos = 9; raise exception 'update aceito';
  exception when sqlstate '55000' then null; end;
  begin delete from public.registros_creditos_encerrados; raise exception 'delete aceito';
  exception when sqlstate '55000' then null; end;
  begin truncate public.registros_creditos_encerrados; raise exception 'truncate aceito';
  exception when sqlstate '55000' then null; end;
end $$;

-- Aluno e visitante não leem nem escrevem nos registros financeiros.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a07';
do $$ begin
  perform pg_temp.ck((select count(*) from public.registros_creditos_encerrados) = 0, 'aluno leu registros financeiros');
  begin insert into public.registros_creditos_encerrados (contratacao_id, tipo, creditos, valor, comprada_em, versao_texto)
    values (gen_random_uuid(), 'renuncia', 1, 1, current_date, 'x'); raise exception 'aluno gravou registro';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000a01';
do $$ begin
  perform pg_temp.ck((select count(*) from public.registros_creditos_encerrados) >= 4, 'admin não lê os registros');
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform count(*) from public.registros_creditos_encerrados; raise exception 'anon leu';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
