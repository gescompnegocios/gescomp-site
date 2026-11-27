import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tratarLembretes } from './manipulador.ts'
import type { Dependencias, Encontro } from './manipulador.ts'

test('segredo, repetição, remarcação e falha de envio', async () => {
  let e: Encontro = {
    id: 'id',
    inicio: '2026-11-28T12:00:00Z',
    remarcacoes: 0,
    aluno_id: 'a',
    contratacao_id: 'c',
    link_reuniao: null,
  }
  let enviado = false
  let falhar = false
  let versaoAtual = true
  let leituras = 0
  const chaves: string[] = []
  const logs: string[] = []
  const corpos: string[] = []
  const deps: Dependencias = {
    identidade: { nome: 'Marca de teste', razaoSocial: 'Empresa de teste Ltda', cnpj: '12.345.678/0001-90' },
    agora: () => new Date('2026-11-27T12:00:00Z'),
    listar: async (de, ate) => (!enviado && e.inicio >= de && e.inicio <= ate ? [e] : []),
    dados: async () => ({
      email: 'aluno@example.com',
      tema: 'Gestão',
      whatsapp: '5511999999999',
      link: null,
    }),
    aindaPendente: async () => versaoAtual,
    marcar: async () => {
      enviado = true
      return true
    },
    resend: {
      config: { apiKey: 'fake', from: 'ensina@example.com' },
      registrarLog: async (l) => {
        logs.push(l.status)
      },
      fetch: async (_url, init) => {
        chaves.push(init.headers['Idempotency-Key'] ?? '')
        corpos.push(JSON.parse(init.body).text)
        return {
          ok: !falhar,
          status: falhar ? 500 : 200,
          text: async () => (falhar ? '{}' : '{"id":"fake"}'),
        }
      },
    },
  }
  const chamada = (segredo?: string, method = 'POST') =>
    tratarLembretes(
      new Request('https://example.com', {
        method,
        headers: segredo ? { 'x-cron-secret': segredo } : {},
      }),
      'segredo',
      () => {
        leituras++
        return deps
      },
    )
  assert.equal((await chamada()).status, 401)
  assert.equal((await chamada('errado')).status, 401)
  assert.equal((await chamada('segredo', 'GET')).status, 405)
  assert.equal(leituras, 0)
  versaoAtual = false
  assert.equal((await chamada('segredo')).status, 200)
  assert.equal(chaves.length, 0)
  versaoAtual = true
  assert.equal((await chamada('segredo')).status, 200)
  assert.equal((await chamada('segredo')).status, 200)
  assert.equal(chaves.length, 1)
  assert.match(corpos[0]!, /Marca de teste · Empresa de teste Ltda · CNPJ 12\.345\.678\/0001-90/)
  enviado = false
  e = { ...e, remarcacoes: 1 }
  falhar = true
  assert.equal((await chamada('segredo')).status, 500)
  assert.equal(enviado, false)
  falhar = false
  assert.equal((await chamada('segredo')).status, 200)
  assert.equal(chaves[1], chaves[2])
  assert.notEqual(chaves[0], chaves[1])
  assert.deepEqual(logs, ['enviado', 'falhou', 'enviado'])
})
