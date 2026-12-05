-- Rotina restrita do servidor; nenhuma credencial ou e-mail fica na fila.
create table public.exclusoes_conta_pendentes (
  aluno_id uuid primary key references public.alunos(id) on delete cascade,
  solicitada_em timestamptz not null default now()
);
alter table public.exclusoes_conta_pendentes enable row level security;
revoke all on public.exclusoes_conta_pendentes from public, anon, authenticated;
grant select on public.exclusoes_conta_pendentes to authenticated;
create policy exclusoes_conta_admin_le on public.exclusoes_conta_pendentes
  for select to authenticated using (public.is_admin());

create table public.exclusoes_conta_limite (
  aluno_id uuid primary key references auth.users(id) on delete cascade,
  ultima_em timestamptz not null,
  tentativas integer not null
);
alter table public.exclusoes_conta_limite enable row level security;
revoke all on public.exclusoes_conta_limite from public, anon, authenticated;

create function public.exclusao_conta_tentar(p_aluno uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.exclusoes_conta_limite as l (aluno_id, ultima_em, tentativas)
  values (p_aluno, now(), 1)
  on conflict (aluno_id) do update
    set ultima_em = case when l.ultima_em <= now() - interval '15 minutes' then now() else l.ultima_em end,
        tentativas = case when l.ultima_em <= now() - interval '15 minutes' then 1 else l.tentativas + 1 end
    where l.tentativas < 5 or l.ultima_em <= now() - interval '15 minutes'
  returning tentativas into n;
  return n is not null;
end $$;
revoke all on function public.exclusao_conta_tentar(uuid) from public, anon, authenticated;
grant execute on function public.exclusao_conta_tentar(uuid) to service_role;

create function public.excluir_conta_aluno(p_aluno uuid, p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare a public.alunos%rowtype; l public.leads%rowtype; e text; revisao boolean; checkout boolean := false;
begin
  select u.email into e from auth.users u where u.id = p_aluno for update;
  if not found or e is distinct from p_email then return 'recusada'; end if;
  -- Ordem fixa de travas e papel conferido novamente dentro da transação.
  perform 1 from public.perfis p where p.id = p_aluno and p.papel = 'aluno' for update;
  if not found then return 'recusada'; end if;
  select * into a from public.alunos where id = p_aluno and ativo for update;
  if not found or lower(btrim(a.email)) <> lower(btrim(e)) then return 'recusada'; end if;
  perform 1 from public.contratacoes where aluno_id=p_aluno order by id for update;
  if exists (select 1 from public.contratacoes c where c.aluno_id=p_aluno and c.status<>'cancelada'
       and (exists (select 1 from public.encontros n where n.contratacao_id=c.id and n.status='agendado')
         or (c.status<>'concluida' and c.encontros_total>(select count(*) from public.encontros n
            where n.contratacao_id=c.id and n.status in ('realizado','falta'))))) then
    return 'creditos';
  end if;
  if a.lead_id is not null then
    select * into l from public.leads where id = a.lead_id for update;
  end if;
  if to_regclass('public.checkout_hml_pedidos') is not null then
    execute 'select exists (select 1 from public.checkout_hml_pedidos h
      where h.lead_id = $1 or h.contratacao_id in
      (select id from public.contratacoes where aluno_id = $2))'
      into checkout using a.lead_id, p_aluno;
  end if;
  -- Sem política final de retenção: não apagar dados financeiros, agendamentos,
  -- arquivos ou uma ficha que pertença também a outra pessoa. Não reembolsa nem cancela.
  revisao := checkout
    or exists (select 1 from public.contratacoes c where c.aluno_id = p_aluno and c.valor > 0)
    or exists (select 1 from public.encontros n where n.aluno_id = p_aluno)
    or exists (select 1 from public.materiais m join public.contratacoes c on c.id=m.contratacao_id where c.aluno_id=p_aluno)
    or exists (select 1 from storage.objects o where o.owner_id=p_aluno::text or o.owner=p_aluno)
    or exists (select 1 from public.alunos s where s.lead_id=a.lead_id and s.id<>p_aluno)
    or exists (select 1 from public.leads x where x.id is distinct from a.lead_id and lower(btrim(x.email))=lower(btrim(e)))
    or (l.email is not null and lower(btrim(l.email)) <> lower(btrim(e)))
    or exists (select 1 from public.convites c where (c.aluno_id=p_aluno or c.lead_id=a.lead_id)
         and (c.status='ativo' or c.valor>0 or (c.aluno_id is not null and c.aluno_id<>p_aluno) or c.lead_id is distinct from a.lead_id))
    or exists (select 1 from public.emails_log m where m.status='agendado'
         and (lower(m.para)=lower(e) or (m.ref_tabela='convites' and m.ref_id in
           (select id from public.convites where lead_id=a.lead_id or aluno_id=p_aluno))));
  if revisao or exists(select 1 from public.exclusoes_conta_pendentes where aluno_id=p_aluno) then
    insert into public.exclusoes_conta_pendentes(aluno_id) values (p_aluno) on conflict do nothing;
    return 'em_analise';
  end if;

  delete from public.emails_log m where lower(m.para)=lower(e)
    or (m.ref_tabela='alunos' and m.ref_id=p_aluno)
    or (m.ref_tabela='leads' and m.ref_id=a.lead_id)
    or (m.ref_tabela='convites' and m.ref_id in (select id from public.convites where lead_id=a.lead_id or aluno_id=p_aluno));
  delete from public.alunos where id=p_aluno;
  delete from public.leads where id=a.lead_id;
  delete from auth.users where id=p_aluno;
  return 'excluida';
end $$;
revoke all on function public.excluir_conta_aluno(uuid,text) from public, anon, authenticated;
grant execute on function public.excluir_conta_aluno(uuid,text) to service_role;

-- Um cancelamento muda a reserva, não a compra. O gatilho existente recalcula o pacote.
create function public.cancelar_encontro_aluno(p_encontro uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare aluno uuid := auth.uid(); contrato uuid;
begin
  if aluno is null then return false; end if;
  perform 1 from public.alunos where id=aluno and ativo for update;
  if not found then return false; end if;
  select e.contratacao_id into contrato from public.encontros e
     where e.id=p_encontro and e.aluno_id=aluno;
  if not found then return false; end if;
  perform 1 from public.contratacoes c
     where c.id=contrato and c.aluno_id=aluno and c.status not in ('cancelada','concluida') for update;
  if not found then return false; end if;
  update public.encontros set status='cancelado',
      historico=historico || jsonb_build_object('acao','cancelado_pelo_aluno','alterado_em',clock_timestamp())
    where id=p_encontro and contratacao_id=contrato and aluno_id=aluno
      and status='agendado' and inicio>clock_timestamp();
  return found;
end $$;
revoke all on function public.cancelar_encontro_aluno(uuid) from public, anon, authenticated;
grant execute on function public.cancelar_encontro_aluno(uuid) to authenticated;
