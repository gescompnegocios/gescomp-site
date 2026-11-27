-- Executar somente em banco de teste descartável, depois das migrações.
BEGIN;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000191'),('00000000-0000-4000-8000-000000000192');
insert into public.perfis(id,papel) values ('00000000-0000-4000-8000-000000000191','admin'),('00000000-0000-4000-8000-000000000192','aluno');
insert into public.alunos(id,nome,email,whatsapp) values ('00000000-0000-4000-8000-000000000192','Teste','a@example.test','1');
insert into public.contratacoes(id,aluno_id,encontros_total) values ('00000000-0000-4000-8000-000000001191','00000000-0000-4000-8000-000000000192',2);
update public.configuracoes set antecedencia_horas=0, janela_dias=7, intervalo_minutos=15;
insert into public.disponibilidade(dia_semana,hora_inicio,hora_fim) select n,'00:00','23:59' from generate_series(0,6) n;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000191',false);
do $$ declare t timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo' + interval '2 days 10 hours'; e uuid; begin
 e := public.agendar_encontro_admin('00000000-0000-4000-8000-000000001191',t);
 if not exists(select 1 from public.encontros where id=e and criado_por='admin' and numero=1) then raise exception 'agendamento incorreto'; end if;
 begin perform public.agendar_encontro_admin('00000000-0000-4000-8000-000000001191',t+interval '3 hours'); raise exception 'pacote nao bloqueado'; exception when sqlstate 'P0001' then null; end;
 perform public.remarcar_encontro_admin(e,t+interval '2 hours');
 if not exists(select 1 from public.encontros where id=e and fim-inicio=interval '90 minutes' and remarcacoes=1 and jsonb_array_length(historico)=1) then raise exception 'movimento incorreto'; end if;
 update public.encontros set lembrete_enviado_em=now() where id=e;
 perform public.remarcar_encontro_admin(e,t+interval '2 hours',t+interval '4 hours');
 if not exists(select 1 from public.encontros where id=e and fim-inicio=interval '2 hours' and remarcacoes=2 and jsonb_array_length(historico)=2 and lembrete_enviado_em is null) then raise exception 'redimensionamento incorreto'; end if;
 begin insert into public.bloqueios(inicio,fim) values(t+interval '2 hours',t+interval '3 hours'); raise exception 'bloqueio sobre encontro aceito'; exception when sqlstate 'P0001' then if sqlerrm = 'bloqueio sobre encontro aceito' then raise; end if; end;
 insert into public.bloqueios(inicio,fim) values(t+interval '5 hours',t+interval '6 hours');
 begin perform public.remarcar_encontro_admin(e,t+interval '5 hours'); raise exception 'bloqueio nao respeitado'; exception when sqlstate 'P0001' then null; end;
 begin perform public.remarcar_encontro_admin(e,t+interval '3 hours',t+interval '3 hours 5 minutes'); raise exception 'duracao invalida aceita'; exception when sqlstate '22023' then null; end;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000192',false);
 begin perform public.remarcar_encontro_admin(e,t); raise exception 'aluno autorizado'; exception when insufficient_privilege then null; end;
 if not has_function_privilege('authenticated','public.agendar_encontro_admin(uuid,timestamp with time zone)','EXECUTE') or not has_function_privilege('authenticated','public.remarcar_encontro_admin(uuid,timestamp with time zone,timestamp with time zone)','EXECUTE') or has_function_privilege('authenticated','public.agendar_encontro_aluno_interno(uuid,timestamp with time zone)','EXECUTE') then raise exception 'Privilégios incorretos'; end if;
 if has_function_privilege('public','public.agendar_encontro_admin(uuid,timestamp with time zone)','EXECUTE') or has_function_privilege('public','public.remarcar_encontro_admin(uuid,timestamp with time zone,timestamp with time zone)','EXECUTE') then raise exception 'PUBLIC autorizado'; end if;
 if has_function_privilege('anon','public.agendar_encontro_admin(uuid,timestamp with time zone)','EXECUTE') or has_function_privilege('anon','public.remarcar_encontro_admin(uuid,timestamp with time zone,timestamp with time zone)','EXECUTE') then raise exception 'anon autorizado'; end if;
end $$;

-- Verifica permissões efetivas e os gatilhos com o papel autenticado.
do $$ begin
  if has_table_privilege('authenticated','public.encontros','INSERT') or has_table_privilege('authenticated','public.encontros','UPDATE') or has_table_privilege('authenticated','public.encontros','DELETE') then raise exception 'Privilégio de tabela excessivo'; end if;
  if not has_column_privilege('authenticated','public.encontros','status','UPDATE') or not has_column_privilege('authenticated','public.encontros','link_reuniao','UPDATE') or has_column_privilege('authenticated','public.encontros','inicio','UPDATE') or has_column_privilege('authenticated','public.encontros','fim','UPDATE') then raise exception 'Privilégio de coluna incorreto'; end if;
  if not has_table_privilege('service_role','public.encontros','INSERT,UPDATE,DELETE') or not has_function_privilege('service_role','public.agendar_encontro(uuid,timestamp with time zone)','EXECUTE') then raise exception 'Privilégios service_role alterados'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000191',true);
update public.encontros set status='realizado', link_reuniao='https://example.test' where contratacao_id='00000000-0000-4000-8000-000000001191';
do $$ begin
  if not exists(select 1 from public.encontros where contratacao_id='00000000-0000-4000-8000-000000001191' and status='realizado' and link_reuniao='https://example.test') then raise exception 'Atualização admin falhou'; end if;
  if not exists(select 1 from public.contratacoes where id='00000000-0000-4000-8000-000000001191' and status='aguardando_agendamento') then raise exception 'Gatilho de contratação falhou'; end if;
end $$;
do $$ begin
  begin
    update public.encontros set status='agendado' where contratacao_id='00000000-0000-4000-8000-000000001191';
    raise exception 'Reativação aceita';
  exception when sqlstate 'P0001' then
    if sqlerrm = 'Reativação aceita' then raise; end if;
  end;
end $$;
update public.encontros set status='falta', link_reuniao='https://example.test/novo' where contratacao_id='00000000-0000-4000-8000-000000001191';
do $$ begin
  if not exists(select 1 from public.encontros where contratacao_id='00000000-0000-4000-8000-000000001191' and status='falta' and link_reuniao='https://example.test/novo') then raise exception 'Marcação ou link falhou'; end if;
end $$;
reset role;
ROLLBACK;
