-- Auditoria 01/12/2026 (frente banco).
-- 1) Conta inativa perde também a edição do próprio cadastro. A leitura continua,
--    para a interface poder informar "acesso desativado". O trigger
--    proteger_campos_aluno segue impedindo o aluno de mudar ativo, e-mail e aceites.
drop policy proprio_edita on public.alunos;
create policy proprio_edita on public.alunos for update to authenticated
  using (id = auth.uid() and ativo)
  with check (id = auth.uid() and ativo);

-- 2) Links que chegam a e-mails e telas só podem ser https (bloqueia javascript:, data: etc.).
--    NOT VALID: não reprova linhas antigas da homologação, mas vale para toda escrita nova.
alter table public.encontros
  add constraint encontros_link_reuniao_https
  check (link_reuniao is null or link_reuniao ~ '^https://[^[:space:]]+$') not valid;
alter table public.configuracoes
  add constraint config_zoom_link_padrao_https
  check (zoom_link_padrao is null or zoom_link_padrao ~ '^https://[^[:space:]]+$') not valid;
