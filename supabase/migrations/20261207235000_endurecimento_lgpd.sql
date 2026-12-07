-- T-063 (revisão de segurança da adequação LGPD): fecha uma corrida entre o pedido de exclusão com crédito e o agendamento.
--
-- Problema: agendar_encontro confere "há pedido de exclusão aberto?" ANTES de travar a contratação. Se o aluno agenda e
-- pede a exclusão ao mesmo tempo, o pedido pode ser gravado (e o valor a devolver calculado sobre o crédito inteiro)
-- no intervalo entre a conferência e a trava, e o encontro entra depois. O crédito devolvido ou renunciado seria usado.
-- Correção: a mesma conferência passa a valer também NA GRAVAÇÃO do encontro (depois da trava da contratação, que o
-- pedido também pega). Quem chega primeiro vence: se o encontro entra antes, o pedido é recusado ('encontro_agendado');
-- se o pedido entra antes, o encontro é recusado com a mesma mensagem de agendar_encontro.
-- Só vale para encontro criado pelo aluno (criado_por = 'aluno'); a administradora segue podendo mexer na agenda.
create function public.encontros_sem_pedido_de_exclusao()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.criado_por = 'aluno' and exists (
       select 1 from public.exclusoes_conta_pendentes q where q.aluno_id = new.aluno_id and q.concluida_em is null) then
    raise exception 'Você pediu a exclusão da conta. Enquanto o pedido está em análise, não é possível marcar novos encontros.'
      using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.encontros_sem_pedido_de_exclusao() from public, anon, authenticated, service_role;
create trigger encontros_sem_pedido_de_exclusao before insert on public.encontros
  for each row execute function public.encontros_sem_pedido_de_exclusao();
