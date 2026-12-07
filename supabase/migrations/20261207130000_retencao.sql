-- T-055 (LGPD G06): limpeza de dados vencidos. NASCE DESLIGADA: os prazos ficam NULL até a cliente decidir
-- (juridico/politicas/retencao-e-descarte.md). Com todos os prazos NULL, limpar_dados_vencidos() não mexe em nada.
-- Esta migração só cria a função; o agendamento diário está em supabase/retencao-cron.sql (não aplicado).
alter table public.configuracoes
  add column retencao_tentativas_dias int check (retencao_tentativas_dias between 1 and 3650),
  add column retencao_emails_log_dias int check (retencao_emails_log_dias between 1 and 3650),
  add column retencao_leads_nao_convertidos_dias int check (retencao_leads_nao_convertidos_dias between 1 and 3650),
  add column retencao_ip_hash_dias int check (retencao_ip_hash_dias between 1 and 3650);
comment on column public.configuracoes.retencao_tentativas_dias is 'Dias até apagar tentativas de cadastro vencidas; NULL = desligado.';
comment on column public.configuracoes.retencao_emails_log_dias is 'Dias até anonimizar o registro de e-mails enviados; NULL = desligado.';
comment on column public.configuracoes.retencao_leads_nao_convertidos_dias is 'Dias (desde a criação) até excluir interessado que não virou aluno; NULL = desligado.';
comment on column public.configuracoes.retencao_ip_hash_dias is 'Dias (desde a criação do interessado) até apagar o hash de IP; NULL = desligado.';

-- A tentativa não tinha data: sem ela não há como saber se venceu. As linhas já existentes recebem a data
-- desta migração (contam o prazo a partir de hoje, nunca antes).
alter table public.cadastro_tentativas add column criado_em timestamptz not null default now();

