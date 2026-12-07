-- T-054 (LGPD G05): exclusão real de interessado (lead) pelo administrador.
-- Só admin (is_admin) executa; tudo na mesma transação. Devolve 'excluido' ou o motivo da recusa:
--   nao_encontrado | aluno_ativo | pedido_checkout | email_agendado
-- Recusas deixam tudo como estava. O caminho de quem já é aluno ativo é a exclusão de conta (T-043).
--
-- O que acontece ao excluir:
--  * leads é apagado; por cascata saem convites, cadastro_tentativas (e-mail do cadastro) e consentimentos
--    (T-050: o gatilho só aceita DELETE dentro da cascata). alunos.lead_id (aluno inativo) vira null.
--  * emails_log NÃO é apagado (prova de envio): nas linhas do interessado (ref leads/convites dele, ou
--    destinatário igual ao e-mail dele) o assunto vai a null (leva o primeiro nome) e o erro a um texto fixo
--    (pode citar o endereço). O destinatário vira o texto fixo 'anonimizado' quando era o e-mail do
--    interessado. Não usamos hash do e-mail: e-mail é adivinhável e o hash sem segredo seria reversível
--    por dicionário, ou seja, o dado continuaria pessoal. 'para' é NOT NULL, por isso não vira null.
--    Linhas sem ref e com o mesmo e-mail de um aluno são preservadas (pertencem à conta do aluno).
create function public.excluir_lead(p_lead_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare l public.leads%rowtype; v_email text; v_convites uuid[];
begin
  if not public.is_admin() then
    raise exception 'Apenas o administrador pode excluir interessados' using errcode = '42501';
  end if;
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
revoke all on function public.excluir_lead(uuid) from public, anon, authenticated;
grant execute on function public.excluir_lead(uuid) to authenticated;
