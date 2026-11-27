begin;
insert into public.leads(id,codigo,nome,whatsapp,status) values ('00000000-0000-0000-0000-000000000201','GE-TEST','Teste','5579999999999','convite_enviado');
insert into public.convites(id,lead_id,token_hash,encontros_total,expira_em) values ('00000000-0000-0000-0000-000000000301','00000000-0000-0000-0000-000000000201',repeat('a',64),1,now()+interval '1 day');
do $$ declare a uuid; b uuid; begin
 if has_function_privilege('anon','public.localizar_cadastro(uuid)','execute') or has_function_privilege('authenticated','public.reservar_cadastro(text,text)','execute') then raise exception 'permissão pública'; end if;
 a := public.reservar_cadastro(repeat('a',64),'Pessoa@Example.Test');
 b := public.reservar_cadastro(repeat('a',64),'pessoa@example.test');
 if a is null or a <> b then raise exception 'reserva não idempotente'; end if;
 if public.reservar_cadastro(repeat('a',64),'outra@example.test') is not null then raise exception 'e-mail divergente aceito'; end if;
 insert into auth.users(id,email,raw_app_meta_data) values ('00000000-0000-0000-0000-000000000101','pessoa@example.test',jsonb_build_object('cadastro_tentativa',a::text));
 if public.localizar_cadastro(a) <> '00000000-0000-0000-0000-000000000101'::uuid then raise exception 'marcador não recuperado'; end if;
end $$;
insert into public.convites(id,lead_id,token_hash,encontros_total,expira_em,status) values ('00000000-0000-0000-0000-000000000302','00000000-0000-0000-0000-000000000201',repeat('b',64),1,now()+interval '1 day','usado');
set local role service_role;
do $$ declare a uuid; begin
  a := public.reservar_cadastro(repeat('a',64),'pessoa@example.test');
  if a is null or public.localizar_cadastro(a) <> '00000000-0000-0000-0000-000000000101'::uuid then raise exception 'service_role não recuperou conta'; end if;
  if public.reservar_cadastro(repeat('a',64),'outro@example.test') is not null then raise exception 'service_role aceitou outro e-mail'; end if;
  if public.reservar_cadastro(repeat('b',64),'pessoa@example.test') is not null then raise exception 'reserva criada para convite usado'; end if;
end $$;
rollback;
