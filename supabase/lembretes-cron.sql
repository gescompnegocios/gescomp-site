-- Executar somente após aprovação, extensões e segredos do Vault configurados.
-- O mesmo nome atualiza o job existente para a mesma função de banco, sem armazenar segredos no SQL.
select cron.schedule('gescomp-ensina-lembretes', '5 * * * *', $cron$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/lembretes',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb
  );
$cron$);
