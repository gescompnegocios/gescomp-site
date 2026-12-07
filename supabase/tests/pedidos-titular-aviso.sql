-- T-071: titular_pedido_registrar diz se o pedido é novo ou repetição (aviso só no novo) e devolve o prazo. Sem dado da pessoa.
begin;
do $$ begin
  if has_function_privilege('anon', 'public.titular_pedido_registrar(text,text,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.titular_pedido_registrar(text,text,text,text)', 'execute') then
    raise exception 'registrar executável pelo navegador'; end if;
  if not has_function_privilege('service_role', 'public.titular_pedido_registrar(text,text,text,text)', 'execute') then
    raise exception 'service_role sem EXECUTE'; end if;
end $$;

set local role anon;
do $$ begin
  begin perform public.titular_pedido_registrar('Maria Souza', 'maria@example.test', 'correcao'); raise exception 'anon registrou';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role service_role;
do $$ declare a jsonb; b jsonb; c jsonb; begin
  a := public.titular_pedido_registrar('Maria Souza', 'maria@example.test', 'correcao', null);
  if (a ->> 'novo')::boolean is not true then raise exception 'primeiro pedido deveria ser novo'; end if;
  if (a ->> 'protocolo') !~ '^[0-9A-F]{8}$' then raise exception 'protocolo inválido'; end if;
  if (a ->> 'prazo_em')::timestamptz <> (a ->> 'criado_em')::timestamptz + interval '15 days' then raise exception 'prazo diferente de 15 dias'; end if;
  if a ?| array['nome', 'email', 'descricao'] then raise exception 'resposta com dado da pessoa'; end if;
  b := public.titular_pedido_registrar('Maria Souza', 'MARIA@example.test', 'correcao', 'de novo');
  if (b ->> 'novo')::boolean is not false or b ->> 'protocolo' <> a ->> 'protocolo' then raise exception 'repetição deveria devolver o mesmo protocolo, sem ser novo'; end if;
  if b ->> 'prazo_em' <> a ->> 'prazo_em' then raise exception 'repetição mudou o prazo'; end if;
  c := public.titular_pedido_registrar('Maria Souza', 'maria@example.test', 'exclusao');
  if (c ->> 'novo')::boolean is not true or c ->> 'protocolo' = a ->> 'protocolo' then raise exception 'outro tipo deveria ser pedido novo'; end if;
  -- o atalho antigo continua devolvendo só o protocolo (e a repetição dele também vale)
  if public.titular_pedido_criar('Maria Souza', 'maria@example.test', 'correcao') <> a ->> 'protocolo' then raise exception 'criar mudou de comportamento'; end if;
  begin perform public.titular_pedido_registrar('Maria Souza', 'sem-arroba', 'outro'); raise exception 'e-mail inválido aceito';
  exception when check_violation then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.pedidos_titular) <> 2 then raise exception 'esperava 2 pedidos'; end if;
end $$;
rollback;
