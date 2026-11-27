-- =====================================================================
-- GESCOMP Ensina — migração inicial
-- Supabase (Postgres 15+). Testada em Postgres 16 com stubs de auth.
-- Rodar via Supabase CLI: supabase/migrations/<timestamp>_gescomp_ensina.sql
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Perfis e papéis
-- ---------------------------------------------------------------------
create table public.perfis (
  id          uuid primary key references auth.users(id) on delete cascade,
  papel       text not null default 'aluno' check (papel in ('admin','aluno')),
  nome        text not null default '',
  email       text not null default '',
  criado_em   timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.perfis p
    where p.id = auth.uid() and p.papel = 'admin'
  );
$$;

create or replace function public.set_atualizado_em()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 2. Configurações (linha única)
-- ---------------------------------------------------------------------
create table public.configuracoes (
  id                     smallint primary key default 1 check (id = 1),
  whatsapp_mentorias     text,                       -- só dígitos, com DDI: 5579999999999
  whatsapp_escritorio    text not null default '5579988771430',
  zoom_link_padrao       text,
  convite_validade_dias  int  not null default 7  check (convite_validade_dias between 1 and 60),
  email_avisos           text not null default 'escritoriogescomp@gmail.com',
  aviso_novo_lead        boolean not null default true,
  aviso_novo_cadastro    boolean not null default true,
  duracao_minutos        int  not null default 90 check (duracao_minutos between 15 and 480),
  intervalo_minutos      int  not null default 15 check (intervalo_minutos between 0 and 240),
  antecedencia_horas     int  not null default 12 check (antecedencia_horas between 0 and 240),
  janela_dias            int  not null default 7  check (janela_dias between 1 and 90),
  prazo_agendamento_dias int  not null default 7  check (prazo_agendamento_dias between 1 and 90),
  atualizado_em          timestamptz not null default now()
);
insert into public.configuracoes (id) values (1);
create trigger trg_config_atualizado before update on public.configuracoes
  for each row execute function public.set_atualizado_em();

-- Dados públicos mínimos (WhatsApp para os botões do site)
create or replace function public.config_publica()
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'whatsapp', coalesce(nullif(c.whatsapp_mentorias, ''), c.whatsapp_escritorio)
  ) from public.configuracoes c where c.id = 1;
$$;

-- ---------------------------------------------------------------------
-- 3. Catálogo: formatos e temas (leitura pública)
-- ---------------------------------------------------------------------
create table public.formatos (
  encontros   smallint primary key check (encontros > 0),
  nome        text not null,
  valor       numeric(10,2) not null check (valor >= 0),
  destaque    boolean not null default false,
  ativo       boolean not null default true,
  ordem       smallint not null default 0
);

create table public.temas (
  slug        text primary key,
  tipo        text not null check (tipo in ('modulo','complementar')),
  numero      smallint,
  titulo      text not null,
  resumo      text not null default '',
  conteudos   text[] not null default '{}',
  na_pratica  text,
  observacao  text,
  ordem       smallint not null default 0,
  ativo       boolean not null default true
);

-- ---------------------------------------------------------------------
-- 4. Interessados (funil)
-- ---------------------------------------------------------------------
create or replace function public.gerar_codigo_lead()
returns text language plpgsql volatile set search_path = '' as $$
declare
  alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  cod text;
begin
  loop
    cod := 'GE-';
    for i in 1..4 loop
      cod := cod || substr(alfabeto, 1 + floor(random() * length(alfabeto))::int, 1);
    end loop;
    exit when not exists (select 1 from public.leads l where l.codigo = cod);
  end loop;
  return cod;
end $$;

create table public.leads (
  id                    uuid primary key default gen_random_uuid(),
  codigo                text not null unique,
  nome                  text not null,
  whatsapp              text not null,            -- só dígitos, com DDI 55
  email                 text,
  cidade                text,
  uf                    char(2),
  perfil                text,
  crc_situacao          text,
  tema_slug             text references public.temas(slug),
  tema_outro            text,
  dificuldade           text,
  quando                text,
  investimento          text,
  qualificado           boolean not null default false,
  pontuacao             smallint not null default 0,
  status                text not null default 'novo'
                        check (status in ('novo','nao_qualificado','em_conversa','convite_enviado','cadastrado','perdido')),
  utm                   jsonb not null default '{}'::jsonb,
  observacoes           text,
  visto_em              timestamptz,
  aceite_privacidade_em timestamptz,
  ip_hash               text,
  criado_em             timestamptz not null default now(),
  atualizado_em         timestamptz not null default now()
);
alter table public.leads alter column codigo set default public.gerar_codigo_lead();
create index leads_status_idx   on public.leads (status, criado_em desc);
create index leads_whatsapp_idx on public.leads (whatsapp);
create trigger trg_leads_atualizado before update on public.leads
  for each row execute function public.set_atualizado_em();

