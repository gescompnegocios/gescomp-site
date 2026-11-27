-- Reserva por convite; senha e token original nunca são armazenados.
create table public.cadastro_tentativas (
  convite_id uuid primary key references public.convites(id) on delete cascade,
  tentativa uuid not null unique default gen_random_uuid(),
  email text not null
);
alter table public.cadastro_tentativas enable row level security;
revoke all on public.cadastro_tentativas from public, anon, authenticated, service_role;
grant select, insert on public.cadastro_tentativas to service_role;

create function public.reservar_cadastro(p_hash text, p_email text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_convite uuid; v_tentativa uuid; v_email text;
begin
  select id into v_convite from public.convites
    where token_hash = p_hash and status = 'ativo' and expira_em > now() for update;
  if v_convite is null then return null; end if;
  insert into public.cadastro_tentativas(convite_id,email)
    values (v_convite, lower(trim(p_email))) on conflict (convite_id) do nothing;
  select tentativa,email into v_tentativa,v_email from public.cadastro_tentativas where convite_id=v_convite;
  if v_email <> lower(trim(p_email)) then return null; end if;
  return v_tentativa;
end $$;
revoke all on function public.reservar_cadastro(text,text) from public, anon, authenticated;
grant execute on function public.reservar_cadastro(text,text) to service_role;

-- A leitura privilegiada verifica o marcador gravado pelo servidor no Auth.
create function public.localizar_cadastro(p_tentativa uuid)
returns uuid language sql security definer set search_path = '' as $$
  select u.id from auth.users u
  join public.cadastro_tentativas t on t.tentativa = p_tentativa
  where u.raw_app_meta_data->>'cadastro_tentativa' = t.tentativa::text
    and lower(u.email) = t.email
  limit 1
$$;
revoke all on function public.localizar_cadastro(uuid) from public, anon, authenticated;
grant execute on function public.localizar_cadastro(uuid) to service_role;
