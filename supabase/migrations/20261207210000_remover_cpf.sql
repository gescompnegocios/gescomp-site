-- T-069 (LGPD, decisão 1 de 07/12/2026): o CPF deixa de ser coletado, mostrado e exportado. Apaga os valores
-- já gravados e remove a coluna alunos.cpf. As duas funções que a citavam são recriadas sem ela
-- (mesma lógica e mesmos privilégios das versões anteriores: 20261207160000 e 20261207200000).
update public.alunos set cpf = null where cpf is not null;
alter table public.alunos drop column cpf;

create or replace function public.concluir_cadastro(p_hash text, p_usuario uuid, p_dados jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_convite public.convites%rowtype;
  v_prazo integer;
  v_contratacao uuid;
  v_email text := lower(trim(p_dados->>'email'));
begin
  if coalesce(p_dados->>'nome','') = '' or coalesce(p_dados->>'whatsapp','') = ''
     or coalesce(v_email,'') = '' or p_dados->'aceite_regras' is distinct from 'true'::jsonb
     or p_dados->'aceite_privacidade' is distinct from 'true'::jsonb then
    raise exception 'Dados de cadastro incompletos';
  end if;
  if jsonb_typeof(p_dados->'consentimentos') is distinct from 'array'
     or not (select coalesce(array_agg(c->>'tipo') @> array['privacidade','regras','maior_de_idade'], false)
             from jsonb_array_elements(p_dados->'consentimentos') c) then
    raise exception 'Consentimentos do cadastro ausentes';
  end if;
  if nullif(p_dados->>'data_nascimento','') is not null
     and (p_dados->>'data_nascimento')::date + interval '18 years' > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'Cadastro só para maiores de 18 anos';
  end if;
  select * into v_convite from public.convites where token_hash = p_hash for update;
  if not found or v_convite.status = 'cancelado' then return jsonb_build_object('estado','invalido'); end if;
  if v_convite.status = 'usado' then return jsonb_build_object('estado','usado'); end if;
  if v_convite.expira_em <= clock_timestamp() then return jsonb_build_object('estado','expirado'); end if;
  perform 1 from public.leads where id = v_convite.lead_id for update;
  if (select status from public.leads where id = v_convite.lead_id) = 'cadastrado' then
    return jsonb_build_object('estado','usado');
  end if;
  select prazo_agendamento_dias into strict v_prazo from public.configuracoes where id = 1;
  insert into public.perfis(id,papel,nome,email) values (p_usuario,'aluno',trim(p_dados->>'nome'),v_email);
  insert into public.alunos(id,lead_id,nome,email,whatsapp,data_nascimento,cidade,uf,situacao,instituicao,crc,expectativa,aceite_privacidade_em,aceite_regras_em)
  values (p_usuario,v_convite.lead_id,trim(p_dados->>'nome'),v_email,p_dados->>'whatsapp',
    nullif(p_dados->>'data_nascimento','')::date,nullif(p_dados->>'cidade',''),nullif(p_dados->>'uf',''),
    nullif(p_dados->>'situacao',''),nullif(p_dados->>'instituicao',''),nullif(p_dados->>'crc',''),nullif(p_dados->>'expectativa',''),now(),now());
  insert into public.consentimentos(titular_tipo,aluno_user_id,tipo,versao,texto_sha256,acao,origem)
  select 'aluno',p_usuario,c->>'tipo',c->>'versao',c->>'texto_sha256','aceito','cadastro'
  from jsonb_array_elements(p_dados->'consentimentos') c;
  insert into public.contratacoes(aluno_id,convite_id,tema_slug,tema_outro,encontros_total,valor,forma_pagamento,pago_em,observacao,prazo_agendamento)
  values (p_usuario,v_convite.id,v_convite.tema_slug,v_convite.tema_outro,v_convite.encontros_total,v_convite.valor,v_convite.forma_pagamento,v_convite.pago_em,v_convite.observacao,((now() at time zone 'America/Sao_Paulo')::date + v_prazo)) returning id into v_contratacao;
  update public.convites set status='usado',usado_em=now(),aluno_id=p_usuario where id=v_convite.id;
  update public.leads set status='cadastrado' where id=v_convite.lead_id;
  return jsonb_build_object('estado','concluido','contratacao_id',v_contratacao);
end $$;

create or replace function public.concluir_exclusao_aluno(p_pedido uuid, p_modo text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_concluida timestamptz; v_email text; v_emails text[]; v_convites uuid[]; v_novo_email text;
  a public.alunos%rowtype; l public.leads%rowtype; v_historico boolean := false;
begin
  if not public.is_admin() then
    raise exception 'Apenas o administrador conclui exclusões de alunos' using errcode = '42501';
  end if;
  if p_modo is null or p_modo not in ('excluir', 'anonimizar') then
    raise exception 'Modo inválido: use excluir ou anonimizar' using errcode = '22023';
  end if;

  select q.concluida_em into v_concluida from public.exclusoes_conta_pendentes q where q.aluno_id = p_pedido for update;
  if not found then return 'nao_encontrado'; end if;
  if v_concluida is not null then return 'ja_concluido'; end if;

  -- Mesma ordem de travas de excluir_conta_aluno: login, perfil, ficha, contratações.
  select u.email into v_email from auth.users u where u.id = p_pedido for update;
  if not found then return 'nao_encontrado'; end if;
  perform 1 from public.perfis p where p.id = p_pedido and p.papel = 'aluno' for update;
  if not found then return 'nao_e_aluno'; end if;
  select * into a from public.alunos where id = p_pedido for update;
  if not found then return 'nao_encontrado'; end if;
  perform 1 from public.contratacoes where aluno_id = p_pedido order by id for update;

  -- Nada pode ficar pela metade: encontro marcado ou crédito ainda livre exigem tratar o atendimento antes.
  if exists (select 1 from public.encontros n where n.aluno_id = p_pedido and n.status = 'agendado') then
    return 'encontro_agendado';
  end if;
  if exists (select 1 from public.contratacoes c where c.aluno_id = p_pedido and c.status not in ('cancelada', 'concluida')
       and c.encontros_total > (select count(*) from public.encontros n
            where n.contratacao_id = c.id and n.status in ('realizado', 'falta'))) then
    return 'creditos';
  end if;

  if a.lead_id is not null then select * into l from public.leads where id = a.lead_id for update; end if;
  -- Ficha de interessado dividida com outro aluno: não dá para limpar sem afetar o outro. Análise manual.
  if exists (select 1 from public.alunos s where s.lead_id = a.lead_id and s.id <> p_pedido) then
    return 'ficha_compartilhada';
  end if;

  select coalesce(array_agg(c.id), '{}') into v_convites from public.convites c
   where c.lead_id = a.lead_id or c.aluno_id = p_pedido;
  v_emails := array(select distinct x from unnest(array[lower(btrim(v_email)), lower(btrim(a.email)),
                    lower(btrim(l.email))]) x where nullif(x, '') is not null);

  -- Um e-mail agendado no Resend sairia depois da exclusão, para o endereço real.
  if exists (select 1 from public.emails_log m where m.status = 'agendado'
       and (lower(btrim(m.para)) = any(v_emails)
         or (m.ref_tabela = 'alunos' and m.ref_id = p_pedido)
         or (m.ref_tabela = 'leads' and m.ref_id = a.lead_id)
         or (m.ref_tabela = 'convites' and m.ref_id = any(v_convites)))) then
    return 'email_agendado';
  end if;

  if p_modo = 'excluir' then
    -- Mesmo critério da T-043: dado financeiro, encontros, arquivos ou ficha de outra pessoa não se apagam aqui.
    v_historico :=
         exists (select 1 from public.checkout_hml_pedidos h where h.lead_id = a.lead_id
                   or h.convite_id = any(v_convites)
                   or h.contratacao_id in (select id from public.contratacoes where aluno_id = p_pedido))
      or exists (select 1 from public.contratacoes c where c.aluno_id = p_pedido and c.valor > 0)
      or exists (select 1 from public.encontros n where n.aluno_id = p_pedido)
      or exists (select 1 from public.materiais m join public.contratacoes c on c.id = m.contratacao_id where c.aluno_id = p_pedido)
      or exists (select 1 from storage.objects o where o.owner_id = p_pedido::text or o.owner = p_pedido)
      or exists (select 1 from public.leads x where x.id is distinct from a.lead_id and lower(btrim(x.email)) = any(v_emails))
      or exists (select 1 from public.convites c where c.id = any(v_convites)
                   and (c.status = 'ativo' or c.valor > 0 or (c.aluno_id is not null and c.aluno_id <> p_pedido)));
    if v_historico then return 'tem_historico'; end if;
  end if;

  -- A partir daqui só mudanças (nenhuma recusa depois deste ponto).
  update public.emails_log m set
    para = case when lower(btrim(m.para)) = any(v_emails) then 'anonimizado' else m.para end,
    assunto = null,
    erro = case when m.erro is null then null else 'removido (exclusão a pedido do titular)' end
  where lower(btrim(m.para)) = any(v_emails)
     or (m.ref_tabela = 'alunos' and m.ref_id = p_pedido)
     or (m.ref_tabela = 'leads' and m.ref_id = a.lead_id)
     or (m.ref_tabela = 'convites' and m.ref_id = any(v_convites));

  if p_modo = 'excluir' then
    delete from public.alunos where id = p_pedido;       -- cascata: contratações, notas, fila
    delete from public.leads where id = a.lead_id;       -- cascata: convites, tentativas, consentimentos do interessado
    delete from auth.users where id = p_pedido;          -- cascata: perfil e consentimentos do aluno
  else
    v_novo_email := 'anonimizado-' || replace(p_pedido::text, '-', '') || '@anonimizado.invalid';
    update public.alunos set nome = 'Aluno anonimizado', email = v_novo_email, whatsapp = 'anonimizado',
      data_nascimento = null, cidade = null, uf = null, situacao = null, instituicao = null,
      crc = null, expectativa = null, ativo = false where id = p_pedido;
    update public.perfis set nome = 'Aluno anonimizado', email = v_novo_email where id = p_pedido;
    delete from public.alunos_notas where aluno_id = p_pedido;
    update public.contratacoes set observacao = null where aluno_id = p_pedido;
    update public.convites set observacao = null, status = case when status = 'ativo' then 'cancelado' else status end
     where id = any(v_convites);
    update public.cadastro_tentativas set email = 'anonimizado' where convite_id = any(v_convites);
    update public.leads set nome = 'Aluno anonimizado', whatsapp = 'anonimizado', email = null, cidade = null, uf = null,
      dificuldade = null, observacoes = null, ip_hash = null, utm = '{}'::jsonb where id = a.lead_id;
    -- Login: sem sessão, sem senha, sem identidade e bloqueado; o e-mail antigo fica livre. (Tabelas do Supabase Auth.)
    if to_regclass('auth.sessions') is not null then execute 'delete from auth.sessions where user_id = $1' using p_pedido; end if;
    if to_regclass('auth.identities') is not null then execute 'delete from auth.identities where user_id = $1' using p_pedido; end if;
    update auth.users set email = v_novo_email where id = p_pedido;
    if exists (select 1 from information_schema.columns
                where table_schema = 'auth' and table_name = 'users' and column_name = 'banned_until') then
      execute 'update auth.users set encrypted_password = null, banned_until = ''infinity'', phone = null,
               raw_user_meta_data = ''{}''::jsonb where id = $1' using p_pedido;
    end if;
    update public.exclusoes_conta_pendentes set concluida_em = now() where aluno_id = p_pedido;
  end if;

  -- Só números e booleanos no registro (T-056): o alvo é o id do aluno, sem nenhum dado dele.
  perform public.registrar_acao_admin('concluir_exclusao_aluno', p_pedido::text,
    jsonb_build_object('anonimizado', p_modo = 'anonimizar'));
  return case when p_modo = 'excluir' then 'excluido' else 'anonimizado' end;
end $$;
