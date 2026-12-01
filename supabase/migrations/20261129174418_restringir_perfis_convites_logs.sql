-- O navegador le perfis/convites e o resumo de e-mails. A escrita pertence
-- ao cadastro e aos handlers privilegiados, nao a qualquer sessao do painel.
revoke insert, update, delete on table public.perfis from authenticated;
revoke select, insert, update, delete on table public.convites, public.emails_log from authenticated;

grant select (id, lead_id, status, expira_em, criado_em, tema_slug, tema_outro,
              encontros_total, valor, forma_pagamento, pago_em)
  on public.convites to authenticated;

grant select (id, tipo, assunto, status, criado_em)
  on public.emails_log to authenticated;