-- ---------------------------------------------------------------------
-- 5. Convites (link de cadastro)
-- ---------------------------------------------------------------------
create table public.convites (
  id              uuid primary key default gen_random_uuid(),
  lead_id         uuid not null references public.leads(id) on delete cascade,
  token_hash      text not null unique,            -- sha256(token) em hex; o token nunca é salvo
  tema_slug       text references public.temas(slug),
  tema_outro      text,
  encontros_total smallint not null check (encontros_total > 0),
  valor           numeric(10,2) not null default 0 check (valor >= 0),
  forma_pagamento text not null default 'InfinitePay',
  pago_em         date not null default current_date,
  observacao      text,
  status          text not null default 'ativo' check (status in ('ativo','usado','cancelado')),
  expira_em       timestamptz not null,
  usado_em        timestamptz,
  aluno_id        uuid,
  criado_por      uuid references auth.users(id),
  criado_em       timestamptz not null default now()
);
create index convites_lead_idx on public.convites (lead_id);

-- ---------------------------------------------------------------------
-- 6. Alunos
-- ---------------------------------------------------------------------
create table public.alunos (
  id                    uuid primary key references public.perfis(id) on delete cascade,
  lead_id               uuid references public.leads(id) on delete set null,
  nome                  text not null,
  email                 text not null,
  whatsapp              text not null,
  cpf                   text,
  data_nascimento       date,
  cidade                text,
  uf                    char(2),
  situacao              text,          -- estudante | recem_formado | atuando | outro
  instituicao           text,
  crc                   text,
  expectativa           text,
  ativo                 boolean not null default true,
  aceite_privacidade_em timestamptz,
  aceite_regras_em      timestamptz,
  criado_em             timestamptz not null default now(),
  atualizado_em         timestamptz not null default now()
);
create trigger trg_alunos_atualizado before update on public.alunos
  for each row execute function public.set_atualizado_em();

alter table public.convites
  add constraint convites_aluno_fk foreign key (aluno_id) references public.alunos(id) on delete set null;

-- Aluno não pode mudar campos de controle
create or replace function public.proteger_campos_aluno()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- service_role (Edge Functions) não tem auth.uid(); admin pode tudo
  if auth.uid() is not null and not public.is_admin() then
    new.id := old.id;
    new.lead_id := old.lead_id;
    new.email := old.email;
    new.ativo := old.ativo;
    new.aceite_privacidade_em := old.aceite_privacidade_em;
    new.aceite_regras_em := old.aceite_regras_em;
    new.criado_em := old.criado_em;
  end if;
  return new;
end $$;
create trigger trg_alunos_proteger before update on public.alunos
  for each row execute function public.proteger_campos_aluno();

-- Anotações privadas da Gabriela (aluno não vê)
create table public.alunos_notas (
  aluno_id      uuid primary key references public.alunos(id) on delete cascade,
  texto         text not null default '',
  atualizado_em timestamptz not null default now()
);
create trigger trg_notas_atualizado before update on public.alunos_notas
  for each row execute function public.set_atualizado_em();

-- Aluno ativo? (usado nas policies)
create or replace function public.aluno_ativo()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.alunos a where a.id = auth.uid() and a.ativo);
$$;

-- ---------------------------------------------------------------------
-- 7. Contratações
-- ---------------------------------------------------------------------
create table public.contratacoes (
  id                uuid primary key default gen_random_uuid(),
  aluno_id          uuid not null references public.alunos(id) on delete cascade,
  convite_id        uuid references public.convites(id) on delete set null,
  tema_slug         text references public.temas(slug),
  tema_outro        text,
  encontros_total   smallint not null check (encontros_total > 0),
  valor             numeric(10,2) not null default 0,
  forma_pagamento   text not null default 'InfinitePay',
  pago_em           date,
  observacao        text,
  status            text not null default 'aguardando_agendamento'
                    check (status in ('aguardando_agendamento','em_andamento','concluida','cancelada')),
  prazo_agendamento date,
  concluida_em      timestamptz,
  criado_em         timestamptz not null default now()
);
create index contratacoes_aluno_idx on public.contratacoes (aluno_id);

