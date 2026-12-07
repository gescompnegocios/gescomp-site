-- Matriz de permissões (auditoria de 01/12/2026). Banco descartável, após stubs e todas as migrações.
-- Prova pelo servidor, não pela tela: o que um visitante, um aluno ou um aluno inativo consegue
-- fazer chamando a API direto (DevTools), contra o controle positivo do admin.
begin;

-- Cada tentativa roda num subbloco e é sempre desfeita; devolve 'ok:<linhas>' ou 'erro:<sqlstate>'.
create schema teste_matriz;
grant usage on schema teste_matriz to anon, authenticated;
create function teste_matriz.tentar(comando text) returns text language plpgsql as $$
declare n bigint;
begin
  begin
    execute comando;
    get diagnostics n = row_count;
    raise exception using errcode = 'P0999', message = 'ok:' || n;
  exception when others then
    return case when sqlstate = 'P0999' then sqlerrm else 'erro:' || sqlstate end;
  end;
end $$;
grant execute on function teste_matriz.tentar(text) to anon, authenticated;
create table teste_matriz.casos (id serial, quem text, comando text, esperado text);
grant select on teste_matriz.casos to anon, authenticated;
create table teste_matriz.falhas (quem text, comando text, resultado text, esperado text);
grant insert on teste_matriz.falhas to anon, authenticated;

-- ===== Parte A · Catálogo: falha se alguém abrir uma porta nova no futuro =====
do $$
declare r record;
begin
  for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r','p') and not c.relrowsecurity loop
    raise exception 'Tabela sem RLS: %', r.relname;
  end loop;

  for r in select table_name, privilege_type from information_schema.role_table_grants
           where table_schema = 'public' and grantee in ('anon','PUBLIC')
             and (table_name, privilege_type) not in (('formatos','SELECT'),('temas','SELECT')) loop
    raise exception 'Visitante (anon) com permissão inesperada: % em %', r.privilege_type, r.table_name;
  end loop;

  for r in select table_name, privilege_type from information_schema.role_table_grants
           where table_schema = 'public' and grantee = 'authenticated'
             and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER') loop
    raise exception 'authenticated com % em %', r.privilege_type, r.table_name;
  end loop;

  -- Toda política que deixa um usuário logado ESCREVER tem de ser só de admin,
  -- com uma única exceção conhecida: o aluno ativo edita o próprio cadastro (campos protegidos por gatilho).
  for r in select tablename, policyname, cmd, qual, with_check from pg_policies
           where schemaname in ('public','storage') and cmd <> 'SELECT'
             and ('authenticated' = any(roles) or 'public' = any(roles) or 'anon' = any(roles)) loop
    if r.qual not like '%is_admin()%' and not (r.tablename = 'alunos' and r.policyname = 'proprio_edita') then
      raise exception 'Política de escrita que não é de admin: %.% (%)', r.tablename, r.policyname, r.cmd;
    end if;
  end loop;

  for r in select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
             and p.proname not in ('config_publica') loop
    raise exception 'Visitante (anon) executa a função %', r.proname;
  end loop;

  for r in select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute')
             and p.proname not in ('agendar_encontro','agendar_encontro_admin','remarcar_encontro_admin',
               'horarios_livres','resumo_painel','config_publica','is_admin','aluno_ativo','gerar_codigo_lead',
               'cancelar_encontro_aluno','excluir_lead','registrar_acao_admin','responder_pedido_titular',
               'concluir_exclusao_aluno','alunos_inativos','excluir_aluno_inativo','apagar_minha_data_nascimento',
               'exclusao_conta_situacao','marcar_reembolso_exclusao') loop
    raise exception 'Usuário logado executa função fora da lista permitida: %', r.proname;
  end loop;

  for r in select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname in ('public','private') and p.prosecdef
             and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') loop
    raise exception 'SECURITY DEFINER sem search_path fixo: %', r.proname;
  end loop;

  if exists (select 1 from storage.buckets where id = 'materiais' and public) then
    raise exception 'O bucket de materiais ficou público.';
  end if;
  if exists (select 1 from storage.buckets where id = 'materiais'
             and ('application/zip' = any(allowed_mime_types) or file_size_limit > 20971520
                  or allowed_mime_types is null)) then
    raise exception 'O bucket de materiais aceita ZIP, não tem lista de tipos ou passou de 20 MB.';
  end if;
