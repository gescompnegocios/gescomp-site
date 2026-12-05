-- T-050 (LGPD G02): consentimento versionado, com histórico e revogação, só de acréscimo.
-- As colunas aceite_*_em continuam; esta tabela é a prova (qual texto, qual versão, quando, de onde).
-- Gravação só pelo servidor (service_role: Edge Functions e concluir_cadastro). O cliente só lê.
create table public.consentimentos (
  id            uuid primary key default gen_random_uuid(),
  titular_tipo  text not null check (titular_tipo in ('aluno','lead')),
  aluno_user_id uuid references auth.users(id) on delete cascade,
  lead_id       uuid references public.leads(id) on delete cascade,
  tipo          text not null check (tipo in ('privacidade','regras','cookies','maior_de_idade')),
  versao        text not null check (length(versao) between 1 and 40),
  texto_sha256  text not null check (texto_sha256 ~ '^[0-9a-f]{64}$'),
  acao          text not null check (acao in ('aceito','revogado')),
  origem        text not null check (origem in ('funil','cadastro','painel','banner')),
  criado_em     timestamptz not null default now(),
  constraint consentimentos_um_titular check (
    (titular_tipo = 'aluno' and aluno_user_id is not null and lead_id is null)
    or (titular_tipo = 'lead' and lead_id is not null and aluno_user_id is null))
);
create index consentimentos_aluno_idx on public.consentimentos (aluno_user_id, tipo, criado_em desc)
  where aluno_user_id is not null;
create index consentimentos_lead_idx on public.consentimentos (lead_id, tipo, criado_em desc)
  where lead_id is not null;

alter table public.consentimentos enable row level security;
revoke all on public.consentimentos from public, anon, authenticated, service_role;
grant select on public.consentimentos to authenticated;
grant select, insert on public.consentimentos to service_role;
create policy aluno_le_proprios on public.consentimentos
  for select to authenticated using (aluno_user_id = (select auth.uid()));
create policy admin_le on public.consentimentos
  for select to authenticated using (public.is_admin());

-- Append-only: UPDATE e TRUNCATE nunca. DELETE só como cascata da exclusão do titular
-- (auth.users ou leads, p.ex. excluir_conta_aluno da T-043): a ação de integridade referencial roda
-- dentro de um gatilho (pg_trigger_depth() > 1); um DELETE direto roda no nível 1 e é recusado.
create function public.consentimentos_imutavel()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then return old; end if;
  raise exception 'consentimentos é só de acréscimo: % não permitido', tg_op using errcode = '55000';
end $$;
revoke all on function public.consentimentos_imutavel() from public, anon, authenticated;
create trigger consentimentos_sem_alterar before update or delete on public.consentimentos
  for each row execute function public.consentimentos_imutavel();
create trigger consentimentos_sem_truncar before truncate on public.consentimentos
  for each statement execute function public.consentimentos_imutavel();

-- concluir_cadastro passa a gravar os consentimentos (privacidade e regras, versão vigente enviada
-- pela Edge) na MESMA transação: sem eles o cadastro inteiro é desfeito.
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
     or not (select coalesce(array_agg(c->>'tipo') @> array['privacidade','regras'], false)
             from jsonb_array_elements(p_dados->'consentimentos') c) then
    raise exception 'Consentimentos do cadastro ausentes';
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
  insert into public.consentimentos(titular_tipo,aluno_user_id,tipo,versao,texto_sha256,acao,origem)
  select 'aluno',p_usuario,c->>'tipo',c->>'versao',c->>'texto_sha256','aceito','cadastro'
  from jsonb_array_elements(p_dados->'consentimentos') c;
  insert into public.contratacoes(aluno_id,convite_id,tema_slug,tema_outro,encontros_total,valor,forma_pagamento,pago_em,observacao,prazo_agendamento)
  values (p_usuario,v_convite.id,v_convite.tema_slug,v_convite.tema_outro,v_convite.encontros_total,v_convite.valor,v_convite.forma_pagamento,v_convite.pago_em,v_convite.observacao,((now() at time zone 'America/Sao_Paulo')::date + v_prazo)) returning id into v_contratacao;
  update public.convites set status='usado',usado_em=now(),aluno_id=p_usuario where id=v_convite.id;
  update public.leads set status='cadastrado' where id=v_convite.lead_id;
  return jsonb_build_object('estado','concluido','contratacao_id',v_contratacao);
end $$;
