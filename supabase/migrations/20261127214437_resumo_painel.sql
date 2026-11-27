-- Leitura administrativa com as mesmas permissões e políticas das tabelas.
create or replace function public.resumo_painel()
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  resultado jsonb;
begin
  if not public.is_admin() then
    raise exception 'Acesso administrativo necessário.' using errcode = '42501';
  end if;

  with
  limites as (
    select date_trunc('day', now() at time zone 'America/Sao_Paulo') as dia,
           date_trunc('week', now() at time zone 'America/Sao_Paulo') as semana
  ),
  encontros as (
    select e.id, e.aluno_id, e.contratacao_id, e.inicio, e.status, a.nome,
           coalesce(t.titulo, c.tema_outro, 'Mentoria') as tema
      from public.encontros e
      join public.alunos a on a.id = e.aluno_id
      join public.contratacoes c on c.id = e.contratacao_id
      left join public.temas t on t.slug = c.tema_slug
  ),
  aguardando as (
    select distinct on (a.id) a.id, a.nome, c.criado_em,
           coalesce(t.titulo, c.tema_outro, 'Mentoria') as tema
      from public.alunos a
      join public.contratacoes c on c.aluno_id = a.id
      left join public.temas t on t.slug = c.tema_slug
     where a.ativo and c.status = 'aguardando_agendamento'
       and not exists (
         select 1 from public.encontros e where e.contratacao_id = c.id and e.status = 'agendado'
       )
     order by a.id, c.criado_em, c.id
  ),
  leads as (
    select l.id, l.codigo, l.nome, l.criado_em, l.qualificado, l.visto_em, l.status,
           coalesce(t.titulo, l.tema_outro, 'Tema não informado') as tema
      from public.leads l
      left join public.temas t on t.slug = l.tema_slug
  ),
  entradas(categoria, id, aluno_id, titulo, descricao, quando, alerta) as (
    select 'interessados', l.codigo, null::uuid, l.nome, l.tema, l.criado_em, false
      from leads l
     where l.qualificado and l.visto_em is null and l.status in ('novo', 'em_conversa')
    union all
    select 'ultimos', l.codigo, null::uuid, l.nome, l.tema, l.criado_em, false from leads l
    union all
    select 'aguardando', a.id::text, a.id, a.nome, a.tema, a.criado_em, a.criado_em < now() - interval '5 days'
      from aguardando a
    union all
    select 'hoje', e.id::text, e.aluno_id, e.nome, e.tema, e.inicio, false
      from encontros e cross join limites l
     where e.status = 'agendado'
       and e.inicio >= l.dia at time zone 'America/Sao_Paulo'
       and e.inicio < (l.dia + interval '1 day') at time zone 'America/Sao_Paulo'
    union all
    select 'semana', e.id::text, e.aluno_id, e.nome, e.tema, e.inicio, false
      from encontros e cross join limites l
     where e.status = 'agendado'
       and e.inicio >= l.semana at time zone 'America/Sao_Paulo'
       and e.inicio < (l.semana + interval '7 days') at time zone 'America/Sao_Paulo'
    union all
    select 'proximos', e.id::text, e.aluno_id, e.nome, e.tema, e.inicio, false
      from encontros e
     where e.status = 'agendado' and e.inicio >= now() and e.inicio < now() + interval '7 days'
    union all
    select 'materiais', e.id::text, e.aluno_id, e.nome, e.tema, e.inicio, false
      from encontros e
     where e.status = 'realizado'
       and not exists (
         select 1 from public.materiais m where m.contratacao_id = e.contratacao_id and m.encontro_id = e.id
       )
    union all
    select 'falhas', m.id::text, null::uuid, m.tipo, coalesce(m.assunto, 'Sem assunto'), m.criado_em, false
      from public.emails_log m where m.status = 'falhou'
  ),
  ordenadas as (
    select e.*,
           count(*) over (partition by categoria) as total,
           row_number() over (partition by categoria order by
             case when categoria in ('aguardando','hoje','semana','proximos') then quando end,
             quando desc, id
           ) as posicao
      from entradas e
  ),
  agrupadas as (
    select categoria, jsonb_build_object(
      'total', max(total),
      'itens', jsonb_agg(jsonb_build_object(
        'id', id, 'alunoId', aluno_id, 'titulo', titulo, 'descricao', descricao,
        'quando', quando, 'alerta', alerta
      ) order by posicao)
    ) as dados
      from ordenadas
     where posicao <= 50
     group by categoria
  )
  select coalesce(jsonb_object_agg(categoria, dados), '{}'::jsonb) into resultado from agrupadas;
  return resultado;
end
$$;

revoke execute on function public.resumo_painel() from public, anon, authenticated;
grant execute on function public.resumo_painel() to authenticated;
