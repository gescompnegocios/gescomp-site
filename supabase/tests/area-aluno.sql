begin;
insert into auth.users (id,email) values
 ('00000000-0000-4000-8000-000000000181','area-a@example.test'),
 ('00000000-0000-4000-8000-000000000182','area-b@example.test');
insert into public.perfis (id,papel,nome,email) values
 ('00000000-0000-4000-8000-000000000181','aluno','Aluno A','area-a@example.test'),
 ('00000000-0000-4000-8000-000000000182','aluno','Aluno B','area-b@example.test');
insert into public.alunos (id,nome,email,whatsapp) values
 ('00000000-0000-4000-8000-000000000181','Aluno A','area-a@example.test','5511999900181'),
 ('00000000-0000-4000-8000-000000000182','Aluno B','area-b@example.test','5511999900182');
insert into public.alunos_notas (aluno_id,texto) values
 ('00000000-0000-4000-8000-000000000181','Nota de teste do aluno A'),
 ('00000000-0000-4000-8000-000000000182','Nota de teste do aluno B');
insert into public.contratacoes (id,aluno_id,tema_outro,encontros_total) values
 ('00000000-0000-4000-8000-000000001181','00000000-0000-4000-8000-000000000181','Tema A',1),
 ('00000000-0000-4000-8000-000000001182','00000000-0000-4000-8000-000000000182','Tema B',1);
insert into public.encontros (contratacao_id,aluno_id,inicio,fim,status) values
 ('00000000-0000-4000-8000-000000001181','00000000-0000-4000-8000-000000000181',now()-interval '3 days',now()-interval '3 days'+interval '1 hour','realizado'),
 ('00000000-0000-4000-8000-000000001182','00000000-0000-4000-8000-000000000182',now()-interval '2 days',now()-interval '2 days'+interval '1 hour','realizado');
insert into public.materiais (contratacao_id,titulo,arquivo_path,nome_arquivo) values
 ('00000000-0000-4000-8000-000000001181','Arquivo A','contratacoes/00000000-0000-4000-8000-000000001181/a.pdf','a.pdf'),
 ('00000000-0000-4000-8000-000000001182','Arquivo B','contratacoes/00000000-0000-4000-8000-000000001182/b.pdf','b.pdf');
insert into storage.objects (bucket_id,name) values
 ('materiais','contratacoes/00000000-0000-4000-8000-000000001181/a.pdf'),
 ('materiais','contratacoes/00000000-0000-4000-8000-000000001182/b.pdf');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000181';

do $$
declare alterados integer;
begin
  if (select count(*) from public.alunos) <> 1
     or (select count(*) from public.contratacoes) <> 1
     or (select count(*) from public.encontros) <> 1
     or exists(select 1 from public.alunos_notas)
     or exists(select 1 from public.alunos where email = 'area-b@example.test')
  then raise exception 'A area do aluno expos dados de terceiros ou notas privadas.'; end if;

  if (select count(*) from public.materiais) <> 1
     or (select count(*) from storage.objects where bucket_id = 'materiais') <> 1
     or exists(select 1 from storage.objects where name = 'contratacoes/00000000-0000-4000-8000-000000001182/b.pdf')
  then raise exception 'O aluno leu o caminho do arquivo de outro contrato.'; end if;

  update public.alunos set nome = 'Aluno A atualizado', whatsapp = '5511999990181', cidade = 'Aracaju', uf = 'SE'
  where id = auth.uid();
  get diagnostics alterados = row_count;
  if alterados <> 1 then raise exception 'A atualizacao do proprio perfil falhou.'; end if;

  update public.alunos set nome = 'Alteracao indevida' where id <> auth.uid();
  get diagnostics alterados = row_count;
  if alterados <> 0 then raise exception 'Um aluno alterou outro perfil.'; end if;

  update public.alunos set ativo = false where id = auth.uid();
  if not exists(select 1 from public.alunos where id = auth.uid() and ativo)
  then raise exception 'Aluno alterou o proprio estado de acesso.'; end if;
end
$$;
rollback;
