-- NÃO APLICADO. Aplicar só com prazos definidos e autorização do Sr. Rafael.
-- Antes: a cliente decide os prazos (juridico/politicas/retencao-e-descarte.md) e eles são gravados em
-- public.configuracoes (retencao_*_dias; NULL = categoria desligada). Com tudo NULL a função não altera nada.
-- Roda todo dia às 06:30 UTC (03:30 em Brasília), como o dono do job (postgres), sem segredos.
-- O mesmo nome atualiza o job existente. Para desligar: select cron.unschedule('gescomp-ensina-retencao');
select cron.schedule('gescomp-ensina-retencao', '30 6 * * *', $cron$
  select public.limpar_dados_vencidos();
$cron$);
