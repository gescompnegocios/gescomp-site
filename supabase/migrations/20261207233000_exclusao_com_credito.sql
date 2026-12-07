-- T-070 (decisão 3 de 07/12/2026; regras da mentoria 3.1): excluir a conta de aluno que tem crédito livre.
--
-- Conta com crédito livre não é excluída na hora. Três situações, todas calculadas AQUI (o navegador não decide nada):
--   (a) sem crédito livre: fluxo de sempre (excluir_conta_aluno);
--   (b) 'arrependimento': compra com até 7 dias (dia da compra não conta, o 7º conta; data de America/Sao_Paulo da
--       criação da contratação) e crédito não usado dela. O pedido grava os créditos e o valor proporcional a devolver
--       (valor x créditos livres / créditos da compra). A GESCOMP devolve FORA do sistema (InfinitePay) e a
--       administradora marca "reembolso feito" (marcar_reembolso_exclusao); só então a exclusão é concluída.
--       Crédito de compra mais antiga exige também a renúncia (mesma confirmação de (c));
--   (c) 'renuncia': o aluno renuncia, sem reembolso, ao digitar a frase exata. Guardamos quantos créditos, quando e a
--       versão do texto mostrado.
-- Com pedido aberto o aluno não marca encontro novo (senão usaria um crédito já devolvido ou renunciado).
--
-- Registros financeiros (renúncia, pedido de reembolso, reembolso feito): tabela só de acréscimo, SEM chave estrangeira
-- e SEM aluno, nome, e-mail ou telefone: só o id da contratação (opaco), números e datas. Sobrevivem à exclusão.
alter table public.exclusoes_conta_pendentes
  add column modalidade text not null default 'sem_credito'
    check (modalidade in ('sem_credito', 'arrependimento', 'renuncia')),
  add column creditos_reembolso smallint not null default 0 check (creditos_reembolso >= 0),
  add column valor_reembolso numeric(10,2) not null default 0 check (valor_reembolso >= 0),
  add column creditos_renunciados smallint not null default 0 check (creditos_renunciados >= 0),
  add column reembolso_feito_em date,
  add constraint exclusoes_conta_modalidade_coerente check (
       (modalidade = 'sem_credito' and creditos_reembolso = 0 and creditos_renunciados = 0)
    or (modalidade = 'arrependimento' and creditos_reembolso > 0)
    or (modalidade = 'renuncia' and creditos_renunciados > 0 and creditos_reembolso = 0)),
  add constraint exclusoes_conta_reembolso_so_no_arrependimento check (
    reembolso_feito_em is null or modalidade = 'arrependimento');

create table public.registros_creditos_encerrados (
  id              uuid primary key default gen_random_uuid(),
  contratacao_id  uuid not null,   -- sem FK de propósito: o registro sobrevive à exclusão da contratação
  tipo            text not null check (tipo in ('renuncia', 'reembolso_pedido', 'reembolso_feito')),
  creditos        smallint not null check (creditos > 0),
  valor           numeric(10,2) not null check (valor >= 0),  -- valor proporcional dos créditos (reembolsado ou perdido)
  forma_pagamento text,
  comprada_em     date not null,
  versao_texto    text,            -- só na renúncia: versão do texto mostrado ao aluno
  data_reembolso  date,            -- só em 'reembolso_feito'
  criado_em       timestamptz not null default now(),
  check ((tipo = 'renuncia') = (versao_texto is not null)),
  check ((tipo = 'reembolso_feito') = (data_reembolso is not null))
);
create index registros_creditos_contratacao_idx on public.registros_creditos_encerrados (contratacao_id);
alter table public.registros_creditos_encerrados enable row level security;
revoke all on public.registros_creditos_encerrados from public, anon, authenticated, service_role;
grant select on public.registros_creditos_encerrados to authenticated;
create policy admin_le on public.registros_creditos_encerrados
  for select to authenticated using (public.is_admin());

create function public.registros_creditos_imutavel()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'registros_creditos_encerrados é só de acréscimo: % não permitido', tg_op using errcode = '55000';
end $$;
revoke all on function public.registros_creditos_imutavel() from public, anon, authenticated;
create trigger registros_creditos_sem_alterar before update or delete on public.registros_creditos_encerrados
  for each row execute function public.registros_creditos_imutavel();
create trigger registros_creditos_sem_truncar before truncate on public.registros_creditos_encerrados
  for each statement execute function public.registros_creditos_imutavel();

