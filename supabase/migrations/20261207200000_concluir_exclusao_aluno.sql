-- T-067 (LGPD C10/C12/C13): o administrador conclui, a partir da fila da T-043 (exclusoes_conta_pendentes),
-- a exclusão ou a anonimização de um aluno. Só admin; tudo na mesma transação; grava registrar_acao_admin.
--
-- p_pedido é o id do aluno (a chave da fila). Devolve 'excluido' | 'anonimizado' ou o motivo da recusa
-- (recusa não altera nada): nao_encontrado | ja_concluido | nao_e_aluno | encontro_agendado | creditos |
-- email_agendado | ficha_compartilhada | tem_historico (só no modo 'excluir').
--
-- Modo 'excluir': apaga ficha, contratações, interessado e a conta de login (como excluir_conta_aluno), mas só
-- quando não há histórico a guardar (pagamento, encontro, material, arquivo). Com histórico, recusa: use 'anonimizar'.
-- Modo 'anonimizar': a ficha, o perfil, o interessado e a conta de login perdem nome, e-mail, WhatsApp, CPF, nascimento,
-- cidade e demais dados pessoais; o acesso é desativado e as sessões saem. Contratações, valores e encontros ficam
-- (sem dado pessoal). A conta de login não pode ser apagada aqui: apagá-la levaria a ficha e o histórico junto.
--
-- Nos dois modos o registro de e-mails (emails_log) NÃO é apagado: o destinatário vira 'anonimizado' e o assunto sai,
-- como na T-054. O pedido da fila é marcado concluído (no modo 'excluir' a linha some junto com a ficha, por cascata).
alter table public.exclusoes_conta_pendentes add column concluida_em timestamptz;

-- O registro de ações aceita a nova ação (mesma lista da T-053 + esta).
alter table public.registro_acoes_admin drop constraint registro_acoes_admin_acao_check;
alter table public.registro_acoes_admin add constraint registro_acoes_admin_acao_check
  check (acao in ('exportar_csv_leads', 'excluir_lead', 'exportar_csv_alunos', 'responder_pedido_titular',
                  'concluir_exclusao_aluno'));

create function public.concluir_exclusao_aluno(p_pedido uuid, p_modo text)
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
      cpf = null, data_nascimento = null, cidade = null, uf = null, situacao = null, instituicao = null,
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
revoke all on function public.concluir_exclusao_aluno(uuid, text) from public, anon, authenticated;
grant execute on function public.concluir_exclusao_aluno(uuid, text) to authenticated;
