-- Limite de tentativas durável (auditoria de 01/12/2026). Banco descartável, após stubs e migrações.
begin;
set local role service_role;
do $$
begin
  perform public.tentativas_registrar('hash-ip-aaaaaaaaaaaaaaaa');
  perform public.tentativas_registrar('hash-ip-aaaaaaaaaaaaaaaa');
  perform public.tentativas_registrar('hash-ip-bbbbbbbbbbbbbbbb');
  if public.tentativas_contar('hash-ip-aaaaaaaaaaaaaaaa', now() - interval '1 hour') <> 2 then
    raise exception 'O servidor deve contar as duas tentativas da mesma chave.';
  end if;
  if public.tentativas_contar('hash-ip-aaaaaaaaaaaaaaaa', now() + interval '1 hour') <> 0 then
    raise exception 'Tentativas fora da janela não podem contar.';
  end if;
  begin
    perform public.tentativas_registrar('curta');
    raise exception 'Chave curta demais foi aceita.';
  exception when check_violation then null;
  end;
end $$;
reset role;
-- Entradas com mais de um dia são apagadas no próximo registro da mesma chave.
update public.limites_de_tentativa set em = now() - interval '2 days' where chave = 'hash-ip-aaaaaaaaaaaaaaaa';
set local role service_role;
select public.tentativas_registrar('hash-ip-aaaaaaaaaaaaaaaa');
reset role;
do $$ begin
  if (select count(*) from public.limites_de_tentativa where chave = 'hash-ip-aaaaaaaaaaaaaaaa') <> 1 then
    raise exception 'Entradas antigas deveriam ter sido apagadas.';
  end if;
end $$;
rollback;
