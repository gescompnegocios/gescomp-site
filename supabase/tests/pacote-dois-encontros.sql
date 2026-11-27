-- Executar somente em banco de teste descartável, após as migrações.
begin;
insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000193'),
  ('00000000-0000-4000-8000-000000000194');
insert into public.perfis(id, papel) values
  ('00000000-0000-4000-8000-000000000193', 'admin'),
  ('00000000-0000-4000-8000-000000000194', 'aluno');
insert into public.alunos(id, nome, email, whatsapp) values
  ('00000000-0000-4000-8000-000000000194', 'Teste pacote', 'pacote@example.test', '5511990000194');
insert into public.contratacoes(id, aluno_id, encontros_total) values
  ('00000000-0000-4000-8000-000000001193', '00000000-0000-4000-8000-000000000194', 2);
update public.configuracoes set antecedencia_horas = 0, janela_dias = 7;
insert into public.disponibilidade(dia_semana, hora_inicio, hora_fim)
select dia, '00:00', '23:59' from generate_series(0, 6) dia;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000193';

do $$
declare
  contrato constant uuid := '00000000-0000-4000-8000-000000001193';
  primeiro_inicio timestamptz := (
    date_trunc('day', now() at time zone 'America/Sao_Paulo')
    at time zone 'America/Sao_Paulo'
  ) + interval '2 days 10 hours';
  encontro uuid;
begin
  encontro := public.agendar_encontro_admin(contrato, primeiro_inicio);
  update public.encontros set status = 'realizado' where id = encontro;

  if not exists (
    select 1 from public.contratacoes where id = contrato
      and status = 'aguardando_agendamento' and concluida_em is null
  ) then
    raise exception 'O primeiro encontro do pacote deve liberar o agendamento do segundo.';
  end if;

  encontro := public.agendar_encontro_admin(contrato, primeiro_inicio + interval '1 day');
  if not exists (select 1 from public.encontros where id = encontro and numero = 2) then
    raise exception 'O segundo encontro do pacote deve receber o número dois.';
  end if;
  update public.encontros set status = 'realizado' where id = encontro;

  if not exists (
    select 1 from public.contratacoes where id = contrato
      and status = 'concluida' and concluida_em is not null
  ) then
    raise exception 'A realização dos dois encontros deve concluir o pacote.';
  end if;
end
$$;
rollback;