-- ---------------------------------------------------------------------
-- 8. Agenda: disponibilidade, bloqueios e encontros
-- ---------------------------------------------------------------------
create table public.disponibilidade (
  id          uuid primary key default gen_random_uuid(),
  dia_semana  smallint not null check (dia_semana between 0 and 6),  -- 0 = domingo
  hora_inicio time not null,
  hora_fim    time not null,
  check (hora_fim > hora_inicio)
);

create table public.bloqueios (
  id        uuid primary key default gen_random_uuid(),
  inicio    timestamptz not null,
  fim       timestamptz not null,
  motivo    text,
  criado_em timestamptz not null default now(),
  check (fim > inicio)
);

create table public.encontros (
  id                  uuid primary key default gen_random_uuid(),
  contratacao_id      uuid not null references public.contratacoes(id) on delete cascade,
  aluno_id            uuid not null references public.alunos(id) on delete cascade,
  numero              smallint not null default 1,
  inicio              timestamptz not null,
  fim                 timestamptz not null,
  periodo             tstzrange generated always as (tstzrange(inicio, fim, '[)')) stored,
  status              text not null default 'agendado'
                      check (status in ('agendado','realizado','falta','cancelado')),
  link_reuniao        text,
  remarcacoes         smallint not null default 0,
  historico           jsonb not null default '[]'::jsonb,
  lembrete_enviado_em timestamptz,
  criado_por          text not null default 'admin' check (criado_por in ('admin','aluno')),
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now(),
  check (fim > inicio),
  constraint encontros_sem_conflito
    exclude using gist (periodo with &&) where (status in ('agendado','realizado'))
);
create index encontros_inicio_idx on public.encontros (inicio);
create index encontros_contratacao_idx on public.encontros (contratacao_id);
create trigger trg_encontros_atualizado before update on public.encontros
  for each row execute function public.set_atualizado_em();

-- Remarcação: conta, guarda histórico e zera o lembrete
create or replace function public.registrar_remarcacao()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.inicio is distinct from old.inicio and old.status = 'agendado' then
    new.remarcacoes := old.remarcacoes + 1;
    new.historico := old.historico || jsonb_build_object(
      'inicio_anterior', old.inicio, 'fim_anterior', old.fim, 'alterado_em', now());
    new.lembrete_enviado_em := null;
  end if;
  return new;
end $$;
create trigger trg_encontros_remarcacao before update on public.encontros
  for each row execute function public.registrar_remarcacao();

