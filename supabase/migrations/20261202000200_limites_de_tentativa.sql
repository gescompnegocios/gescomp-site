-- Auditoria de 01/12/2026 (Q-023): limite de tentativas compartilhado e durável para as funções
-- anônimas (convite-validar e cadastro-concluir). Antes era em memória por instância e zerava a cada
-- instância nova. A chave é o hash do IP com sal (nenhum dado pessoal é guardado).
create table public.limites_de_tentativa (
  id    uuid primary key default gen_random_uuid(),
  chave text not null check (length(chave) between 16 and 200),
  em    timestamptz not null default now()
);
create index limites_de_tentativa_chave_em on public.limites_de_tentativa (chave, em);
alter table public.limites_de_tentativa enable row level security;
revoke all on public.limites_de_tentativa from public, anon, authenticated;

create function public.tentativas_contar(p_chave text, p_desde timestamptz)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.limites_de_tentativa where chave = p_chave and em >= p_desde;
$$;

create function public.tentativas_registrar(p_chave text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Mantém a tabela pequena: entradas com mais de um dia não contam para nenhuma janela.
  delete from public.limites_de_tentativa where chave = p_chave and em < now() - interval '1 day';
  insert into public.limites_de_tentativa (chave) values (p_chave);
end $$;

revoke all on function public.tentativas_contar(text, timestamptz) from public, anon, authenticated;
revoke all on function public.tentativas_registrar(text) from public, anon, authenticated;
grant execute on function public.tentativas_contar(text, timestamptz) to service_role;
grant execute on function public.tentativas_registrar(text) to service_role;
