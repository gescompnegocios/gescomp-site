-- Cadastro: execute após os stubs, esquema inicial e migração 20261127110407_cadastro, em banco descartável.
-- Falha se o cadastro parcial persistir ou se um segundo consumo criar outra contratação.
begin;
insert into auth.users(id,email) values ('00000000-0000-0000-0000-000000000101','teste@example.test'), ('00000000-0000-0000-0000-000000000102','outro@example.test');
insert into public.leads(id,codigo,nome,whatsapp,status) values ('00000000-0000-0000-0000-000000000201','GE-TEST','Teste Pessoa','5579999999999','convite_enviado');
insert into public.convites(id,lead_id,token_hash,encontros_total,expira_em) values ('00000000-0000-0000-0000-000000000301','00000000-0000-0000-0000-000000000201',repeat('a',64),1,now()+interval '1 day');
insert into public.leads(id,codigo,nome,whatsapp,status) values ('00000000-0000-0000-0000-000000000202','GE-FAIL','Outra Pessoa','5579999999999','convite_enviado');
insert into public.convites(id,lead_id,token_hash,encontros_total,expira_em) values ('00000000-0000-0000-0000-000000000302','00000000-0000-0000-0000-000000000202',repeat('b',64),1,now()+interval '1 day'), ('00000000-0000-0000-0000-000000000303','00000000-0000-0000-0000-000000000202',repeat('c',64),1,now()-interval '1 day');
insert into public.convites(id,lead_id,token_hash,encontros_total,expira_em) values ('00000000-0000-0000-0000-000000000304','00000000-0000-0000-0000-000000000202',repeat('d',64),1,now()+interval '0.5 seconds');
set local role service_role;
do $$
declare r jsonb;
begin
  if has_function_privilege('anon','public.concluir_cadastro(text,uuid,jsonb)','execute') or has_function_privilege('authenticated','public.concluir_cadastro(text,uuid,jsonb)','execute') then
    raise exception 'função acessível a papel público';
  end if;
  r := public.concluir_cadastro(repeat('a',64),'00000000-0000-0000-0000-000000000101', '{"nome":"Teste Pessoa","email":"teste@example.test","whatsapp":"5579999999999","aceite_privacidade":true,"aceite_regras":true,"data_nascimento":"1990-05-20","consentimentos":[{"tipo":"privacidade","versao":"v1","texto_sha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"},{"tipo":"regras","versao":"v1","texto_sha256":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"},{"tipo":"maior_de_idade","versao":"v1","texto_sha256":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}]}'::jsonb);
  if r->>'estado' <> 'concluido' then raise exception 'cadastro não concluído: %',r; end if;
  if (select status from public.convites where id='00000000-0000-0000-0000-000000000301') <> 'usado' then raise exception 'convite não consumido'; end if;
  if (select status from public.leads where id='00000000-0000-0000-0000-000000000201') <> 'cadastrado' then raise exception 'lead não atualizado'; end if;
  if (select count(*) from public.contratacoes where convite_id='00000000-0000-0000-0000-000000000301') <> 1 then raise exception 'contratação ausente ou duplicada'; end if;
  -- T-050: o cadastro gravou privacidade, regras e maior_de_idade (versão e hash vindos da Edge), origem cadastro.
  if (select count(*) from public.consentimentos where aluno_user_id='00000000-0000-0000-0000-000000000101' and acao='aceito' and origem='cadastro' and versao='v1' and tipo in ('privacidade','regras','maior_de_idade')) <> 3 then raise exception 'consentimentos do cadastro ausentes'; end if;
  -- Sem consentimentos (ou com hash inválido) o cadastro inteiro é recusado e nada persiste.
  begin
    perform public.concluir_cadastro(repeat('b',64),'00000000-0000-0000-0000-000000000102', '{"nome":"Teste Pessoa","email":"teste@example.test","whatsapp":"5579999999999","aceite_privacidade":true,"aceite_regras":true}'::jsonb);
    raise exception 'cadastro sem consentimentos foi aceito';
  exception when raise_exception then
    if sqlerrm <> 'Consentimentos do cadastro ausentes' then raise; end if;
  end;
  begin
    perform public.concluir_cadastro(repeat('b',64),'00000000-0000-0000-0000-000000000102', '{"nome":"Teste Pessoa","email":"teste@example.test","whatsapp":"5579999999999","aceite_privacidade":true,"aceite_regras":true,"consentimentos":[{"tipo":"privacidade","versao":"v1","texto_sha256":"nao-e-hash"},{"tipo":"regras","versao":"v1","texto_sha256":"nao-e-hash"},{"tipo":"maior_de_idade","versao":"v1","texto_sha256":"nao-e-hash"}]}'::jsonb);
    raise exception 'consentimento inválido foi aceito';
  exception when check_violation then null;
  end;
  if exists (select 1 from public.perfis where id='00000000-0000-0000-0000-000000000102') or (select status from public.convites where id='00000000-0000-0000-0000-000000000302') <> 'ativo' then raise exception 'falha de consentimento deixou cadastro parcial'; end if;
  -- T-052: sem a declaração de maioridade, ou com data de nascimento de menor de 18, o cadastro inteiro é recusado.
  begin
    perform public.concluir_cadastro(repeat('b',64),'00000000-0000-0000-0000-000000000102', ('{"nome":"Teste Pessoa","email":"teste@example.test","whatsapp":"5579999999999","aceite_privacidade":true,"aceite_regras":true,"consentimentos":[{"tipo":"privacidade","versao":"v1","texto_sha256":"'||repeat('a',64)||'"},{"tipo":"regras","versao":"v1","texto_sha256":"'||repeat('b',64)||'"}]}')::jsonb);
    raise exception 'cadastro sem maior_de_idade foi aceito';
  exception when raise_exception then
    if sqlerrm <> 'Consentimentos do cadastro ausentes' then raise; end if;
  end;
  begin
    perform public.concluir_cadastro(repeat('b',64),'00000000-0000-0000-0000-000000000102', ('{"nome":"Teste Pessoa","email":"teste@example.test","whatsapp":"5579999999999","aceite_privacidade":true,"aceite_regras":true,"consentimentos":[{"tipo":"privacidade","versao":"v1","texto_sha256":"'||repeat('a',64)||'"},{"tipo":"regras","versao":"v1","texto_sha256":"'||repeat('b',64)||'"},{"tipo":"maior_de_idade","versao":"v1","texto_sha256":"'||repeat('c',64)||'"}]}')::jsonb
      || jsonb_build_object('data_nascimento', (((now() at time zone 'America/Sao_Paulo')::date - interval '17 years')::date)::text));
    raise exception 'cadastro de menor de 18 anos foi aceito';
  exception when raise_exception then
    if sqlerrm <> 'Cadastro só para maiores de 18 anos' then raise; end if;
  end;
  if exists (select 1 from public.perfis where id='00000000-0000-0000-0000-000000000102') or (select status from public.convites where id='00000000-0000-0000-0000-000000000302') <> 'ativo' then raise exception 'recusa por maioridade deixou cadastro parcial'; end if;
  r := public.concluir_cadastro(repeat('a',64),'00000000-0000-0000-0000-000000000101', '{"nome":"Teste Pessoa","email":"teste@example.test","whatsapp":"5579999999999","aceite_privacidade":true,"aceite_regras":true,"consentimentos":[{"tipo":"privacidade","versao":"v1","texto_sha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"},{"tipo":"regras","versao":"v1","texto_sha256":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"},{"tipo":"maior_de_idade","versao":"v1","texto_sha256":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}]}'::jsonb);
  if r->>'estado' <> 'usado' then raise exception 'reuso não recusado: %',r; end if;
  if (select count(*) from public.contratacoes where convite_id='00000000-0000-0000-0000-000000000301') <> 1 then raise exception 'contratação duplicada'; end if;
  r := public.concluir_cadastro(repeat('c',64),'00000000-0000-0000-0000-000000000101', '{"nome":"Teste Pessoa","email":"teste@example.test","whatsapp":"5579999999999","aceite_privacidade":true,"aceite_regras":true,"consentimentos":[{"tipo":"privacidade","versao":"v1","texto_sha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"},{"tipo":"regras","versao":"v1","texto_sha256":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"},{"tipo":"maior_de_idade","versao":"v1","texto_sha256":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}]}'::jsonb);
  if r->>'estado' <> 'expirado' then raise exception 'convite expirado aceito'; end if;
  begin
    perform public.concluir_cadastro(repeat('b',64),'00000000-0000-0000-0000-000000000102', '{"nome":"Teste Pessoa","email":"teste@example.test","whatsapp":"5579999999999","aceite_privacidade":true,"aceite_regras":true,"consentimentos":[{"tipo":"privacidade","versao":"v1","texto_sha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"},{"tipo":"regras","versao":"v1","texto_sha256":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"},{"tipo":"maior_de_idade","versao":"v1","texto_sha256":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}],"data_nascimento":"data-invalida"}'::jsonb);
    raise exception 'erro esperado não ocorreu';
  exception when invalid_datetime_format then null;
  end;
  if exists (select 1 from public.perfis where id='00000000-0000-0000-0000-000000000102') then raise exception 'perfil parcial persistiu'; end if;
  if (select status from public.convites where id='00000000-0000-0000-0000-000000000302') <> 'ativo' or (select status from public.leads where id='00000000-0000-0000-0000-000000000202') <> 'convite_enviado' then raise exception 'falha deixou estado parcial'; end if;
  perform pg_sleep(0.7);
  r := public.concluir_cadastro(repeat('d',64),'00000000-0000-0000-0000-000000000102', '{"nome":"Teste Pessoa","email":"teste@example.test","whatsapp":"5579999999999","aceite_privacidade":true,"aceite_regras":true,"consentimentos":[{"tipo":"privacidade","versao":"v1","texto_sha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"},{"tipo":"regras","versao":"v1","texto_sha256":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"},{"tipo":"maior_de_idade","versao":"v1","texto_sha256":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc"}]}'::jsonb);
  if r->>'estado' <> 'expirado' then raise exception 'convite aceito após expiração dentro da transação: %',r; end if;
end $$;
rollback;