-- Status da contratação recalculado a partir dos encontros
create or replace function public.recalcular_contratacao(p_contratacao uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_total smallint; v_status text; v_agendados int; v_feitos int;
begin
  select c.encontros_total, c.status into v_total, v_status
    from public.contratacoes c where c.id = p_contratacao;
  if v_status is null or v_status = 'cancelada' then return; end if;

  select count(*) filter (where e.status = 'agendado'),
         count(*) filter (where e.status in ('realizado','falta'))
    into v_agendados, v_feitos
    from public.encontros e where e.contratacao_id = p_contratacao;

  update public.contratacoes c set
    status = case
      when v_agendados > 0      then 'em_andamento'
      when v_feitos >= v_total  then 'concluida'
      else 'aguardando_agendamento' end,
    concluida_em = case when v_agendados = 0 and v_feitos >= v_total
                        then coalesce(c.concluida_em, now()) else null end
  where c.id = p_contratacao;
end $$;

create or replace function public.trg_recalcular_contratacao()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op in ('UPDATE','DELETE') then
    perform public.recalcular_contratacao(old.contratacao_id);
  end if;
  if tg_op in ('INSERT','UPDATE') then
    perform public.recalcular_contratacao(new.contratacao_id);
  end if;
  return null;
end $$;
create trigger trg_encontros_contratacao after insert or update or delete on public.encontros
  for each row execute function public.trg_recalcular_contratacao();

-- Horários livres (para o aluno escolher) — respeita disponibilidade,
-- bloqueios, encontros existentes (+ intervalo), antecedência e janela.
create or replace function public.horarios_livres()
returns table (inicio timestamptz, fim timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare
  c public.configuracoes%rowtype;
  tz constant text := 'America/Sao_Paulo';
  hoje date;
begin
  if auth.uid() is null then return; end if;
  select * into c from public.configuracoes where id = 1;
  hoje := (now() at time zone tz)::date;

  return query
  with dias as (
    select d::date as dia from generate_series(hoje, hoje + c.janela_dias, interval '1 day') d
  ),
  faixas as (
    select (dias.dia + disp.hora_inicio) at time zone tz as f_ini,
           (dias.dia + disp.hora_fim)    at time zone tz as f_fim
    from dias
    join public.disponibilidade disp
      on disp.dia_semana = extract(dow from dias.dia)::int
  ),
  slots as (
    select s as s_ini, s + make_interval(mins => c.duracao_minutos) as s_fim
    from faixas,
         generate_series(f_ini, f_fim - make_interval(mins => c.duracao_minutos),
                         make_interval(mins => c.duracao_minutos + c.intervalo_minutos)) s
  )
  select slots.s_ini, slots.s_fim
  from slots
  where slots.s_ini >= now() + make_interval(hours => c.antecedencia_horas)
    and slots.s_ini <  now() + make_interval(days => c.janela_dias)
    and not exists (
      select 1 from public.bloqueios b
      where tstzrange(b.inicio, b.fim) && tstzrange(slots.s_ini, slots.s_fim))
    and not exists (
      select 1 from public.encontros e
      where e.status in ('agendado','realizado')
        and tstzrange(e.inicio - make_interval(mins => c.intervalo_minutos),
                      e.fim    + make_interval(mins => c.intervalo_minutos))
            && tstzrange(slots.s_ini, slots.s_fim))
  order by 1;
end $$;

-- Agendamento pelo aluno
create or replace function public.agendar_encontro(p_contratacao uuid, p_inicio timestamptz)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ct public.contratacoes%rowtype;
  v_dur int;
  v_usados int;
  v_id uuid;
begin
  if v_uid is null then raise exception 'Faça login para agendar.' using errcode = '28000'; end if;
  if not public.aluno_ativo() then raise exception 'Seu acesso está desativado.' using errcode = '42501'; end if;

  select * into v_ct from public.contratacoes where id = p_contratacao and aluno_id = v_uid for update;
  if not found then raise exception 'Mentoria não encontrada.' using errcode = 'P0002'; end if;
  if v_ct.status in ('cancelada','concluida') then
    raise exception 'Esta mentoria não aceita novos agendamentos.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.encontros e where e.contratacao_id = p_contratacao and e.status = 'agendado') then
    raise exception 'Você já tem um encontro agendado.' using errcode = 'P0001';
  end if;
  select count(*) into v_usados from public.encontros e
    where e.contratacao_id = p_contratacao and e.status in ('agendado','realizado','falta');
  if v_usados >= v_ct.encontros_total then
    raise exception 'Todos os encontros desta mentoria já foram usados.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.horarios_livres() h where h.inicio = p_inicio) then
    raise exception 'Esse horário não está mais disponível. Escolha outro.' using errcode = 'P0001';
  end if;

  select duracao_minutos into v_dur from public.configuracoes where id = 1;
  begin
    insert into public.encontros (contratacao_id, aluno_id, numero, inicio, fim, criado_por)
    values (p_contratacao, v_uid, v_usados + 1, p_inicio,
            p_inicio + make_interval(mins => v_dur), 'aluno')
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'Esse horário acabou de ser reservado. Escolha outro.' using errcode = 'P0001';
  end;
  return v_id;
end $$;

-- ---------------------------------------------------------------------
-- 9. Materiais e log de e-mails
-- ---------------------------------------------------------------------
create table public.materiais (
  id             uuid primary key default gen_random_uuid(),
  contratacao_id uuid not null references public.contratacoes(id) on delete cascade,
  encontro_id    uuid references public.encontros(id) on delete set null,
  titulo         text not null,
  arquivo_path   text not null unique,      -- caminho no bucket 'materiais'
  nome_arquivo   text not null,
  mime           text,
  tamanho_bytes  bigint,
  criado_em      timestamptz not null default now()
);
create index materiais_contratacao_idx on public.materiais (contratacao_id);

create table public.emails_log (
  id         uuid primary key default gen_random_uuid(),
  tipo       text not null,
  para       text not null,
  assunto    text,
  resend_id  text,
  status     text not null default 'enviado' check (status in ('enviado','agendado','falhou','cancelado')),
  erro       text,
  ref_tabela text,
  ref_id     uuid,
  criado_em  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 10. RLS
-- ---------------------------------------------------------------------
alter table public.perfis          enable row level security;
alter table public.configuracoes   enable row level security;
alter table public.formatos        enable row level security;
alter table public.temas           enable row level security;
alter table public.leads           enable row level security;
alter table public.convites        enable row level security;
alter table public.alunos          enable row level security;
alter table public.alunos_notas    enable row level security;
alter table public.contratacoes    enable row level security;
alter table public.disponibilidade enable row level security;
alter table public.bloqueios       enable row level security;
alter table public.encontros       enable row level security;
alter table public.materiais       enable row level security;
alter table public.emails_log      enable row level security;

-- Admin: tudo
create policy admin_all on public.perfis          for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.configuracoes   for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.formatos        for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.temas           for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.leads           for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.convites        for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.alunos          for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.alunos_notas    for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.contratacoes    for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.disponibilidade for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.bloqueios       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.encontros       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.materiais       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.emails_log      for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Público: catálogo
create policy publico_le on public.formatos for select to anon, authenticated using (ativo);
create policy publico_le on public.temas    for select to anon, authenticated using (ativo);

-- Aluno: os próprios dados
create policy proprio_le on public.perfis for select to authenticated using (id = auth.uid());

create policy proprio_le on public.alunos for select to authenticated using (id = auth.uid());
create policy proprio_edita on public.alunos for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy proprio_le on public.contratacoes for select to authenticated
  using (aluno_id = auth.uid() and public.aluno_ativo());

create policy proprio_le on public.encontros for select to authenticated
  using (aluno_id = auth.uid() and public.aluno_ativo());

create policy proprio_le on public.materiais for select to authenticated
  using (public.aluno_ativo() and exists (
    select 1 from public.contratacoes c
    where c.id = materiais.contratacao_id and c.aluno_id = auth.uid()));

-- Funções expostas
revoke all on function public.horarios_livres()                    from public, anon;
revoke all on function public.agendar_encontro(uuid, timestamptz)  from public, anon;
revoke all on function public.recalcular_contratacao(uuid)         from public, anon, authenticated;
grant execute on function public.horarios_livres()                   to authenticated;
grant execute on function public.agendar_encontro(uuid, timestamptz) to authenticated;
grant execute on function public.config_publica()                    to anon, authenticated;
grant execute on function public.is_admin()                          to anon, authenticated;

-- ---------------------------------------------------------------------
-- 11. Dados iniciais (catálogo do encarte)
-- ---------------------------------------------------------------------
insert into public.formatos (encontros, nome, valor, destaque, ordem) values
  (1, 'Mentoria individual',    150, false, 1),
  (2, 'Treinamento específico', 270, false, 2),
  (4, 'Pacote de mentoria',     500, true,  3);

insert into public.temas (slug, tipo, numero, titulo, resumo, conteudos, na_pratica, observacao, ordem) values
('abertura-legalizacao','modulo',1,'Abertura e legalização de empresas',
 'Do primeiro contato às etapas de formalização.',
 array['Como conduzir a conversa inicial e levantar as necessidades do cliente',
       'Natureza jurídica, porte empresarial e enquadramento tributário',
       'Escolha de CNAEs e análise das atividades',
       'Viabilidade, endereço, documentação e etapas de abertura',
       'Como elaborar orçamento e apresentar honorários',
       'Orientações ao cliente após a formalização'],
 'Aprenda a estruturar o atendimento, identificar o caminho adequado e explicar as etapas ao futuro empresário.', null, 1),
('mei-na-pratica','modulo',2,'MEI na prática',
 'Principais rotinas, obrigações e situações do MEI.',
 array['Abertura, formalização e orientações iniciais',
       'DAS mensal, DASN-SIMEI e controle do faturamento',
       'Emissão de notas fiscais e contratação de empregado',
       'Parcelamentos, débitos e regularização',
       'Quando ocorre o desenquadramento e como proceder',
       'Transição para ME e reflexos no Simples Nacional'],
 'Entenda a rotina do MEI e saiba orientar o cliente diante das obrigações e mudanças de enquadramento.', null, 2),
('simples-nacional','modulo',3,'Simples Nacional',
 'Conceitos, enquadramento e procedimentos selecionados.',
 array['Funcionamento do regime e diferenças entre comércio e serviços',
       'Anexos I, II, III, IV e V e aplicação do Fator R',
       'Alíquota efetiva e segregação de receitas',
       'PGDAS-D: apuração, conferência e transmissão',
       'Pró-labore, INSS e distribuição de lucros',
       'DEFIS, exclusão, impedimentos e regularização'],
 'Desenvolva raciocínio para analisar atividades, compreender anexos e acompanhar a apuração do Simples.', null, 3),
('departamento-pessoal','modulo',4,'Departamento Pessoal',
 'Temas específicos da rotina trabalhista, conforme a necessidade do aluno.',
 array['Admissão, documentação, registro e eventos do eSocial',
       'Folha de pagamento, adicionais, horas extras e descontos',
       'INSS, FGTS, IRRF e encargos',
       'Férias, terço constitucional e décimo terceiro',
       'Rescisão, aviso-prévio e verbas rescisórias',
       'FGTS Digital, DCTFWeb, fechamento e conferências'],
 'Explore etapas específicas do Departamento Pessoal e pratique os procedimentos definidos para o encontro.',
 'Para quem já atua no setor ou possui clientes com funcionários e deseja compreender a folha da admissão ao fechamento mensal, recomenda-se no mínimo 4 encontros.', 4),
('notas-fiscais','modulo',5,'Emissão de notas fiscais',
 'Orientação por operação e assunto, com exemplos práticos.',
 array['Diferenças entre NFS-e e NF-e',
       'Cadastro de clientes, tomadores e operações',
       'CFOP, CST, CSOSN, códigos de serviço e NBS',
       'Retenções e informações tributárias',
       'Cancelamento, substituição e correção de erros',
       'Cuidados na conferência antes da emissão'],
 'Ganhe mais segurança para orientar clientes e realizar emissões conforme a operação.', null, 5),
('escrituracao-contabil','modulo',6,'Escrituração contábil',
 'Fundamentos e procedimentos selecionados da escrituração na prática.',
 array['Débito, crédito e plano de contas',
       'Classificação de receitas, despesas, ativos e passivos',
       'Lançamentos contábeis e conciliação bancária',
       'Folha, fornecedores, clientes e movimentações financeiras',
       'Balancete, demonstrações e fechamento contábil'],
 'Compreenda a lógica dos lançamentos e desenvolva uma rotina de escrituração organizada.',
 'Para quem já atua no setor ou possui empresas, recomenda-se no mínimo 4 encontros (a depender do nível de conhecimento).', 6),
('atendimento-ao-cliente','complementar',null,'Atendimento ao cliente','Roteiro de conversa, levantamento de informações e orientação.','{}',null,null,7),
('honorarios-contabeis','complementar',null,'Honorários contábeis','Precificação, proposta comercial e apresentação dos serviços.','{}',null,null,8),
('regularizacao-de-empresas','complementar',null,'Regularização de empresas','Levantamento de pendências, débitos, parcelamentos e certidões.','{}',null,null,9),
('obrigacoes-acessorias','complementar',null,'Obrigações acessórias','Visão prática de DEFIS, DCTFWeb, EFD-Reinf, ECF e ECD.','{}',null,null,10),
('rotina-de-escritorio','complementar',null,'Rotina de escritório','Organização de documentos, prazos, processos e atendimento.','{}',null,null,11),
('irpf-na-pratica','complementar',null,'IRPF na prática','Documentos, preenchimento, transmissão e acompanhamento.','{}',null,null,12);

-- Disponibilidade de exemplo (P7) — a Gabriela ajusta no painel
insert into public.disponibilidade (dia_semana, hora_inicio, hora_fim) values
  (1,'19:00','22:00'),(2,'19:00','22:00'),(3,'19:00','22:00'),(4,'19:00','22:00'),(5,'19:00','22:00');
