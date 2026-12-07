-- T-069: apagar_minha_data_nascimento() — o aluno retira a própria data de nascimento; ninguém mexe na dos outros.
-- Banco descartável, após stubs e todas as migrações. Falha com exception.
begin;
insert into auth.users (id, email) values
 ('00000000-0000-4000-8000-000000000b01','a@example.test'),
 ('00000000-0000-4000-8000-000000000b02','b@example.test'),
 ('00000000-0000-4000-8000-000000000b03','desativada@example.test');
insert into public.perfis (id, papel, nome, email) values
 ('00000000-0000-4000-8000-000000000b01','aluno','Aluna A','a@example.test'),
 ('00000000-0000-4000-8000-000000000b02','aluno','Aluno B','b@example.test'),
 ('00000000-0000-4000-8000-000000000b03','aluno','Aluna Desativada','desativada@example.test');
insert into public.alunos (id, nome, email, whatsapp, data_nascimento, cidade, ativo) values
 ('00000000-0000-4000-8000-000000000b01','Aluna A','a@example.test','5511990000b01','1990-05-05','Aracaju', true),
 ('00000000-0000-4000-8000-000000000b02','Aluno B','b@example.test','5511990000b02','1985-01-01','Recife', true),
 ('00000000-0000-4000-8000-000000000b03','Aluna Desativada','desativada@example.test','5511990000b03','2000-02-02','Maceió', false);

do $$ begin
  if has_function_privilege('anon', 'public.apagar_minha_data_nascimento()', 'execute') then raise exception 'anon com EXECUTE'; end if;
  if has_function_privilege('service_role', 'public.apagar_minha_data_nascimento()', 'execute') then raise exception 'service_role com EXECUTE'; end if;
  if not has_function_privilege('authenticated', 'public.apagar_minha_data_nascimento()', 'execute') then raise exception 'authenticated sem EXECUTE'; end if;
end $$;

set local role anon;
do $$ begin
  begin perform public.apagar_minha_data_nascimento(); raise exception 'anon apagou';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000b01';
do $$ begin
  if public.apagar_minha_data_nascimento() is not true then raise exception 'A não apagou a própria data'; end if;
  if public.apagar_minha_data_nascimento() is not false then raise exception 'segunda chamada deveria devolver false'; end if;
end $$;
reset role;
do $$ begin
  if (select data_nascimento from public.alunos where id = '00000000-0000-4000-8000-000000000b01') is not null then raise exception 'data de A ficou'; end if;
  -- só a data foi apagada: conta, nome, cidade e acesso continuam
  if not exists (select 1 from public.alunos where id = '00000000-0000-4000-8000-000000000b01'
                  and nome = 'Aluna A' and cidade = 'Aracaju' and ativo) then raise exception 'outro dado de A mudou'; end if;
  if (select data_nascimento from public.alunos where id = '00000000-0000-4000-8000-000000000b02') <> date '1985-01-01' then
    raise exception 'data de B mexida por A'; end if;
end $$;

-- A conta desativada também consegue retirar (a edição normal está bloqueada para ela pela política).
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000b03';
do $$ begin
  if public.apagar_minha_data_nascimento() is not true then raise exception 'desativada não apagou'; end if;
end $$;
reset role;
do $$ begin
  if (select data_nascimento from public.alunos where id = '00000000-0000-4000-8000-000000000b03') is not null then raise exception 'data da desativada ficou'; end if;
  if (select ativo from public.alunos where id = '00000000-0000-4000-8000-000000000b03') then raise exception 'ativo mudou'; end if;
end $$;

-- Quem não tem ficha de aluno (ex.: sem login ou outro papel) não altera nada.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000999';
do $$ begin
  if public.apagar_minha_data_nascimento() is not false then raise exception 'sem ficha deveria devolver false'; end if;
end $$;
reset role;
do $$ begin
  if (select data_nascimento from public.alunos where id = '00000000-0000-4000-8000-000000000b02') <> date '1985-01-01' then
    raise exception 'data de B mexida'; end if;
end $$;
rollback;
