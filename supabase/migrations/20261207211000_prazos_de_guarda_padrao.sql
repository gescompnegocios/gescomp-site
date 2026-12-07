-- T-069 (LGPD, decisão 5 de 07/12/2026): prazos de guarda ligados por padrão na configuração, com o que o
-- sistema já consegue limpar (T-055). A rotina diária continua NÃO agendada (supabase/retencao-cron.sql): enquanto
-- ninguém chamar limpar_dados_vencidos(), nada é apagado. Prazos (em dias, contados da criação do registro):
--   tentativas de cadastro 30 · e-mails enviados 365 (anonimiza, não apaga) · interessados que não viraram aluno 365
--   · hash de IP do interessado 365 · pedidos do titular já respondidos ou recusados 1825 (5 anos).
alter table public.configuracoes
  add column retencao_pedidos_titular_dias int check (retencao_pedidos_titular_dias between 1 and 3650);
comment on column public.configuracoes.retencao_pedidos_titular_dias is
  'Dias (desde a resposta) até apagar pedido do titular respondido ou recusado; NULL = desligado.';

alter table public.configuracoes
  alter column retencao_tentativas_dias set default 30,
  alter column retencao_emails_log_dias set default 365,
  alter column retencao_leads_nao_convertidos_dias set default 365,
  alter column retencao_ip_hash_dias set default 365,
  alter column retencao_pedidos_titular_dias set default 1825;
update public.configuracoes set
  retencao_tentativas_dias = 30,
  retencao_emails_log_dias = 365,
  retencao_leads_nao_convertidos_dias = 365,
  retencao_ip_hash_dias = 365,
  retencao_pedidos_titular_dias = 1825;

-- Mesma função da T-055 (20261207130000_retencao.sql) com mais uma categoria: pedidos do titular encerrados há
-- mais que o prazo (conta a partir de respondido_em; pedido aberto ou em andamento nunca sai). O resultado ganha
-- a contagem 'pedidos_titular'. Privilégios preservados (create or replace).
create or replace function public.limpar_dados_vencidos()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.configuracoes%rowtype;
  r record;
  n_tentativas int := 0; n_emails int := 0; n_ip int := 0; n_leads int := 0; n_recusados int := 0; n_pedidos int := 0;
begin
  select * into c from public.configuracoes where id = 1;
  if not found then
    return jsonb_build_object('cadastro_tentativas', 0, 'emails_log', 0, 'ip_hash', 0, 'leads_excluidos', 0,
                              'leads_recusados', 0, 'pedidos_titular', 0);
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

  if c.retencao_pedidos_titular_dias is not null then
    delete from public.pedidos_titular
     where status in ('respondido', 'recusado')
       and respondido_em < now() - make_interval(days => c.retencao_pedidos_titular_dias);
    get diagnostics n_pedidos = row_count;
  end if;

  return jsonb_build_object('cadastro_tentativas', n_tentativas, 'emails_log', n_emails, 'ip_hash', n_ip,
                            'leads_excluidos', n_leads, 'leads_recusados', n_recusados, 'pedidos_titular', n_pedidos);
end $$;
