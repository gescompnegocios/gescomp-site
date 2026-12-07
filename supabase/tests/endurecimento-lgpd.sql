-- T-063: endurecimento da adequação LGPD. Banco descartável, após stubs e todas as migrações. Falha com exception.
-- Corrida entre agendar e pedir a exclusão: a trava vale também na gravação do encontro do aluno.
begin;
create function pg_temp.ck(ok boolean, msg text) returns void language plpgsql as $$
begin if ok is not true then raise exception '%', msg; end if; end $$;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000f0a02', 'ana@example.test');
insert into public.perfis (id, papel, nome, email) values ('00000000-0000-4000-8000-0000000f0a02', 'aluno', 'Ana', 'ana@example.test');
insert into public.alunos (id, nome, email, whatsapp) values ('00000000-0000-4000-8000-0000000f0a02', 'Ana', 'ana@example.test', '5511990000902');
insert into public.contratacoes (id, aluno_id, encontros_total, valor, forma_pagamento) values
  ('00000000-0000-4000-8000-0000000f0d02', '00000000-0000-4000-8000-0000000f0a02', 5, 500, 'InfinitePay');

-- Sem pedido aberto: o encontro do aluno entra.
insert into public.encontros (contratacao_id, aluno_id, numero, inicio, fim, criado_por) values
  ('00000000-0000-4000-8000-0000000f0d02', '00000000-0000-4000-8000-0000000f0a02', 1,
   now() + interval '3 days', now() + interval '3 days 1 hour', 'aluno');

-- Pedido aberto: o encontro do aluno é recusado na gravação, com a mensagem de sempre; o da administradora entra.
insert into public.exclusoes_conta_pendentes (aluno_id) values ('00000000-0000-4000-8000-0000000f0a02');
do $$ begin
  begin
    insert into public.encontros (contratacao_id, aluno_id, numero, inicio, fim, criado_por) values
      ('00000000-0000-4000-8000-0000000f0d02', '00000000-0000-4000-8000-0000000f0a02', 2,
       now() + interval '4 days', now() + interval '4 days 1 hour', 'aluno');
    raise exception 'encontro do aluno entrou com pedido aberto';
  exception when sqlstate 'P0001' then
    perform pg_temp.ck(sqlerrm like '%pediu a exclusão%', 'mensagem inesperada: ' || sqlerrm);
  end;
end $$;
insert into public.encontros (contratacao_id, aluno_id, numero, inicio, fim, criado_por) values
  ('00000000-0000-4000-8000-0000000f0d02', '00000000-0000-4000-8000-0000000f0a02', 2,
   now() + interval '5 days', now() + interval '5 days 1 hour', 'admin');

-- Pedido já concluído não bloqueia mais.
update public.exclusoes_conta_pendentes set concluida_em = now();
insert into public.encontros (contratacao_id, aluno_id, numero, inicio, fim, criado_por) values
  ('00000000-0000-4000-8000-0000000f0d02', '00000000-0000-4000-8000-0000000f0a02', 3,
   now() + interval '6 days', now() + interval '6 days 1 hour', 'aluno');

-- A função do gatilho não é chamável pela API.
do $$ begin
  perform pg_temp.ck(not has_function_privilege('anon', 'public.encontros_sem_pedido_de_exclusao()', 'execute'), 'anon executa o gatilho');
  perform pg_temp.ck(not has_function_privilege('authenticated', 'public.encontros_sem_pedido_de_exclusao()', 'execute'), 'authenticated executa o gatilho');
  perform pg_temp.ck(not has_function_privilege('service_role', 'public.encontros_sem_pedido_de_exclusao()', 'execute'), 'service_role executa o gatilho');
end $$;
rollback;
