-- Reserva e remarcação administrativas. As políticas de tabela continuam em vigor;
-- a autorização é conferida também dentro de cada função SECURITY DEFINER.
create or replace function public.validar_horario_admin(p_inicio timestamptz, p_fim timestamptz, p_excluir uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.configuracoes%rowtype; local_inicio timestamp; local_fim timestamp;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Acesso restrito à administração.' using errcode = '42501';
  end if;
  select * into strict c from public.configuracoes where id = 1;
  if p_inicio is null or p_fim is null or not isfinite(p_inicio) or not isfinite(p_fim)
     or p_fim - p_inicio < interval '15 minutes' or p_fim - p_inicio > interval '480 minutes' then
    raise exception 'Duração inválida: use entre 15 e 480 minutos.' using errcode = '22023';
  end if;
  if p_inicio < now() + make_interval(hours => c.antecedencia_horas)
     or p_inicio >= now() + make_interval(days => c.janela_dias) then
    raise exception 'Horário fora da antecedência ou janela permitida.' using errcode = 'P0001';
  end if;
  local_inicio := p_inicio at time zone 'America/Sao_Paulo';
  local_fim := p_fim at time zone 'America/Sao_Paulo';
  if local_inicio::date <> local_fim::date or not exists (
    select 1 from public.disponibilidade d
    where d.dia_semana = extract(dow from local_inicio)::int
      and local_inicio::time >= d.hora_inicio and local_fim::time <= d.hora_fim
  ) then raise exception 'Horário fora da disponibilidade.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.bloqueios b where tstzrange(b.inicio,b.fim,'[)') && tstzrange(p_inicio,p_fim,'[)'))
    or exists (select 1 from public.encontros e where e.id is distinct from p_excluir
      and e.status in ('agendado','realizado')
      and tstzrange(e.inicio - make_interval(mins => c.intervalo_minutos), e.fim + make_interval(mins => c.intervalo_minutos),'[)') && tstzrange(p_inicio,p_fim,'[)')) then
    raise exception 'Horário indisponível ou em conflito.' using errcode = 'P0001';
  end if;
end $$;
revoke all on function public.validar_horario_admin(timestamptz,timestamptz,uuid) from public, anon, authenticated;

create or replace function public.agendar_encontro_admin(p_contratacao uuid, p_inicio timestamptz)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare ct public.contratacoes%rowtype; usados int; dur int; novo uuid;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Acesso restrito à administração.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(741527031);
  select * into ct from public.contratacoes where id = p_contratacao for update;
  if not found then raise exception 'Mentoria não encontrada.' using errcode = 'P0002'; end if;
  if ct.status in ('cancelada','concluida') then raise exception 'Esta mentoria não aceita novos agendamentos.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.encontros where contratacao_id = ct.id and status = 'agendado') then
    raise exception 'Já existe encontro agendado.' using errcode = 'P0001'; end if;
  select count(*) into usados from public.encontros where contratacao_id = ct.id and status in ('agendado','realizado','falta');
  if usados >= ct.encontros_total then raise exception 'Todos os encontros já foram usados.' using errcode = 'P0001'; end if;
  select duracao_minutos into strict dur from public.configuracoes where id = 1;
  perform public.validar_horario_admin(p_inicio, p_inicio + make_interval(mins => dur));
  insert into public.encontros (contratacao_id, aluno_id, numero, inicio, fim, criado_por)
  values (ct.id, ct.aluno_id, usados + 1, p_inicio, p_inicio + make_interval(mins => dur), 'admin') returning id into novo;
  return novo;
exception when exclusion_violation then raise exception 'Horário indisponível ou em conflito.' using errcode = 'P0001';
end $$;

create or replace function public.remarcar_encontro_admin(p_encontro uuid, p_inicio timestamptz, p_fim timestamptz default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare e public.encontros%rowtype; novo_fim timestamptz;
begin
  if auth.uid() is null or not public.is_admin() then raise exception 'Acesso restrito à administração.' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(741527031);
  select * into e from public.encontros where id = p_encontro for update;
  if not found then raise exception 'Encontro não encontrado.' using errcode = 'P0002'; end if;
  if e.status <> 'agendado' then raise exception 'Somente encontros agendados podem ser remarcados.' using errcode = 'P0001'; end if;
  novo_fim := coalesce(p_fim, p_inicio + (e.fim - e.inicio));
  if p_inicio is not distinct from e.inicio and novo_fim is not distinct from e.fim then return e.id; end if;
  perform public.validar_horario_admin(p_inicio, novo_fim, e.id);
  update public.encontros set inicio = p_inicio, fim = novo_fim where id = e.id;
  return e.id;
exception when exclusion_violation then raise exception 'Horário indisponível ou em conflito.' using errcode = 'P0001';
end $$;

create or replace function public.registrar_remarcacao()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.inicio is distinct from old.inicio or new.fim is distinct from old.fim) and old.status = 'agendado' then
    new.remarcacoes := old.remarcacoes + 1;
    new.historico := old.historico || jsonb_build_object('inicio_anterior', old.inicio, 'fim_anterior', old.fim, 'alterado_em', now());
    new.lembrete_enviado_em := null;
  end if;
  return new;
end $$;
revoke all on function public.agendar_encontro_admin(uuid,timestamptz), public.remarcar_encontro_admin(uuid,timestamptz,timestamptz) from public, anon;
grant execute on function public.agendar_encontro_admin(uuid,timestamptz), public.remarcar_encontro_admin(uuid,timestamptz,timestamptz) to authenticated;

-- Todos os caminhos de reserva obtêm a mesma trava antes de consultar a agenda.
-- O corpo já existente continua responsável pelas regras e mensagens do aluno.
alter function public.agendar_encontro(uuid,timestamptz) rename to agendar_encontro_aluno_interno;
revoke all on function public.agendar_encontro_aluno_interno(uuid,timestamptz) from public, anon, authenticated;
create function public.agendar_encontro(p_contratacao uuid, p_inicio timestamptz)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(741527031);
  return public.agendar_encontro_aluno_interno(p_contratacao,p_inicio);
end $$;
revoke all on function public.agendar_encontro(uuid,timestamptz) from public, anon;
grant execute on function public.agendar_encontro(uuid,timestamptz) to authenticated;

-- Impede criar ou mover um bloqueio sobre um encontro existente. A mesma
-- trava protege a consulta de disponibilidade feita pelas RPCs de reserva.
create function public.validar_bloqueio_agenda()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(741527031);
  if exists (select 1 from public.encontros e where e.status in ('agendado','realizado')
    and tstzrange(e.inicio,e.fim,'[)') && tstzrange(new.inicio,new.fim,'[)')) then
    raise exception 'O bloqueio coincide com um encontro existente.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.validar_bloqueio_agenda() from public, anon, authenticated;
create trigger trg_bloqueios_agenda before insert or update of inicio,fim on public.bloqueios
for each row execute function public.validar_bloqueio_agenda();

-- Escritas de horário e criação passam pelas RPCs; edição administrativa
-- direta é limitada aos campos usados pela ficha e agenda.
revoke insert, update, delete on public.encontros from authenticated;
grant update (status, link_reuniao) on public.encontros to authenticated;
revoke execute on function public.agendar_encontro_aluno_interno(uuid,timestamptz) from service_role;
grant execute on function public.agendar_encontro(uuid,timestamptz) to service_role;

-- Reativar um encontro ignoraria as verificações de horário e pacote das RPCs.
create function public.impedir_reativacao_encontro()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status <> 'agendado' and new.status = 'agendado' then
    raise exception 'Um encontro encerrado não pode voltar a agendado.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.impedir_reativacao_encontro() from public, anon, authenticated, service_role;
create trigger trg_encontros_impedir_reativacao before update of status on public.encontros
for each row execute function public.impedir_reativacao_encontro();