end $$;

-- ===== Dados fictícios =====
-- ADM ..301 · aluno A ..302 (1 encontro, já usado) · aluno B ..303 · aluno inativo D ..304
insert into auth.users (id, email) values
 ('00000000-0000-4000-8000-000000000301','adm@example.test'),
 ('00000000-0000-4000-8000-000000000302','a@example.test'),
 ('00000000-0000-4000-8000-000000000303','b@example.test'),
 ('00000000-0000-4000-8000-000000000304','d@example.test');
insert into public.perfis (id, papel) values
 ('00000000-0000-4000-8000-000000000301','admin'),
 ('00000000-0000-4000-8000-000000000302','aluno'),
 ('00000000-0000-4000-8000-000000000303','aluno'),
 ('00000000-0000-4000-8000-000000000304','aluno');
insert into public.alunos (id, nome, email, whatsapp, ativo) values
 ('00000000-0000-4000-8000-000000000302','Aluno A','a@example.test','5511990000302',true),
 ('00000000-0000-4000-8000-000000000303','Aluno B','b@example.test','5511990000303',true),
 ('00000000-0000-4000-8000-000000000304','Aluno D','d@example.test','5511990000304',false);
insert into public.alunos_notas (aluno_id, texto) values ('00000000-0000-4000-8000-000000000303','nota privada');
insert into public.contratacoes (id, aluno_id, encontros_total) values
 ('00000000-0000-4000-8000-000000001302','00000000-0000-4000-8000-000000000302',1),
 ('00000000-0000-4000-8000-000000001303','00000000-0000-4000-8000-000000000303',2),
 ('00000000-0000-4000-8000-000000001304','00000000-0000-4000-8000-000000000304',1),
 ('00000000-0000-4000-8000-000000001305','00000000-0000-4000-8000-000000000303',1);
update public.configuracoes set antecedencia_horas = 0, janela_dias = 7;
insert into public.disponibilidade (dia_semana, hora_inicio, hora_fim)
select dia, '00:00', '23:59' from generate_series(0, 6) dia;
-- O único crédito de A já foi usado e realizado.
insert into public.encontros (id, contratacao_id, aluno_id, inicio, fim, status) values
 ('00000000-0000-4000-8000-000000002302','00000000-0000-4000-8000-000000001302','00000000-0000-4000-8000-000000000302',
  now() - interval '3 days', now() - interval '3 days' + interval '1 hour', 'realizado'),
 ('00000000-0000-4000-8000-000000002303','00000000-0000-4000-8000-000000001303','00000000-0000-4000-8000-000000000303',
  now() + interval '20 days', now() + interval '20 days 1 hour', 'agendado');
insert into public.materiais (id, contratacao_id, titulo, arquivo_path, nome_arquivo) values
 ('00000000-0000-4000-8000-000000003303','00000000-0000-4000-8000-000000001303','Material B',
  'materiais/00000000-0000-4000-8000-000000001303/b.pdf','b.pdf');
insert into storage.objects (bucket_id, name) values
 ('materiais','materiais/00000000-0000-4000-8000-000000001303/b.pdf');
insert into public.leads (id, nome, whatsapp) values ('00000000-0000-4000-8000-000000004301','Lead','5511990004301');
insert into public.convites (id, lead_id, token_hash, encontros_total, expira_em) values
 ('00000000-0000-4000-8000-000000005301','00000000-0000-4000-8000-000000004301','hash-ficticio',1, now() + interval '7 days');
insert into public.emails_log (tipo, para) values ('teste','b@example.test');
insert into public.consentimentos (titular_tipo, aluno_user_id, tipo, versao, texto_sha256, acao, origem) values
 ('aluno','00000000-0000-4000-8000-000000000303','privacidade','v1',repeat('a',64),'aceito','cadastro');
