const endpoint = 'https://mbeeksbnnabszuqzbyvu.supabase.co/functions/v1/lembretes';

export default {
  async scheduled(_event, env) {
    if (!/^[a-f0-9]{64}$/u.test(env.CRON_SECRET ?? '')) throw new Error('scheduler_missing_secret');
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'x-cron-secret': env.CRON_SECRET },
      redirect: 'error',
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) throw new Error('ensina_reminders_http_' + response.status);
    const report = await response.json();
    if (!Number.isSafeInteger(report.encontrados) || report.falhas !== 0)
      throw new Error('ensina_reminders_unexpected_report');
    console.log(JSON.stringify({ event: 'ensina_reminders_ok', encontros: report.encontrados }));
  },
};
