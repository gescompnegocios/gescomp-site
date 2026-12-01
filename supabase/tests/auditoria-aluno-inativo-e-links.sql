-- Regressão da auditoria de 01/12/2026. Execute após os stubs e todas as migrações, em banco descartável.
begin;
insert into auth.users (id,email) values
 ('00000000-0000-4000-8000-000000000291','audit-ativo@example.test'),
 ('00000000-0000-4000-8000-000000000292','audit-inativo@example.test');
insert into public.perfis (id,papel,nome,email) values
 ('00000000-0000-4000-8000-000000000291','aluno','Ativo','audit-ativo@example.test'),
 ('00000000-0000-4000-8000-000000000292','aluno','Inativo','audit-inativo@example.test');
insert into public.alunos (id,nome,email,whatsapp,ativo) values
 ('00000000-0000-4000-8000-000000000291','Ativo','audit-ativo@example.test','5511999900291',true),
 ('00000000-0000-4000-8000-000000000292','Inativo','audit-inativo@example.test','5511999900292',false);

-- Permitido: aluno ativo edita o próprio cadastro. Negado: aluno inativo não edita.
set local role authenticated;
do $$
declare alterados integer;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000291',true);
  update public.alunos set cidade = 'Aracaju' where id = auth.uid();
  get diagnostics alterados = row_count;
  if alterados <> 1 then raise exception 'O aluno ativo deve editar o proprio cadastro.'; end if;

  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000292',true);
  if not exists (select 1 from public.alunos where id = auth.uid()) then
    raise exception 'A conta inativa deve continuar lendo o proprio cadastro.';
  end if;
  update public.alunos set cidade = 'Lagarto', ativo = true where id = auth.uid();
  get diagnostics alterados = row_count;
  if alterados <> 0 then raise exception 'Conta inativa editou o proprio cadastro.'; end if;
end $$;
reset role;
do $$ begin
  if (select ativo or cidade is not null from public.alunos where id = '00000000-0000-4000-8000-000000000292')
  then raise exception 'A conta inativa foi reativada ou alterada.'; end if;
end $$;

-- Links: https aceito; esquemas perigosos e espaços recusados.
update public.configuracoes set zoom_link_padrao = 'https://zoom.us/j/1234567890' where id = 1;
insert into public.contratacoes (id,aluno_id,encontros_total) values
 ('00000000-0000-4000-8000-000000001291','00000000-0000-4000-8000-000000000291',1);
insert into public.encontros (id,contratacao_id,aluno_id,inicio,fim,link_reuniao) values
 ('00000000-0000-4000-8000-000000002291','00000000-0000-4000-8000-000000001291','00000000-0000-4000-8000-000000000291',
  now()+interval '30 days',now()+interval '30 days 1 hour','https://zoom.us/j/1');
do $$
declare ruim text;
begin
  foreach ruim in array array['javascript:alert(1)','data:text/html,x','http://zoom.us/j/1','https://zoom.us/j/1 x',' https://zoom.us/j/1'] loop
    begin
      update public.configuracoes set zoom_link_padrao = ruim where id = 1;
      raise exception 'Link padrao aceito: %', ruim;
    exception when check_violation then null; end;
    begin
      update public.encontros set link_reuniao = ruim where id = '00000000-0000-4000-8000-000000002291';
      raise exception 'Link do encontro aceito: %', ruim;
    exception when check_violation then null; end;
  end loop;
  update public.encontros set link_reuniao = null where id = '00000000-0000-4000-8000-000000002291';
end $$;
rollback;
