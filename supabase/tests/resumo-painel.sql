begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000211', 'resumo-admin@example.test'),
  ('00000000-0000-4000-8000-000000000212', 'resumo-aluno@example.test');
insert into public.perfis (id, papel, nome, email) values
  ('00000000-0000-4000-8000-000000000211', 'admin', 'Admin de teste', 'resumo-admin@example.test'),
  ('00000000-0000-4000-8000-000000000212', 'aluno', 'Aluno de teste', 'resumo-aluno@example.test');
insert into public.alunos (id, nome, email, whatsapp)
values ('00000000-0000-4000-8000-000000000212', 'Aluno de teste', 'resumo-aluno@example.test', '5511999900212');
insert into public.contratacoes (id, aluno_id, tema_outro, encontros_total, criado_em)
values
  ('00000000-0000-4000-8000-000000002211', '00000000-0000-4000-8000-000000000212', 'Tema 1', 1, now() - interval '7 days'),
  ('00000000-0000-4000-8000-000000002212', '00000000-0000-4000-8000-000000000212', 'Tema 2', 1, now() - interval '8 days'),
  ('00000000-0000-4000-8000-000000002213', '00000000-0000-4000-8000-000000000212', 'Tema 3', 1, now() - interval '9 days');
insert into public.encontros (contratacao_id, aluno_id, inicio, fim, status)
values
  ('00000000-0000-4000-8000-000000002212', '00000000-0000-4000-8000-000000000212', date_trunc('day', now(), 'America/Sao_Paulo') + interval '10 hours', date_trunc('day', now(), 'America/Sao_Paulo') + interval '11 hours', 'agendado'),
  ('00000000-0000-4000-8000-000000002213', '00000000-0000-4000-8000-000000000212', now() - interval '2 days', now() - interval '2 days' + interval '1 hour', 'realizado');
insert into public.leads (codigo, nome, whatsapp, qualificado, visto_em, status)
values ('GE-R211', 'Novo de teste', '5511999900111', true, null, 'novo'),
       ('GE-R212', 'Visto de teste', '5511999900112', true, now(), 'novo'),
       ('GE-R213', 'Perdido de teste', '5511999900113', true, null, 'perdido');
insert into public.emails_log (tipo, para, status)
values ('teste', 'resumo-aluno@example.test', 'falhou'),
       ('teste', 'resumo-aluno@example.test', 'enviado');

set local role authenticated;
do $$
declare
  r jsonb;
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000212', true);
  begin
    perform public.resumo_painel();
    raise exception 'Aluno nao deve ler o resumo.';
  exception when insufficient_privilege then null;
  end;
  if has_function_privilege('anon', 'public.resumo_painel()', 'execute') then
    raise exception 'Anon nao deve poder executar o resumo.';
  end if;
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000211', true);
  r := public.resumo_painel();
  if (r->'interessados'->>'total')::int is distinct from 1
    or (r->'aguardando'->>'total')::int is distinct from 1
    or (r->'hoje'->>'total')::int is distinct from 1
    or (r->'semana'->>'total')::int is distinct from 1
    or (r->'materiais'->>'total')::int is distinct from 1
    or (r->'falhas'->>'total')::int is distinct from 1
    or (r->'ultimos'->>'total')::int is distinct from 3
    or jsonb_array_length(r->'interessados'->'itens') is distinct from 1
    or r #>> '{interessados,itens,0,id}' is distinct from 'GE-R211'
    or (r #>> '{aguardando,itens,0,alerta}')::boolean is distinct from true
    or r #>> '{falhas,itens,0,titulo}' is distinct from 'teste'
  then
    raise exception 'Contagens, lista ou alerta nao conferem: %', r;
  end if;
end
$$;

rollback;
