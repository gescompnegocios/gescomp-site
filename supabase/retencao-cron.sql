-- NÃO APLICADO. Prazos definidos em 07/12; aplicar no banco real só com autorização do Sr. Rafael.
-- Os prazos (T-069) já estão em public.configuracoes (retencao_*_dias; NULL = categoria desligada): tentativas de
-- cadastro 30 dias, e-mails enviados 365 (anonimiza), interessados que não viraram aluno 365, hash de IP 365 e
-- pedidos do titular encerrados 1825 (5 anos). Enquanto este agendamento não for aplicado, nada é apagado.
-- Roda todo dia às 06:30 UTC (03:30 em Brasília), como o dono do job (postgres), sem segredos.
-- O mesmo nome atualiza o job existente. Para desligar: select cron.unschedule('gescomp-ensina-retencao');
select cron.schedule('gescomp-ensina-retencao', '30 6 * * *', $cron$
  select public.limpar_dados_vencidos();
$cron$);
