begin;

insert into auth.users (id, email) values
 ('00000000-0000-4000-8000-000000000191', 'horarios-ativo@example.test'),
 ('00000000-0000-4000-8000-000000000192', 'horarios-inativo@example.test'),
 ('00000000-0000-4000-8000-000000000193', 'horarios-admin@example.test'),
 ('00000000-0000-4000-8000-000000000194', 'horarios-sem-perfil@example.test');

insert into public.perfis (id, papel) values
 ('00000000-0000-4000-8000-000000000191', 'aluno'),
 ('00000000-0000-4000-8000-000000000192', 'aluno'),
 ('00000000-0000-4000-8000-000000000193', 'admin');

insert into public.alunos (id, nome, email, whatsapp, ativo) values
 ('00000000-0000-4000-8000-000000000191', 'Ativo', 'horarios-ativo@example.test', '5511999900191', true),
 ('00000000-0000-4000-8000-000000000192', 'Inativo', 'horarios-inativo@example.test', '5511999900192', false);

insert into public.disponibilidade (dia_semana, hora_inicio, hora_fim)
values (extract(dow from (now() at time zone 'America/Sao_Paulo') + interval '2 days')::smallint, time '10:00', time '18:00');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000191';
do $$
begin
  if not exists (select 1 from public.horarios_livres()) then
    raise exception 'O aluno ativo deve consultar horários livres.';
  end if;
end $$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000193';
do $$
begin
  if not exists (select 1 from public.horarios_livres()) then
    raise exception 'A administração deve manter acesso aos horários livres.';
  end if;
end $$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000192';
do $$
begin
  if exists (select 1 from public.horarios_livres()) then
    raise exception 'Conta inativa deve receber lista vazia.';
  end if;
end $$;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000194';
do $$
begin
  if exists (select 1 from public.horarios_livres()) then
    raise exception 'Conta sem perfil deve receber lista vazia.';
  end if;
  if has_function_privilege('anon', 'public.horarios_livres()', 'EXECUTE') then
    raise exception 'O papel anônimo deve continuar sem EXECUTE.';
  end if;
end $$;

rollback;
