import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

const key = 'a'.repeat(64);
test('refuses missing secret without contacting Supabase', async (t) => {
  const spy = t.mock.method(globalThis, 'fetch', async () => { throw new Error('did not expect fetch'); });
  await assert.rejects(worker.scheduled({}, {}), /scheduler_missing_secret/u);
  assert.equal(spy.mock.callCount(), 0);
});
test('sends only the dedicated secret to the expected endpoint', async (t) => {
  const spy = t.mock.method(globalThis, 'fetch', async () => Response.json({ encontrados: 1, falhas: 0 }));
  await worker.scheduled({}, { CRON_SECRET: key });
  const [url, request] = spy.mock.calls[0].arguments;
  assert.equal(url, 'https://mbeeksbnnabszuqzbyvu.supabase.co/functions/v1/lembretes');
  assert.equal(request.method, 'POST');
  assert.equal(request.redirect, 'error');
  assert.deepEqual(request.headers, { 'x-cron-secret': key });
  assert.equal(worker.fetch, undefined);
});
test('fails on an unsuccessful response or malformed report', async (t) => {
  const spy = t.mock.method(globalThis, 'fetch', async () => new Response(null, {status: 500}));
  await assert.rejects(worker.scheduled({}, {CRON_SECRET: key}), /ensina_reminders_http_500/u);
  spy.mock.mockImplementation(async () => Response.json({ encontrados: 1, falhas: 1 }));
  await assert.rejects(worker.scheduled({}, {CRON_SECRET: key}), /ensina_reminders_unexpected_report/u);
});
