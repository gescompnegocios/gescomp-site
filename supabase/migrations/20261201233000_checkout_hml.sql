-- Ensaio sintético. Sem rota pública, sem integração com pedidos reais.
create table public.checkout_hml_pedidos (
  id uuid primary key,
  email text not null default 'comprador-checkout@example.test'
    check (email = 'comprador-checkout@example.test'),
  encontros smallint not null check (encontros in (1,2,4)),
  formato text not null,
  centavos integer not null check (centavos > 0),
  origem jsonb not null default '{}',
  estado text not null default 'pendente' check (estado in ('pendente','recusado','confirmado')),
  confirmado_em timestamptz,
  lead_id uuid references public.leads(id),
  convite_id uuid references public.convites(id),
  contratacao_id uuid references public.contratacoes(id),
  criado_em timestamptz not null default now()
);

create table public.checkout_hml_fila (
  pedido uuid primary key references public.checkout_hml_pedidos(id) on delete cascade,
  chave text not null unique,
  canal text not null check (canal in ('convite','login')),
  estado text not null default 'fila' check (estado in ('fila','processando','aceito','falha','revisao')),
  primeira_em timestamptz not null default now(),
  proxima_em timestamptz not null default now(),
  lease uuid,
  lease_ate timestamptz,
  tentativas integer not null default 0,
  payload_hash text,
  provedor_id text
);

alter table public.checkout_hml_pedidos enable row level security;
alter table public.checkout_hml_fila enable row level security;
revoke all on public.checkout_hml_pedidos, public.checkout_hml_fila from public, anon, authenticated, service_role;
grant select on public.checkout_hml_pedidos, public.checkout_hml_fila to service_role;

