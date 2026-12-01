begin;

do $$
declare
  tabela text;
begin
  foreach tabela in array array['public.perfis','public.convites','public.emails_log'] loop
    if has_table_privilege('anon', tabela, 'SELECT,INSERT,UPDATE,DELETE')
      or has_table_privilege('authenticated', tabela, 'INSERT,UPDATE,DELETE')
      or not has_table_privilege('service_role', tabela, 'SELECT')
      or not has_table_privilege('service_role', tabela, 'INSERT')
      or not has_table_privilege('service_role', tabela, 'UPDATE')
    then
      raise exception 'Matriz de acesso inesperada: %', tabela;
    end if;
  end loop;
  if has_column_privilege('authenticated', 'public.convites', 'token_hash', 'SELECT')
    or has_column_privilege('authenticated', 'public.convites', 'observacao', 'SELECT')
    or has_column_privilege('authenticated', 'public.emails_log', 'para', 'SELECT')
    or has_column_privilege('authenticated', 'public.emails_log', 'resend_id', 'SELECT')
    or not has_column_privilege('service_role', 'public.convites', 'token_hash', 'SELECT')
    or not has_column_privilege('service_role', 'public.emails_log', 'resend_id', 'SELECT')
  then
    raise exception 'Acesso a colunas internas diferente do esperado.';
  end if;
end $$;

insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000261'),
  ('00000000-0000-4000-8000-000000000262');

set local role service_role;
insert into public.perfis(id, papel, nome, email) values
  ('00000000-0000-4000-8000-000000000261', 'admin', 'Admin ficticio', 'teste-perfis-admin@example.test'),
  ('00000000-0000-4000-8000-000000000262', 'aluno', 'Aluno ficticio', 'teste-perfis-aluno@example.test');
insert into public.leads(id, codigo, nome, whatsapp, qualificado)
  values ('00000000-0000-4000-8000-000000000263','GE-T261','Lead ficticio','5511990000263',true);
insert into public.convites(lead_id, token_hash, encontros_total, expira_em, observacao)
  values ('00000000-0000-4000-8000-000000000263',repeat('d',64),1,now()+interval '1 day','Ficticio');
insert into public.emails_log(tipo, para, status) values
  ('teste-privilegios-ensina', 'teste-perfis-aluno@example.test', 'falhou');

reset role;
set local role authenticated;

do $$
declare
  resumo jsonb;
  cfg json;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000261',true);
  if not exists (select id,papel,nome,email from public.perfis where id=auth.uid()) or not public.is_admin() then
    raise exception 'O login administrativo precisa ler o proprio perfil.';
  end if;
  if not exists (
    select id,status,expira_em,criado_em,tema_slug,tema_outro,encontros_total,valor,forma_pagamento,pago_em
      from public.convites where lead_id='00000000-0000-4000-8000-000000000263' and status='ativo'
     order by criado_em desc limit 1
  ) then
    raise exception 'A ficha administrativa precisa continuar lendo o convite.';
  end if;
  resumo := public.resumo_painel();
  if not exists (
    select 1 from jsonb_array_elements(coalesce(resumo #> '{falhas,itens}', '[]'::jsonb)) i
    where i ->> 'titulo' = 'teste-privilegios-ensina'
  ) then
    raise exception 'O resumo administrativo precisa ler falhas de e-mail.';
  end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000262',true);
  if public.is_admin()
    or not exists (select id,papel,nome,email from public.perfis where id=auth.uid() and papel='aluno')
    or exists (select id from public.convites)
    or exists (select id from public.emails_log)
  then
    raise exception 'RLS deve manter somente o perfil proprio acessivel ao aluno.';
  end if;
end $$;

rollback;
