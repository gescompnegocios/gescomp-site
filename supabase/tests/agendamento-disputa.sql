-- Executar somente em banco de teste descartável, depois das migrações.
begin;

insert into auth.users (id, email) values
 ('00000000-0000-4000-8000-000000000161', 'agenda-1@example.test'),
 ('00000000-0000-4000-8000-000000000162', 'agenda-2@example.test');

insert into public.perfis (id, papel, nome, email) values
 ('00000000-0000-4000-8000-000000000161', 'aluno', 'Aluno 1', 'agenda-1@example.test'),
 ('00000000-0000-4000-8000-000000000162', 'aluno', 'Aluno 2', 'agenda-2@example.test');

insert into public.alunos (id, nome, email, whatsapp) values
 ('00000000-0000-4000-8000-000000000161', 'Aluno 1', 'agenda-1@example.test', '5511990000161'),
 ('00000000-0000-4000-8000-000000000162', 'Aluno 2', 'agenda-2@example.test', '5511990000162');

insert into public.contratacoes (id, aluno_id, tema_slug, encontros_total, valor) values
 ('00000000-0000-4000-8000-000000001161', '00000000-0000-4000-8000-000000000161', 'notas-fiscais', 2, 270),
 ('00000000-0000-4000-8000-000000001162', '00000000-0000-4000-8000-000000000162', 'mei-na-pratica', 1, 150);

set local role authenticated;
do $$
declare
  horario timestamptz;
  encontro uuid;
  rejeitou boolean := false;
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000161', true);
  select min(h.inicio) into horario from public.horarios_livres() h;
  if horario is null then raise exception 'A prova precisa de pelo menos um horário disponível.'; end if;
  encontro := public.agendar_encontro('00000000-0000-4000-8000-000000001161', horario);
  if encontro is null then raise exception 'A primeira reserva não gerou um encontro.'; end if;
  perform set_config('gescomp.t016_encontro', encontro::text, true);

  begin
    perform public.agendar_encontro('00000000-0000-4000-8000-000000001161', horario);
  exception when raise_exception then
    if sqlerrm <> 'Você já tem um encontro agendado.' then raise; end if;
    rejeitou := true;
  end;
  if not rejeitou then raise exception 'O pacote aceitou dois encontros em aberto.'; end if;

  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000162', true);
  if exists (select 1 from public.horarios_livres() h where h.inicio = horario) then
    raise exception 'O horário reservado continua visível ao segundo aluno.';
  end if;

  rejeitou := false;
  begin
    perform public.agendar_encontro('00000000-0000-4000-8000-000000001162', horario);
  exception when raise_exception then
    if sqlerrm <> 'Esse horário não está mais disponível. Escolha outro.' then raise; end if;
    rejeitou := true;
  end;
  if not rejeitou then raise exception 'A RPC aceitou uma disponibilidade desatualizada.'; end if;
end $$;
reset role;

-- Exercita a restrição usada entre duas consultas de disponibilidade concorrentes.
do $$
declare
  primeira public.encontros%rowtype;
  rejeitou boolean := false;
begin
  select * into strict primeira from public.encontros
   where id = current_setting('gescomp.t016_encontro')::uuid;
  begin
    insert into public.encontros (contratacao_id, aluno_id, numero, inicio, fim, criado_por)
    values ('00000000-0000-4000-8000-000000001162', '00000000-0000-4000-8000-000000000162',
            1, primeira.inicio, primeira.fim, 'aluno');
  exception when exclusion_violation then
    rejeitou := true;
  end;
  if not rejeitou then raise exception 'O banco deixou gravar uma segunda reserva sobreposta.'; end if;
end $$;

rollback;