create function public.checkout_hml_cotar(p_id uuid, p_encontros smallint, p_centavos integer, p_origem jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_formato public.formatos%rowtype;
  v_centavos integer;
begin
  if p_id is null or p_encontros is null or p_encontros not in (1,2,4)
      or p_centavos is null or p_origem is null or jsonb_typeof(p_origem) <> 'object' then return false; end if;
  if exists (
    select 1 from jsonb_each(p_origem) o
    where o.key not in ('utm_source','utm_medium','utm_campaign','utm_content','utm_term')
       or jsonb_typeof(o.value) <> 'string'
       or (o.value #>> '{}') !~ '^[a-zA-Z0-9._+~-]{1,80}$'
       or (o.value #>> '{}') ~ '[0-9]{7}'
  ) then return false; end if;
  select * into v_formato from public.formatos where encontros=p_encontros and ativo and valor>0 for share;
  if not found then return false; end if;
  v_centavos := (v_formato.valor * 100)::integer;
  if v_centavos <> p_centavos then return false; end if;
  insert into public.checkout_hml_pedidos(id,encontros,formato,centavos,origem)
    values(p_id,p_encontros,v_formato.nome,v_centavos,p_origem)
    on conflict(id) do nothing;
  return exists (select 1 from public.checkout_hml_pedidos
    where id=p_id and encontros=p_encontros and centavos=p_centavos and origem=p_origem);
end;
$$;

create function public.checkout_hml_confirmar(p_id uuid, p_estado text, p_centavos integer, p_hash text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  p public.checkout_hml_pedidos%rowtype;
  v_lead uuid;
  v_convite uuid;
  v_contratacao uuid;
  v_conta uuid;
  v_aluno uuid;
  v_prazo integer;
  v_agora timestamptz := clock_timestamp();
begin
  if p_estado is null or p_estado not in ('pendente','recusado','confirmado')
      or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then return 'invalido'; end if;
  select * into p from public.checkout_hml_pedidos where id=p_id for update;
  if not found or p.centavos is distinct from p_centavos then return 'invalido'; end if;
  if p.estado='confirmado' then return 'confirmado'; end if;
  if p_estado<>'confirmado' then
    update public.checkout_hml_pedidos set estado=p_estado where id=p.id;
    return p_estado;
  end if;

  -- Só uma conta de aluno confirmada pode receber uma contratação por e-mail.
  select u.id, a.id into v_conta, v_aluno
    from auth.users u
    left join public.alunos a on a.id=u.id and lower(a.email)=p.email and a.ativo and u.email_confirmed_at is not null
    where lower(u.email)=p.email;
  if v_conta is not null and v_aluno is null then return 'revisao'; end if;

  if v_aluno is null then
    insert into public.leads(codigo,nome,whatsapp,email,status,utm)
      values('checkout-hml-'||p.id,'Pessoa fictícia de homologação','5511900000000',p.email,'convite_enviado',p.origem)
      returning id into v_lead;
    insert into public.convites(lead_id,token_hash,encontros_total,valor,forma_pagamento,pago_em,expira_em)
      values(v_lead,p_hash,p.encontros,p.centavos / 100.0,'Simulador HML',(v_agora at time zone 'America/Sao_Paulo')::date,v_agora + interval '48 hours')
      returning id into v_convite;
  else
    select prazo_agendamento_dias into strict v_prazo from public.configuracoes where id=1;
    insert into public.contratacoes(aluno_id,encontros_total,valor,forma_pagamento,pago_em,prazo_agendamento)
      values(v_aluno,p.encontros,p.centavos / 100.0,'Simulador HML',(v_agora at time zone 'America/Sao_Paulo')::date,
        (v_agora at time zone 'America/Sao_Paulo')::date + v_prazo)
      returning id into v_contratacao;
  end if;

  update public.checkout_hml_pedidos set estado='confirmado',confirmado_em=v_agora,
    lead_id=v_lead,convite_id=v_convite,contratacao_id=v_contratacao where id=p.id;
  insert into public.checkout_hml_fila(pedido,chave,canal) values
    (p.id,'checkout-hml/pagamento-confirmado/'||p.id,case when v_aluno is null then 'convite' else 'login' end);
  return 'confirmado';
end;
$$;

create function public.checkout_hml_reservar()
returns table(pedido uuid,chave text,canal text,formato text,centavos integer,lease uuid,token_hash text)
language plpgsql security definer set search_path = '' as $$
begin
  update public.checkout_hml_fila f set estado='revisao',lease=null,lease_ate=null
    where f.estado in ('fila','processando') and coalesce(f.lease_ate,'-infinity')<=now()
      and (f.primeira_em <= now()-interval '6 hours' or f.tentativas>=8);
  return query
  with proximo as (
    select f.pedido from public.checkout_hml_fila f
    where (f.estado='fila' and f.proxima_em<=now()) or (f.estado='processando' and f.lease_ate<=now())
    order by f.proxima_em,f.pedido limit 1 for update skip locked
  ), reservado as (
    update public.checkout_hml_fila f set estado='processando', lease=gen_random_uuid(),
      lease_ate=now()+interval '120 seconds', tentativas=f.tentativas+1
    from proximo x where f.pedido=x.pedido returning f.*
  )
  select r.pedido,r.chave,r.canal,p.formato,p.centavos,r.lease,c.token_hash
    from reservado r join public.checkout_hml_pedidos p on p.id=r.pedido
    left join public.convites c on c.id=p.convite_id;
end;
$$;

create function public.checkout_hml_fixar_payload(p_pedido uuid, p_lease uuid, p_hash text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then return false; end if;
  update public.checkout_hml_fila f set payload_hash=p_hash
    where f.pedido=p_pedido and f.lease=p_lease and f.lease_ate>now()
      and f.estado='processando' and (f.payload_hash is null or f.payload_hash=p_hash);
  return found;
end;
$$;

create function public.checkout_hml_finalizar(p_pedido uuid, p_lease uuid, p_estado text, p_provedor text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_estado is null or p_estado not in ('fila','aceito','falha','revisao')
      or (p_estado='aceito' and (p_provedor is null or p_provedor !~ '^[0-9a-zA-Z-]{1,100}$'))
      or (p_estado<>'aceito' and p_provedor is not null) then return false; end if;
  update public.checkout_hml_fila f set estado=p_estado,provedor_id=p_provedor,
    lease=null,lease_ate=null,proxima_em=now() + interval '60 seconds' * least(f.tentativas,8)
    where f.pedido=p_pedido and f.lease=p_lease and f.lease_ate>now() and f.estado='processando'
      and (p_estado<>'aceito' or f.payload_hash is not null);
  return found;
end;
$$;

revoke all on function
  public.checkout_hml_cotar(uuid,smallint,integer,jsonb),
  public.checkout_hml_confirmar(uuid,text,integer,text),
  public.checkout_hml_reservar(),
  public.checkout_hml_fixar_payload(uuid,uuid,text),
  public.checkout_hml_finalizar(uuid,uuid,text,text)
  from public, anon, authenticated;
grant execute on function
  public.checkout_hml_cotar(uuid,smallint,integer,jsonb),
  public.checkout_hml_confirmar(uuid,text,integer,text),
  public.checkout_hml_reservar(),
  public.checkout_hml_fixar_payload(uuid,uuid,text),
  public.checkout_hml_finalizar(uuid,uuid,text,text)
  to service_role;

-- Mantém a reserva existente e exige o e-mail congelado para convites deste checkout.
create or replace function public.reservar_cadastro(p_hash text, p_email text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_convite uuid; v_tentativa uuid; v_email text;
begin
  select c.id into v_convite from public.convites c
    where c.token_hash=p_hash and c.status='ativo' and c.expira_em>now()
      and not exists (select 1 from public.checkout_hml_pedidos p
        where p.convite_id=c.id and p.email is distinct from lower(trim(p_email)))
    for update;
  if v_convite is null then return null; end if;
  insert into public.cadastro_tentativas(convite_id,email)
    values(v_convite,lower(trim(p_email))) on conflict(convite_id) do nothing;
  select tentativa,email into v_tentativa,v_email from public.cadastro_tentativas where convite_id=v_convite;
  if v_email <> lower(trim(p_email)) then return null; end if;
  return v_tentativa;
end;
$$;

-- Defesa também para consumo direto da RPC de cadastro e futuras cascas.
create function public.checkout_hml_email_do_aluno()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.checkout_hml_pedidos p
    where p.lead_id=new.lead_id and p.email is distinct from lower(trim(new.email))) then
    raise exception 'O convite não pertence a este e-mail' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function public.checkout_hml_email_do_aluno() from public, anon, authenticated, service_role;
create trigger checkout_hml_email_do_aluno before insert on public.alunos
  for each row when (new.lead_id is not null)
  execute function public.checkout_hml_email_do_aluno();