-- O registro de ações aceita a nova ação (lista de 20261207212000 + 'marcar_reembolso_exclusao').
alter table public.registro_acoes_admin drop constraint registro_acoes_admin_acao_check;
alter table public.registro_acoes_admin add constraint registro_acoes_admin_acao_check
  check (acao in ('exportar_csv_leads', 'excluir_lead', 'exportar_csv_alunos', 'responder_pedido_titular',
                  'concluir_exclusao_aluno', 'excluir_aluno_inativo', 'marcar_reembolso_exclusao'));

-- Crédito livre por contratação (compras não canceladas nem concluídas com encontro ainda por fazer). Núcleo sem
-- checagem de papel: ninguém o executa pela API. 'valor' é o valor proporcional dos créditos livres; 'em_prazo' vale
-- só para compra paga (valor > 0) feita há no máximo 7 dias, contados em dias de America/Sao_Paulo.
create function public.exclusao_creditos_interno(p_aluno uuid)
returns table (contratacao_id uuid, livres integer, valor numeric, forma_pagamento text, comprada_em date, em_prazo boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, t.livres, round(c.valor * t.livres / c.encontros_total, 2), c.forma_pagamento,
         (c.criado_em at time zone 'America/Sao_Paulo')::date,
         c.valor > 0 and (now() at time zone 'America/Sao_Paulo')::date - (c.criado_em at time zone 'America/Sao_Paulo')::date <= 7
  from public.contratacoes c
  cross join lateral (select (c.encontros_total - count(*) filter (where n.status in ('realizado', 'falta')))::integer as livres
                        from public.encontros n where n.contratacao_id = c.id) t
  where c.aluno_id = p_aluno and c.status not in ('cancelada', 'concluida') and t.livres > 0
$$;
revoke all on function public.exclusao_creditos_interno(uuid) from public, anon, authenticated, service_role;

-- O que a tela "Excluir conta" mostra: saldo, o que dá para devolver e o pedido aberto. Só a própria conta, ativa.
create function public.exclusao_conta_situacao()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); q public.exclusoes_conta_pendentes%rowtype;
  v_livres bigint; v_reemb bigint; v_valor numeric; v_aberto boolean;
begin
  if v_uid is null or not public.aluno_ativo() then return null; end if;
  select * into q from public.exclusoes_conta_pendentes where aluno_id = v_uid and concluida_em is null;
  v_aberto := found;
  select coalesce(sum(r.livres), 0), coalesce(sum(r.livres) filter (where r.em_prazo), 0),
         coalesce(sum(r.valor) filter (where r.em_prazo), 0)
    into v_livres, v_reemb, v_valor from public.exclusao_creditos_interno(v_uid) r;
  return jsonb_build_object(
    'livres', v_livres,
    'encontro_agendado', exists (select 1 from public.encontros n join public.contratacoes c on c.id = n.contratacao_id
                                  where n.aluno_id = v_uid and n.status = 'agendado' and c.status <> 'cancelada'),
    'reembolso_creditos', v_reemb,
    'reembolso_valor', v_valor,
    'pedido', case when not v_aberto then null else jsonb_build_object(
      'modalidade', q.modalidade, 'creditos_reembolso', q.creditos_reembolso,
      'valor_reembolso', q.valor_reembolso, 'creditos_renunciados', q.creditos_renunciados) end);
end $$;
revoke all on function public.exclusao_conta_situacao() from public, anon, authenticated;
grant execute on function public.exclusao_conta_situacao() to authenticated;

