-- Mantém os formatos numéricos que a regra anterior já aceitava.
-- A Receita permite letras nas primeiras 12 posições; os dois DVs continuam numéricos.
alter table public.configuracoes
  drop constraint config_empresa_cnpj_formato,
  add constraint config_empresa_cnpj_formato check (
    empresa_cnpj is null
    or empresa_cnpj collate "C" ~ '^[0-9]{2}\.?[0-9]{3}\.?[0-9]{3}/?[0-9]{4}-?[0-9]{2}$'
    or empresa_cnpj collate "C" ~* '^([A-Z0-9]{12}[0-9]{2}|[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}/[A-Z0-9]{4}-[0-9]{2})$'
  );
