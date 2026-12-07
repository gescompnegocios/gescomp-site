-- T-069 (decisão 2 e T-073): a data de nascimento é opcional e se baseia no consentimento (LGPD art. 7º, I).
-- O aluno pode retirá-lo quando quiser (art. 8º, §5º): esta função apaga SÓ a data de nascimento da própria ficha.
-- Funciona também com o acesso desativado (retirar consentimento não depende de a conta estar ativa) e nunca
-- bloqueia a conta. Devolve true se havia data e foi apagada, false se já estava vazia. Visitante não executa.
create function public.apagar_minha_data_nascimento()
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_linhas integer;
begin
  update public.alunos set data_nascimento = null
   where id = (select auth.uid()) and data_nascimento is not null;
  get diagnostics v_linhas = row_count;
  return v_linhas > 0;
end $$;
revoke all on function public.apagar_minha_data_nascimento() from public, anon, authenticated, service_role;
grant execute on function public.apagar_minha_data_nascimento() to authenticated;
