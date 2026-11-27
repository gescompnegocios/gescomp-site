-- Cadastro é chamado exclusivamente pela Edge Function após criar o usuário no Auth.
-- Uma transação do Postgres consome o convite e grava todos os registros do aplicativo.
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
  insert into public.alunos(id,lead_id,nome,email,whatsapp,cpf,data_nascimento,cidade,uf,situacao,instituicao,crc,expectativa,aceite_privacidade_em,aceite_regras_em)
  values (p_usuario,v_convite.lead_id,trim(p_dados->>'nome'),v_email,p_dados->>'whatsapp',
    nullif(p_dados->>'cpf',''),nullif(p_dados->>'data_nascimento','')::date,nullif(p_dados->>'cidade',''),nullif(p_dados->>'uf',''),
    nullif(p_dados->>'situacao',''),nullif(p_dados->>'instituicao',''),nullif(p_dados->>'crc',''),nullif(p_dados->>'expectativa',''),now(),now());
  insert into public.contratacoes(aluno_id,convite_id,tema_slug,tema_outro,encontros_total,valor,forma_pagamento,pago_em,observacao,prazo_agendamento)
  values (p_usuario,v_convite.id,v_convite.tema_slug,v_convite.tema_outro,v_convite.encontros_total,v_convite.valor,v_convite.forma_pagamento,v_convite.pago_em,v_convite.observacao,((now() at time zone 'America/Sao_Paulo')::date + v_prazo)) returning id into v_contratacao;
  update public.convites set status='usado',usado_em=now(),aluno_id=p_usuario where id=v_convite.id;
  update public.leads set status='cadastrado' where id=v_convite.lead_id;
  return jsonb_build_object('estado','concluido','contratacao_id',v_contratacao);
end $$;
revoke all on function public.concluir_cadastro(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.concluir_cadastro(text,uuid,jsonb) to service_role;