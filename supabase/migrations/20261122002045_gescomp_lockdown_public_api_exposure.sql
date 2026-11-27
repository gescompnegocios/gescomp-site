-- GESCOMP: bloquear exposição acidental do schema público.
-- A aplicação ainda não tem tabelas, funções, usuários nem buckets.
-- Novos endpoints exigirão concessão explícita de USAGE no schema
-- e privilégios por objeto, além de políticas RLS aprovadas.
REVOKE USAGE, CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;

-- Defesa em profundidade para qualquer objeto público já existente.
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
