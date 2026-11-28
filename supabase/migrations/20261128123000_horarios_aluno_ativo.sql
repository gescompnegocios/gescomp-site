create or replace function public.horarios_livres()
returns table (inicio timestamptz, fim timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare
  c public.configuracoes%rowtype;
  tz constant text := 'America/Sao_Paulo';
  hoje date;
begin
  if auth.uid() is null or not (public.aluno_ativo() or public.is_admin()) then
    return;
  end if;
  select * into c from public.configuracoes where id = 1;
  hoje := (now() at time zone tz)::date;

  return query
  with dias as (
    select d::date as dia from generate_series(hoje, hoje + c.janela_dias, interval '1 day') d
  ),
  faixas as (
    select (dias.dia + disp.hora_inicio) at time zone tz as f_ini,
           (dias.dia + disp.hora_fim)    at time zone tz as f_fim
    from dias
    join public.disponibilidade disp
      on disp.dia_semana = extract(dow from dias.dia)::int
  ),
  slots as (
    select s as s_ini, s + make_interval(mins => c.duracao_minutos) as s_fim
    from faixas,
         generate_series(f_ini, f_fim - make_interval(mins => c.duracao_minutos),
                         make_interval(mins => c.duracao_minutos + c.intervalo_minutos)) s
  )
  select slots.s_ini, slots.s_fim
  from slots
  where slots.s_ini >= now() + make_interval(hours => c.antecedencia_horas)
    and slots.s_ini <  now() + make_interval(days => c.janela_dias)
    and not exists (
      select 1 from public.bloqueios b
      where tstzrange(b.inicio, b.fim) && tstzrange(slots.s_ini, slots.s_fim))
    and not exists (
      select 1 from public.encontros e
      where e.status in ('agendado','realizado')
        and tstzrange(e.inicio - make_interval(mins => c.intervalo_minutos),
                      e.fim    + make_interval(mins => c.intervalo_minutos))
            && tstzrange(slots.s_ini, slots.s_fim))
  order by 1;
end $$;