-- Pedido de exclusão feito pelo próprio aluno (chamado só pela Edge aluno-excluir-conta, depois da senha).
-- Devolve: 'em_analise' (pedido registrado ou já aberto) | 'excluida' | 'recusada' | 'encontro_agendado' | 'creditos'
-- (tem crédito e a modalidade não foi escolhida) | 'prazo' (arrependimento fora dos 7 dias) | 'renuncia_necessaria'
-- (arrependimento com crédito de compra mais antiga, sem a confirmação) | 'confirmacao' (frase ou versão erradas).
-- Sem crédito livre repassa para excluir_conta_aluno (inalterada). Recusa não grava nada.
create function public.solicitar_exclusao_conta(p_aluno uuid, p_email text, p_modalidade text default null,
                                                p_confirmacao text default null, p_versao text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  e text; a public.alunos%rowtype; v_confirmado boolean; v_arrep boolean;
  v_livres bigint; v_reemb_cred bigint; v_reemb_valor numeric; v_outros bigint;
begin
  -- Mesma ordem de travas de excluir_conta_aluno e concluir_exclusao_aluno: login, perfil, ficha, contratações.
  select u.email into e from auth.users u where u.id = p_aluno for update;
  if not found or e is distinct from p_email then return 'recusada'; end if;
  perform 1 from public.perfis p where p.id = p_aluno and p.papel = 'aluno' for update;
  if not found then return 'recusada'; end if;
  select * into a from public.alunos where id = p_aluno and ativo for update;
  if not found or lower(btrim(a.email)) <> lower(btrim(e)) then return 'recusada'; end if;
  perform 1 from public.contratacoes where aluno_id = p_aluno order by id for update;

  -- Pedido já aberto: repetir não muda nada, nem a modalidade escolhida antes.
  if exists (select 1 from public.exclusoes_conta_pendentes q where q.aluno_id = p_aluno and q.concluida_em is null) then
    return 'em_analise';
  end if;
  if exists (select 1 from public.encontros n join public.contratacoes c on c.id = n.contratacao_id
              where n.aluno_id = p_aluno and n.status = 'agendado' and c.status <> 'cancelada') then
    return 'encontro_agendado';
  end if;

  select coalesce(sum(r.livres), 0), coalesce(sum(r.livres) filter (where r.em_prazo), 0),
         coalesce(sum(r.valor) filter (where r.em_prazo), 0)
    into v_livres, v_reemb_cred, v_reemb_valor from public.exclusao_creditos_interno(p_aluno) r;
  if v_livres = 0 then return public.excluir_conta_aluno(p_aluno, p_email); end if;

  if p_modalidade is null or p_modalidade not in ('arrependimento', 'renuncia') then return 'creditos'; end if;
  v_arrep := p_modalidade = 'arrependimento';
  v_outros := v_livres - case when v_arrep then v_reemb_cred else 0 end;   -- créditos a renunciar
  v_confirmado := coalesce(btrim(p_confirmacao) = 'RENUNCIO AOS MEUS CRÉDITOS' and p_versao = 'renuncia-v1', false);
  if v_arrep and v_reemb_cred = 0 then return 'prazo'; end if;
  if v_outros > 0 and not v_confirmado then
    return case when v_arrep then 'renuncia_necessaria' else 'confirmacao' end;
  end if;

  insert into public.registros_creditos_encerrados (contratacao_id, tipo, creditos, valor, forma_pagamento, comprada_em, versao_texto)
  select r.contratacao_id, case when v_arrep and r.em_prazo then 'reembolso_pedido' else 'renuncia' end,
         r.livres, r.valor, r.forma_pagamento, r.comprada_em,
         case when v_arrep and r.em_prazo then null else p_versao end
    from public.exclusao_creditos_interno(p_aluno) r;
  insert into public.exclusoes_conta_pendentes (aluno_id, modalidade, creditos_reembolso, valor_reembolso, creditos_renunciados)
  values (p_aluno, p_modalidade, case when v_arrep then v_reemb_cred else 0 end,
          case when v_arrep then v_reemb_valor else 0 end, v_outros);
  return 'em_analise';
end $$;
revoke all on function public.solicitar_exclusao_conta(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.solicitar_exclusao_conta(uuid, text, text, text, text) to service_role;

-- A administradora marca que devolveu o valor (fora do sistema, na InfinitePay). Só admin. Devolve 'ok' ou o motivo:
-- nao_encontrado | ja_concluido | sem_reembolso | ja_marcado | data_invalida (futura ou antes do pedido).
-- Registra 'marcar_reembolso_exclusao' (alvo = id do aluno; só números) e os 'reembolso_feito' congelados no pedido.
create function public.marcar_reembolso_exclusao(p_pedido uuid, p_data date)
returns text language plpgsql security definer set search_path = '' as $$
declare q public.exclusoes_conta_pendentes%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Apenas o administrador marca reembolsos' using errcode = '42501';
  end if;
  select * into q from public.exclusoes_conta_pendentes where aluno_id = p_pedido for update;
  if not found then return 'nao_encontrado'; end if;
  if q.concluida_em is not null then return 'ja_concluido'; end if;
  if q.modalidade <> 'arrependimento' then return 'sem_reembolso'; end if;
  if q.reembolso_feito_em is not null then return 'ja_marcado'; end if;
  if p_data is null or p_data > (now() at time zone 'America/Sao_Paulo')::date
     or p_data < (q.solicitada_em at time zone 'America/Sao_Paulo')::date then
    return 'data_invalida';
  end if;
  update public.exclusoes_conta_pendentes set reembolso_feito_em = p_data where aluno_id = p_pedido;
  insert into public.registros_creditos_encerrados (contratacao_id, tipo, creditos, valor, forma_pagamento, comprada_em, data_reembolso)
  select r.contratacao_id, 'reembolso_feito', r.creditos, r.valor, r.forma_pagamento, r.comprada_em, p_data
    from public.registros_creditos_encerrados r
   where r.tipo = 'reembolso_pedido'
     and r.contratacao_id in (select c.id from public.contratacoes c where c.aluno_id = p_pedido);
  perform public.registrar_acao_admin('marcar_reembolso_exclusao', p_pedido::text,
    jsonb_build_object('creditos', q.creditos_reembolso, 'valor', q.valor_reembolso));
  return 'ok';
end $$;
revoke all on function public.marcar_reembolso_exclusao(uuid, date) from public, anon, authenticated;
grant execute on function public.marcar_reembolso_exclusao(uuid, date) to authenticated;

-- Com pedido de exclusão aberto o aluno não marca encontro novo (a verificação fica antes das demais regras).
create or replace function public.agendar_encontro(p_contratacao uuid, p_inicio timestamptz)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
begin
  if exists (select 1 from public.exclusoes_conta_pendentes q where q.aluno_id = (select auth.uid()) and q.concluida_em is null) then
    raise exception 'Você pediu a exclusão da conta. Enquanto o pedido está em análise, não é possível marcar novos encontros.'
      using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(741527031);
  return public.agendar_encontro_aluno_interno(p_contratacao, p_inicio);
end $$;

-- Conclusão pelo administrador (versão de 20261207210000, sem CPF) com crédito: no arrependimento exige o "reembolso
-- feito"; o crédito livre só é aceito até o que o aluno reembolsou ou renunciou no pedido (crédito novo depois do pedido
-- recusa); ao concluir os créditos são zerados (contratação 'cancelada'). Novo motivo de recusa: reembolso_pendente.
create or replace function public.concluir_exclusao_aluno(p_pedido uuid, p_modo text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_concluida timestamptz; v_email text; v_emails text[]; v_convites uuid[]; v_novo_email text;
  a public.alunos%rowtype; l public.leads%rowtype; v_historico boolean := false;
  v_modalidade text; v_reembolso date; v_autorizados integer; v_livres bigint; v_creditos bigint;
begin
  if not public.is_admin() then
    raise exception 'Apenas o administrador conclui exclusões de alunos' using errcode = '42501';
  end if;
  if p_modo is null or p_modo not in ('excluir', 'anonimizar') then
    raise exception 'Modo inválido: use excluir ou anonimizar' using errcode = '22023';
  end if;

  select q.concluida_em, q.modalidade, q.reembolso_feito_em, q.creditos_reembolso + q.creditos_renunciados
    into v_concluida, v_modalidade, v_reembolso, v_autorizados
    from public.exclusoes_conta_pendentes q where q.aluno_id = p_pedido for update;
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

  -- Nada pode ficar pela metade: encontro marcado ou crédito livre fora do pedido exigem tratar o atendimento antes.
  if exists (select 1 from public.encontros n where n.aluno_id = p_pedido and n.status = 'agendado') then
    return 'encontro_agendado';
  end if;
  if v_modalidade = 'arrependimento' and v_reembolso is null then
    return 'reembolso_pendente';
  end if;
  select coalesce(sum(r.livres), 0) into v_livres from public.exclusao_creditos_interno(p_pedido) r;
  if v_livres > v_autorizados then
    return 'creditos';
  end if;
  v_creditos := v_livres;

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
  -- Créditos zerados: a compra deixa de contar como saldo (o registro do reembolso ou da renúncia já está guardado).
  update public.contratacoes set status = 'cancelada'
   where id in (select r.contratacao_id from public.exclusao_creditos_interno(p_pedido) r);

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
    jsonb_build_object('anonimizado', p_modo = 'anonimizar')
    || case when v_modalidade = 'sem_credito' then '{}'::jsonb
            else jsonb_build_object('creditos_zerados', v_creditos, 'reembolso', v_modalidade = 'arrependimento') end);
  return case when p_modo = 'excluir' then 'excluido' else 'anonimizado' end;
end $$;