-- Núcleo da exclusão de interessado, sem checagem de papel: usado por excluir_lead (admin) e por
-- limpar_dados_vencidos (rotina). Ninguém o executa pela API. Regras e devolução iguais às da T-054:
-- 'excluido' | 'nao_encontrado' | 'aluno_ativo' | 'pedido_checkout' | 'email_agendado'.
create function public.excluir_lead_interno(p_lead_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare l public.leads%rowtype; v_email text; v_convites uuid[];
begin
  -- A mesma trava de concluir_cadastro: cadastro e exclusão do mesmo lead não correm juntos.
  select * into l from public.leads where id = p_lead_id for update;
  if not found then return 'nao_encontrado'; end if;
  if exists (select 1 from public.alunos a where a.lead_id = l.id and a.ativo) then return 'aluno_ativo'; end if;

  select coalesce(array_agg(c.id), '{}') into v_convites from public.convites c where c.lead_id = l.id;
  v_email := nullif(lower(btrim(l.email)), '');

  -- Dado financeiro não é apagado por aqui (mesmo critério da T-043): precisa de análise.
  if exists (select 1 from public.checkout_hml_pedidos p where p.lead_id = l.id or p.convite_id = any(v_convites)) then
    return 'pedido_checkout';
  end if;
  -- Um e-mail agendado no Resend seria enviado depois da exclusão: cancelar o link de cadastro antes.
  if exists (select 1 from public.emails_log m where m.status = 'agendado'
       and ((m.ref_tabela = 'leads' and m.ref_id = l.id)
         or (m.ref_tabela = 'convites' and m.ref_id = any(v_convites))
         or (v_email is not null and lower(btrim(m.para)) = v_email))) then
    return 'email_agendado';
  end if;

  update public.emails_log m set
    para = case when v_email is not null and lower(btrim(m.para)) = v_email then 'anonimizado' else m.para end,
    assunto = null,
    erro = case when m.erro is null then null else 'removido (exclusão a pedido do titular)' end
  where (m.ref_tabela = 'leads' and m.ref_id = l.id)
     or (m.ref_tabela = 'convites' and m.ref_id = any(v_convites))
     or (v_email is not null and lower(btrim(m.para)) = v_email
         and not exists (select 1 from public.alunos a where lower(btrim(a.email)) = v_email));

  delete from public.leads where id = l.id;
  return 'excluido';
end $$;
revoke all on function public.excluir_lead_interno(uuid) from public, anon, authenticated, service_role;

-- Mesmo comportamento da T-054; só delega ao núcleo depois de conferir o administrador.
create or replace function public.excluir_lead(p_lead_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas o administrador pode excluir interessados' using errcode = '42501';
  end if;
  return public.excluir_lead_interno(p_lead_id);
end $$;

-- Limpeza diária, só do que tem prazo definido (NULL = categoria desligada). Devolve só contagens.
--  * tentativas de cadastro: apaga as vencidas cujo convite já não está ativo (não solta a reserva de um link em uso);
--  * emails_log: NÃO apaga (prova de envio); anonimiza como a T-054 (destinatário 'anonimizado', sem assunto nem
--    texto de erro). Linhas 'agendado' ficam como estão;
--  * interessados que não viraram aluno: exclui pelo mesmo núcleo da T-054 quando a ficha tem mais que o prazo
--    desde a criação. Ficam intactos: quem tem aluno ligado, link de cadastro ainda válido, pedido de checkout
--    ou e-mail agendado (estes dois são contados em leads_recusados, para o admin revisar);
--  * ip_hash: vira NULL na ficha vencida (a ficha continua).
-- A data de referência é a criação (criado_em): zerar o ip_hash atualiza atualizado_em e não pode adiar a exclusão.
create function public.limpar_dados_vencidos()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.configuracoes%rowtype;
  r record;
  n_tentativas int := 0; n_emails int := 0; n_ip int := 0; n_leads int := 0; n_recusados int := 0;
begin
  select * into c from public.configuracoes where id = 1;
  if not found then
    return jsonb_build_object('cadastro_tentativas', 0, 'emails_log', 0, 'ip_hash', 0, 'leads_excluidos', 0, 'leads_recusados', 0);
  end if;

  if c.retencao_tentativas_dias is not null then
    delete from public.cadastro_tentativas t using public.convites v
     where v.id = t.convite_id
       and t.criado_em < now() - make_interval(days => c.retencao_tentativas_dias)
       and (v.status <> 'ativo' or v.expira_em <= now());
    get diagnostics n_tentativas = row_count;
  end if;

  if c.retencao_emails_log_dias is not null then
    update public.emails_log m set
      para = 'anonimizado',
      assunto = null,
      erro = case when m.erro is null then null else 'removido (retenção vencida)' end
    where m.criado_em < now() - make_interval(days => c.retencao_emails_log_dias)
      and m.status <> 'agendado'
      and (m.para <> 'anonimizado' or m.assunto is not null or (m.erro is not null and m.erro not like 'removido (%'));
    get diagnostics n_emails = row_count;
  end if;

  if c.retencao_leads_nao_convertidos_dias is not null then
    for r in select l.id from public.leads l
      where l.status <> 'cadastrado'
        and l.criado_em < now() - make_interval(days => c.retencao_leads_nao_convertidos_dias)
        and not exists (select 1 from public.alunos a where a.lead_id = l.id)
        and not exists (select 1 from public.convites v where v.lead_id = l.id and v.status = 'ativo' and v.expira_em > now())
      order by l.criado_em loop
      if public.excluir_lead_interno(r.id) = 'excluido' then n_leads := n_leads + 1; else n_recusados := n_recusados + 1; end if;
    end loop;
  end if;

  if c.retencao_ip_hash_dias is not null then
    update public.leads set ip_hash = null
     where ip_hash is not null and criado_em < now() - make_interval(days => c.retencao_ip_hash_dias);
    get diagnostics n_ip = row_count;
  end if;

  return jsonb_build_object('cadastro_tentativas', n_tentativas, 'emails_log', n_emails, 'ip_hash', n_ip,
                            'leads_excluidos', n_leads, 'leads_recusados', n_recusados);
end $$;
revoke all on function public.limpar_dados_vencidos() from public, anon, authenticated;
grant execute on function public.limpar_dados_vencidos() to service_role;
