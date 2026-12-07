-- T-069 (LGPD, decisão 4 de 07/12/2026): contas inativas. Aluno SEM acesso e SEM agendamento há mais de 90 dias,
-- SEM crédito livre e SEM encontro marcado aparece para a administradora, que pode excluir os dados e a conta.
--
-- Sinal de inatividade: a última atividade é a MAIOR entre
--   * auth.users.last_sign_in_at (último login; é o melhor sinal de "acesso" que o Supabase guarda);
--   * a criação da ficha do aluno (conta recém-criada nunca nasce "inativa");
--   * a criação da última contratação (compra nova);
--   * a criação do último encontro (agendamento, feito pelo aluno ou pela administradora) e o início do último
--     encontro já passado (quem teve encontro há pouco não está inativo).
-- Não contam como atividade: editar a ficha, anotações, ativar/desativar acesso. Limite: last_sign_in_at é o login,
-- não a renovação silenciosa da sessão; quem só reabre o app com sessão salva pode parecer inativo — por isso a
-- exclusão exige confirmação da administradora (digitar EXCLUIR) e o servidor confere tudo de novo.

-- Núcleo (sem checagem de papel; ninguém o executa pela API). p_aluno null = todos os que cumprem as regras.
create function public.alunos_inativos_interno(p_aluno uuid default null)
returns table (aluno_id uuid, nome text, ultima_atividade timestamptz, dias_sem_atividade integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  return query
  select t.id, t.nome, t.ultima, ((now() at time zone 'America/Sao_Paulo')::date - (t.ultima at time zone 'America/Sao_Paulo')::date)::integer
  from (
    select a.id, a.nome,
      greatest(
        u.last_sign_in_at, a.criado_em,
        (select max(c.criado_em) from public.contratacoes c where c.aluno_id = a.id),
        (select max(n.criado_em) from public.encontros n where n.aluno_id = a.id),
        (select max(n.inicio) from public.encontros n where n.aluno_id = a.id and n.inicio <= now())
      ) as ultima
    from public.alunos a
    join auth.users u on u.id = a.id
    join public.perfis p on p.id = a.id and p.papel = 'aluno'
    where (p_aluno is null or a.id = p_aluno)
      and a.email not like '%@anonimizado.invalid'   -- já anonimizado (T-067): nada mais a excluir
      -- sem encontro marcado
      and not exists (select 1 from public.encontros n where n.aluno_id = a.id and n.status = 'agendado')
      -- sem crédito livre (mesma regra de concluir_exclusao_aluno)
      and not exists (select 1 from public.contratacoes c where c.aluno_id = a.id and c.status not in ('cancelada', 'concluida')
            and c.encontros_total > (select count(*) from public.encontros n
                 where n.contratacao_id = c.id and n.status in ('realizado', 'falta')))
  ) t
  where t.ultima < now() - interval '90 days';
end $$;
revoke all on function public.alunos_inativos_interno(uuid) from public, anon, authenticated, service_role;

-- Lista para o painel. Só admin.
create function public.alunos_inativos()
returns table (aluno_id uuid, nome text, ultima_atividade timestamptz, dias_sem_atividade integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Apenas o administrador vê os alunos inativos' using errcode = '42501';
  end if;
  return query select i.aluno_id, i.nome, i.ultima_atividade, i.dias_sem_atividade
    from public.alunos_inativos_interno(null) i order by i.ultima_atividade, i.nome;
end $$;
revoke all on function public.alunos_inativos() from public, anon, authenticated;
grant execute on function public.alunos_inativos() to authenticated;

-- O registro de ações aceita a nova ação (lista de 20261207200000 + 'excluir_aluno_inativo').
alter table public.registro_acoes_admin drop constraint registro_acoes_admin_acao_check;
alter table public.registro_acoes_admin add constraint registro_acoes_admin_acao_check
  check (acao in ('exportar_csv_leads', 'excluir_lead', 'exportar_csv_alunos', 'responder_pedido_titular',
                  'concluir_exclusao_aluno', 'excluir_aluno_inativo'));

-- Exclui os dados e a conta de um aluno inativo. Só admin. Confere DE NOVO as regras (inatividade, crédito, encontro)
-- sob trava e reaproveita concluir_exclusao_aluno: tenta 'excluir' (apaga tudo, se não há histórico a guardar) e, se
-- houver histórico (pagamento, encontro, arquivo), faz 'anonimizar'. A fila de pedidos (exclusoes_conta_pendentes) é
-- só o gancho dessa função: a linha criada aqui é removida no fim. Devolve 'excluido' | 'anonimizado' ou o motivo da
-- recusa (nada é alterado): nao_encontrado | nao_inativo | encontro_agendado | creditos | email_agendado |
-- ficha_compartilhada | nao_e_aluno. Registra 'excluir_aluno_inativo' (alvo = id; só um booleano), na mesma transação.
create function public.excluir_aluno_inativo(p_aluno uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v_novo boolean := false; v_resultado text; v_linhas integer;
begin
  if not public.is_admin() then
    raise exception 'Apenas o administrador exclui alunos inativos' using errcode = '42501';
  end if;
  -- Mesma ordem de travas das outras exclusões (login primeiro): um login em andamento espera ou já foi contado.
  perform 1 from auth.users u where u.id = p_aluno for update;
  if not found then return 'nao_encontrado'; end if;
  if not exists (select 1 from public.alunos_inativos_interno(p_aluno)) then
    if exists (select 1 from public.alunos a where a.id = p_aluno and a.email like '%@anonimizado.invalid') then
      return 'ja_concluido';
    end if;
    return 'nao_inativo';
  end if;

  insert into public.exclusoes_conta_pendentes (aluno_id) values (p_aluno) on conflict do nothing;
  get diagnostics v_linhas = row_count;
  v_novo := v_linhas = 1;

  v_resultado := public.concluir_exclusao_aluno(p_aluno, 'excluir');
  if v_resultado = 'tem_historico' then
    v_resultado := public.concluir_exclusao_aluno(p_aluno, 'anonimizar');
  end if;

  if v_resultado in ('excluido', 'anonimizado') then
    perform public.registrar_acao_admin('excluir_aluno_inativo', p_aluno::text,
      jsonb_build_object('anonimizado', v_resultado = 'anonimizado'));
  end if;
  if v_novo then delete from public.exclusoes_conta_pendentes where aluno_id = p_aluno; end if;
  return v_resultado;
end $$;
revoke all on function public.excluir_aluno_inativo(uuid) from public, anon, authenticated;
grant execute on function public.excluir_aluno_inativo(uuid) to authenticated;
