-- Expõe à Data API somente as tabelas e operações usadas pelo Ensina.
-- O projeto GESCOMP mantém os privilégios padrão restritos.
revoke all on table
  public.perfis, public.configuracoes, public.formatos, public.temas,
  public.leads, public.convites, public.alunos, public.alunos_notas,
  public.contratacoes, public.disponibilidade, public.bloqueios,
  public.encontros, public.materiais, public.emails_log
from public, anon, authenticated, service_role;

grant select on public.formatos, public.temas to anon;
grant select, insert, update, delete on table
  public.perfis, public.configuracoes, public.formatos, public.temas,
  public.leads, public.convites, public.alunos, public.alunos_notas,
  public.contratacoes, public.disponibilidade, public.bloqueios,
  public.encontros, public.materiais, public.emails_log
to authenticated, service_role;

revoke execute on function
  public.config_publica(), public.is_admin(), public.aluno_ativo(),
  public.gerar_codigo_lead(), public.horarios_livres(),
  public.agendar_encontro(uuid, timestamptz), public.recalcular_contratacao(uuid),
  public.set_atualizado_em(), public.proteger_campos_aluno(),
  public.registrar_remarcacao(), public.trg_recalcular_contratacao()
from public, anon, authenticated, service_role;

grant execute on function public.config_publica() to anon, authenticated, service_role;
grant execute on function
  public.is_admin(), public.aluno_ativo(), public.gerar_codigo_lead(),
  public.horarios_livres(), public.agendar_encontro(uuid, timestamptz)
to authenticated, service_role;

-- Reabre o namespace com os privilégios por objeto já restritos acima.
grant usage on schema public to anon, authenticated;