insert into public.registro_acoes_admin (ator, acao, detalhes) values
 ('00000000-0000-4000-8000-000000000301','exportar_csv_leads','{"linhas": 2}');

-- Fila de exclusão de conta (T-043): B pediu; tem encontro marcado, então a conclusão (T-067) é recusada sem mudar nada.
insert into public.exclusoes_conta_pendentes (aluno_id) values ('00000000-0000-4000-8000-000000000303');

insert into public.registros_creditos_encerrados (contratacao_id, tipo, creditos, valor, comprada_em, versao_texto) values
 ('00000000-0000-4000-8000-000000001305','renuncia',1,50,current_date,'renuncia-v1');

insert into public.pedidos_titular (id, nome, email, tipo) values
 ('00000000-0000-4000-8000-000000007301','Titular Ficticio','titular@example.test','exclusao');

-- ===== Parte B · Casos: o mesmo comando para admin (controle positivo) e para quem não pode =====
-- esperado: 'ok' = precisa funcionar; 'nada' = recusa (erro) ou nenhuma linha afetada/lida.
insert into teste_matriz.casos (quem, comando, esperado)
select q, c, case when q = 'admin' then a else 'nada' end
from (values
  -- Leitura de dados do aluno B (e de dados só da Gabriela)
  ($$select 1 from public.alunos where id = '00000000-0000-4000-8000-000000000303'$$, 'ok'),
  ($$select 1 from public.perfis where id = '00000000-0000-4000-8000-000000000303'$$, 'ok'),
  ($$select 1 from public.contratacoes where aluno_id = '00000000-0000-4000-8000-000000000303'$$, 'ok'),
  ($$select 1 from public.encontros where aluno_id = '00000000-0000-4000-8000-000000000303'$$, 'ok'),
  ($$select 1 from public.materiais where contratacao_id = '00000000-0000-4000-8000-000000001303'$$, 'ok'),
  ($$select 1 from storage.objects where name like '%00000000-0000-4000-8000-000000001303%'$$, 'ok'),
  ($$select 1 from public.alunos_notas$$, 'ok'),
  ($$select 1 from public.leads$$, 'ok'),
  ($$select 1 from public.convites$$, 'ok'),
  ($$select id from public.emails_log$$, 'ok'),
  ($$select public.resumo_painel()$$, 'ok'),
  -- Saldo de mentorias: mudar o total, criar contratação, apagar ou "cancelar" encontro usado
  ($$update public.contratacoes set encontros_total = 99 where id = '00000000-0000-4000-8000-000000001302'$$, 'ok'),
  ($$update public.contratacoes set encontros_total = 99 where id = '00000000-0000-4000-8000-000000001303'$$, 'ok'),
  ($$insert into public.contratacoes (aluno_id, encontros_total) values ('00000000-0000-4000-8000-000000000302', 5)$$, 'ok'),
  ($$delete from public.contratacoes where id = '00000000-0000-4000-8000-000000001302'$$, 'ok'),
  ($$update public.encontros set status = 'cancelado' where id = '00000000-0000-4000-8000-000000002303'$$, 'ok'),
  ($$update public.encontros set status = 'falta' where id = '00000000-0000-4000-8000-000000002302'$$, 'ok'),
  ($$delete from public.encontros where id = '00000000-0000-4000-8000-000000002302'$$, 'nada'),
  ($$insert into public.encontros (contratacao_id, aluno_id, inicio, fim) values ('00000000-0000-4000-8000-000000001302','00000000-0000-4000-8000-000000000302', now() + interval '30 days', now() + interval '30 days 1 hour')$$, 'nada'),
  ($$select public.agendar_encontro_admin('00000000-0000-4000-8000-000000001305', (date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') + interval '2 days 10 hours')$$, 'ok'),
  ($$select public.remarcar_encontro_admin('00000000-0000-4000-8000-000000002303', now() + interval '3 days')$$, 'ok'),
  -- Virar admin ou mexer no cadastro de outro
  -- Desde 29/11 nem o admin escreve em perfis, convites e log de e-mails pelo navegador (só o servidor).
  ($$update public.perfis set papel = 'admin' where id = '00000000-0000-4000-8000-000000000302'$$, 'nada'),
  ($$update public.alunos set nome = 'Trocado' where id = '00000000-0000-4000-8000-000000000303'$$, 'ok'),
  -- Dados só da Gabriela
  ($$update public.leads set status = 'perdido'$$, 'ok'),
  ($$insert into public.leads (nome, whatsapp) values ('X', '5511990009999')$$, 'ok'),
  ($$update public.convites set encontros_total = 9$$, 'nada'),
  ($$insert into public.materiais (contratacao_id, titulo, arquivo_path, nome_arquivo) values ('00000000-0000-4000-8000-000000001302','X','materiais/x/x.pdf','x.pdf')$$, 'ok'),
  ($$delete from public.materiais$$, 'ok'),
  ($$insert into storage.objects (bucket_id, name) values ('materiais', 'materiais/00000000-0000-4000-8000-000000001302/x.pdf')$$, 'ok'),
  ($$delete from storage.objects where bucket_id = 'materiais'$$, 'ok'),
  ($$update public.configuracoes set antecedencia_horas = 1$$, 'ok'),
  ($$insert into public.disponibilidade (dia_semana, hora_inicio, hora_fim) values (1, '05:00', '06:00')$$, 'ok'),
  ($$update public.formatos set ativo = not ativo$$, 'ok'),
  ($$insert into public.alunos_notas (aluno_id, texto) values ('00000000-0000-4000-8000-000000000302', 'x')$$, 'ok'),
  ($$delete from public.emails_log$$, 'nada'),
  -- Consentimentos (T-050): só o admin lê o de B; ninguém escreve pelo navegador, nem o admin
  ($$select 1 from public.consentimentos where aluno_user_id = '00000000-0000-4000-8000-000000000303'$$, 'ok'),
  ($$insert into public.consentimentos (titular_tipo, aluno_user_id, tipo, versao, texto_sha256, acao, origem) values ('aluno','00000000-0000-4000-8000-000000000302','privacidade','v1',repeat('a',64),'aceito','painel')$$, 'nada'),
  ($$update public.consentimentos set versao = 'v2'$$, 'nada'),
  ($$delete from public.consentimentos$$, 'nada'),
  -- Funções internas: ninguém pelo navegador, nem o admin
  -- Exclusão de interessado (T-054): só o admin (o gatilho de consentimentos permite o DELETE só na cascata)
  ($$select public.excluir_lead('00000000-0000-4000-8000-000000004301')$$, 'ok'),
  -- Registro de ações do admin (T-056): só o admin lê e registra; ninguém altera nem apaga, nem o admin
  ($$select 1 from public.registro_acoes_admin$$, 'ok'),
  ($$select public.registrar_acao_admin('exportar_csv_leads', null, '{"linhas": 1}'::jsonb)$$, 'ok'),
  ($$insert into public.registro_acoes_admin (ator, acao) values ('00000000-0000-4000-8000-000000000301', 'excluir_lead')$$, 'nada'),
  ($$update public.registro_acoes_admin set acao = 'excluir_lead'$$, 'nada'),
  ($$delete from public.registro_acoes_admin$$, 'nada'),
  -- Pedidos do titular (T-053): só o admin lê e muda o status (pela função); ninguém cria nem altera pela API, nem o admin
  ($$select 1 from public.pedidos_titular$$, 'ok'),
  ($$select public.responder_pedido_titular('00000000-0000-4000-8000-000000007301', 'em_andamento')$$, 'ok'),
  ($$select public.registrar_acao_admin('exportar_csv_alunos', null, '{"linhas": 1}'::jsonb)$$, 'ok'),
  ($$insert into public.pedidos_titular (nome, email, tipo) values ('Xx', 'x@example.test', 'outro')$$, 'nada'),
  ($$update public.pedidos_titular set status = 'respondido'$$, 'nada'),
  ($$delete from public.pedidos_titular$$, 'nada'),
  ($$select public.titular_pedido_criar('Xx', 'x@example.test', 'outro')$$, 'nada'),
  -- Fila de exclusão de conta (T-043) e conclusão pelo admin (T-067): só o admin lê a fila e conclui; ninguém escreve nela pela API
  ($$select 1 from public.exclusoes_conta_pendentes$$, 'ok'),
  ($$select public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000303', 'anonimizar')$$, 'ok'),
  ($$select public.concluir_exclusao_aluno('00000000-0000-4000-8000-000000000303', 'excluir')$$, 'ok'),
  -- Alunos inativos há mais de 90 dias (T-069): só o admin lista e exclui; o núcleo da lista não é chamável pela API
  ($$select count(*) from public.alunos_inativos()$$, 'ok'),
  ($$select public.excluir_aluno_inativo('00000000-0000-4000-8000-000000000303')$$, 'ok'),
  ($$select count(*) from public.alunos_inativos_interno(null)$$, 'nada'),
  ($$insert into public.exclusoes_conta_pendentes (aluno_id) values ('00000000-0000-4000-8000-000000000302')$$, 'nada'),
  ($$update public.exclusoes_conta_pendentes set concluida_em = now()$$, 'nada'),
  ($$delete from public.exclusoes_conta_pendentes$$, 'nada'),
  -- Exclusão com crédito (T-070): "reembolso feito" só o admin marca; o pedido do aluno e o cálculo do crédito são só do servidor;
  -- os registros de renúncia e reembolso só o admin lê e ninguém escreve pela API (só de acréscimo)
  ($$select public.marcar_reembolso_exclusao('00000000-0000-4000-8000-000000000303', current_date)$$, 'ok'),
  ($$select public.solicitar_exclusao_conta('00000000-0000-4000-8000-000000000303', 'b@example.test', 'renuncia', 'RENUNCIO AOS MEUS CRÉDITOS', 'renuncia-v1')$$, 'nada'),
  ($$select public.exclusao_creditos_interno('00000000-0000-4000-8000-000000000303')$$, 'nada'),
  ($$select 1 from public.registros_creditos_encerrados$$, 'ok'),
  ($$insert into public.registros_creditos_encerrados (contratacao_id, tipo, creditos, valor, comprada_em, versao_texto) values ('00000000-0000-4000-8000-000000001303', 'renuncia', 1, 1, current_date, 'renuncia-v1')$$, 'nada'),
  ($$update public.registros_creditos_encerrados set creditos = 9$$, 'nada'),
  ($$delete from public.registros_creditos_encerrados$$, 'nada'),
  ($$update public.exclusoes_conta_pendentes set modalidade = 'renuncia', creditos_renunciados = 1$$, 'nada'),
  -- Retenção (T-055): rotina só do servidor; o núcleo da exclusão não é chamável pela API
  -- Funções só do servidor (service_role): nenhum papel da API as executa, nem o admin (T-063)
  ($$select public.titular_pedido_registrar('Xx', 'x@example.test', 'outro')$$, 'nada'),
  ($$select public.exclusao_conta_tentar('00000000-0000-4000-8000-000000000303')$$, 'nada'),
  ($$select public.excluir_conta_aluno('00000000-0000-4000-8000-000000000303', 'b@example.test')$$, 'nada'),
  ($$select public.limpar_dados_vencidos()$$, 'nada'),
  ($$select public.excluir_lead_interno('00000000-0000-4000-8000-000000004301')$$, 'nada'),
  ($$select public.recalcular_contratacao('00000000-0000-4000-8000-000000001302')$$, 'nada'),
  ($$select public.agendar_encontro_aluno_interno('00000000-0000-4000-8000-000000001302', now() + interval '2 days')$$, 'nada'),
  ($$select public.concluir_cadastro('x', '00000000-0000-4000-8000-000000000302', '{}'::jsonb)$$, 'nada'),
  ($$select public.reservar_cadastro('x', 'a@example.test')$$, 'nada'),
  ($$select public.checkout_hml_cotar('00000000-0000-4000-8000-000000009999', 1::smallint, 100, '{}'::jsonb)$$, 'nada'),
  ($$select public.checkout_hml_confirmar('00000000-0000-4000-8000-000000009999', 'confirmado', 100, 'x')$$, 'nada'),
  ($$select 1 from public.cadastro_tentativas$$, 'nada'),
  ($$select 1 from public.checkout_hml_pedidos$$, 'nada'),
  ($$select 1 from public.limites_de_tentativa$$, 'nada'),
  ($$select public.tentativas_registrar('chave-de-teste-0000')$$, 'nada'),
  ($$select public.tentativas_contar('chave-de-teste-0000', now())$$, 'nada')
) as t(c, a), (values ('admin'), ('aluno'), ('inativo'), ('anon')) as w(q);

-- Executa cada caso com a identidade certa.
create function teste_matriz.rodar(quem_ text) returns void language plpgsql as $$
declare r record; res text;
begin
  for r in select * from teste_matriz.casos where quem = quem_ order by id loop
    res := teste_matriz.tentar(r.comando);
    if (r.esperado = 'ok' and (res not like 'ok:%' or res = 'ok:0'))
       or (r.esperado = 'nada' and res like 'ok:%' and res <> 'ok:0') then
      insert into teste_matriz.falhas values (quem_, r.comando, res, r.esperado);
    end if;
  end loop;
end $$;
grant execute on function teste_matriz.rodar(text) to anon, authenticated;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000301';
select teste_matriz.rodar('admin');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000302';
select teste_matriz.rodar('aluno');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000304';
select teste_matriz.rodar('inativo');
reset role;
set local role anon;
set local request.jwt.claim.sub = '';
select teste_matriz.rodar('anon');
reset role;

-- ===== Parte C · Saldo pelo caminho oficial (RPC do aluno) e campos protegidos =====
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000302';
do $$
declare
  dia timestamptz := (date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') + interval '2 days 10 hours';
  res text;
begin
  -- A já usou o único encontro: não agenda outro.
  res := teste_matriz.tentar(format('select public.agendar_encontro(%L, %L)', '00000000-0000-4000-8000-000000001302', dia));
  if res like 'ok:%' then insert into teste_matriz.falhas values ('aluno', 'agendar sem saldo', res, 'erro'); end if;
  -- A não agenda na contratação de B.
  res := teste_matriz.tentar(format('select public.agendar_encontro(%L, %L)', '00000000-0000-4000-8000-000000001303', dia));
  if res like 'ok:%' then insert into teste_matriz.falhas values ('aluno', 'agendar na contratação de outro', res, 'erro'); end if;
  -- O gatilho devolve os campos protegidos: A não se reativa, não troca e-mail nem vínculo.
  update public.alunos set ativo = false, email = 'outro@example.test', nome = 'Aluno A2'
   where id = '00000000-0000-4000-8000-000000000302';
end $$;
reset role;
do $$ begin
  if (select ativo is not true or email <> 'a@example.test' from public.alunos where id = '00000000-0000-4000-8000-000000000302') then
    insert into teste_matriz.falhas values ('aluno', 'trocar ativo/e-mail do próprio cadastro', 'alterou', 'protegido');
  end if;
end $$;

-- ===== Parte D · Funções do próprio aluno (T-063): cada uma só enxerga e muda a conta de quem chama =====
-- B tem pedido de exclusão aberto (fila acima); A tem a data de nascimento preenchida, B também.
update public.alunos set data_nascimento = '1990-05-05' where id in
 ('00000000-0000-4000-8000-000000000302','00000000-0000-4000-8000-000000000303');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000302';
do $$
declare s jsonb;
begin
  -- A apaga só a própria data de nascimento.
  if public.apagar_minha_data_nascimento() is not true then
    insert into teste_matriz.falhas values ('aluno', 'apagar_minha_data_nascimento', 'não apagou a própria', 'apagou');
  end if;
  -- A situação de A não carrega o pedido de B nem créditos de outro.
  s := public.exclusao_conta_situacao();
  if s is null or s->'pedido' <> 'null'::jsonb or (s->>'livres')::int <> 0 then
    insert into teste_matriz.falhas values ('aluno', 'exclusao_conta_situacao de A', coalesce(s::text, 'null'), 'sem pedido e sem crédito');
  end if;
end $$;
-- Admin não tem ficha de aluno: as duas funções não devolvem nada nem alteram ninguém.
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000301';
do $$ begin
  if public.exclusao_conta_situacao() is not null then
    insert into teste_matriz.falhas values ('admin', 'exclusao_conta_situacao', 'devolveu dados', 'null');
  end if;
  if public.apagar_minha_data_nascimento() is not false then
    insert into teste_matriz.falhas values ('admin', 'apagar_minha_data_nascimento', 'alterou alguém', 'false');
  end if;
end $$;
-- Aluno inativo: sem situação (acesso desativado).
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000304';
do $$ begin
  if public.exclusao_conta_situacao() is not null then
    insert into teste_matriz.falhas values ('inativo', 'exclusao_conta_situacao', 'devolveu dados', 'null');
  end if;
end $$;
reset role;
-- Visitante: nenhuma das duas.
set local role anon;
set local request.jwt.claim.sub = '';
do $$
declare res text;
begin
  res := teste_matriz.tentar('select public.apagar_minha_data_nascimento()');
  if res like 'ok:%' then insert into teste_matriz.falhas values ('anon', 'apagar_minha_data_nascimento', res, 'erro'); end if;
  res := teste_matriz.tentar('select public.exclusao_conta_situacao()');
  if res like 'ok:%' then insert into teste_matriz.falhas values ('anon', 'exclusao_conta_situacao', res, 'erro'); end if;
end $$;
reset role;
do $$ begin
  if (select data_nascimento from public.alunos where id = '00000000-0000-4000-8000-000000000302') is not null then
    insert into teste_matriz.falhas values ('aluno', 'apagar a própria data', 'A continua com a data', 'apagada');
  end if;
  if (select data_nascimento from public.alunos where id = '00000000-0000-4000-8000-000000000303') is null then
    insert into teste_matriz.falhas values ('aluno', 'apagar a data de outro', 'B perdeu a data', 'intacta');
  end if;
end $$;

-- Controle positivo do saldo: B tem 2 encontros e 1 agendado; com o 1º realizado, agenda o 2º e para aí.
update public.encontros set status = 'realizado' where id = '00000000-0000-4000-8000-000000002303';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000303';
-- T-070: B tem pedido de exclusão aberto (fila acima) e, por isso, não agenda (o crédito iria para reembolso ou renúncia).
do $$
declare res text;
begin
  res := teste_matriz.tentar(format('select public.agendar_encontro(%L, now() + interval ''2 days'')', '00000000-0000-4000-8000-000000001303'));
  if res <> 'erro:P0001' then insert into teste_matriz.falhas values ('aluno', 'agendar com pedido de exclusão aberto', res, 'erro'); end if;
end $$;
reset role;
-- Sem o pedido, o controle positivo volta a valer.
delete from public.exclusoes_conta_pendentes where aluno_id = '00000000-0000-4000-8000-000000000303';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000303';
do $$
declare livres timestamptz[];
begin
  select array_agg(inicio order by inicio) into livres from public.horarios_livres();
  if coalesce(array_length(livres, 1), 0) < 2 then raise exception 'Sem horários livres para o controle positivo.'; end if;
  perform public.agendar_encontro('00000000-0000-4000-8000-000000001303', livres[1]);
  begin
    perform public.agendar_encontro('00000000-0000-4000-8000-000000001303', livres[array_length(livres, 1)]);
    insert into teste_matriz.falhas values ('aluno', 'agendou além do saldo', 'ok', 'erro');
  exception when others then null;
  end;
end $$;
reset role;

do $$
declare lista text;
begin
  select string_agg(format(E'\n  [%s] esperado=%s resultado=%s :: %s', quem, esperado, resultado, left(comando, 140)), '')
    into lista from teste_matriz.falhas;
  if lista is not null then raise exception 'Matriz de permissões com falha(s):%', lista; end if;
  if (select count(*) from teste_matriz.casos) < 150 then raise exception 'Casos não carregados.'; end if;
end $$;
rollback;
