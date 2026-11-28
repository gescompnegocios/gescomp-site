import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tratarBoasVindas } from './manipulador.ts'

const id = '00000000-0000-4000-8000-000000000001'
const tentativa = '00000000-0000-4000-8000-000000000002'
const pedido = (body: unknown = { aluno_id: id, tentativa_id: tentativa }) =>
  new Request('https://example.test', {
    method: 'POST',
    headers: { authorization: 'Bearer token' },
    body: JSON.stringify(body),
  })
function deps() {
  const chamadas: { body: string; chave: string }[] = []
  return {
    chamadas,
    publicSiteUrl: 'https://example.test',
    auth: { obterUsuario: async () => ({ id }), obterPapel: async () => 'admin' as const },
    buscar: async () => ({
      nome: 'Maria Teste',
      email: 'maria@example.test',
      ativo: true,
      contratoId: id,
      tema: 'Tema',
      encontros: 1,
      prazo: '2026-12-01',
      whatsapp: '5579999999999',
    }),
    configPublica: async (): Promise<unknown> => null,
    resend: {
      config: { apiKey: 'fake', from: 'x@example.test' },
      registrarLog: async () => {},
      fetch: async (_url: string, init: { body: string; headers: Record<string, string> }) => {
        const chave = init.headers['Idempotency-Key']
        assert.ok(chave)
        chamadas.push({ body: init.body, chave })
        return { ok: true, status: 200, text: async () => '{"id":"simulado"}' }
      },
    },
  }
}
test('admin envia ao endereço cadastrado com chave estável por aluno e tentativa', async () => {
  const d = deps()
  const r = await tratarBoasVindas(
    pedido({ aluno_id: id, tentativa_id: tentativa, email: 'outro@example.test' }),
    d,
  )
  assert.equal(r.status, 200)
  assert.deepEqual(await r.json(), { ok: true })
  const [chamada] = d.chamadas
  assert.ok(chamada)
  assert.deepEqual(JSON.parse(chamada.body).to, ['maria@example.test'])
  assert.equal(chamada.chave, `boas_vindas_manual/${id}/${tentativa}`)
})
test('recusa aluno, identificador inválido e aluno inativo sem enviar', async () => {
  const d = deps()
  d.auth.obterPapel = async () => 'aluno' as never
  assert.equal((await tratarBoasVindas(pedido(), d)).status, 403)
  const e = deps()
  assert.equal(
    (await tratarBoasVindas(pedido({ aluno_id: 'x', tentativa_id: tentativa }), e)).status,
    400,
  )
  const f = deps()
  const buscar = f.buscar
  f.buscar = async () => ({ ...(await buscar()), ativo: false })
  assert.equal((await tratarBoasVindas(pedido(), f)).status, 404)
  assert.equal(d.chamadas.length + e.chamadas.length + f.chamadas.length, 0)
})
test('falha do provedor não é apresentada como sucesso', async () => {
  const d = deps()
  d.resend.fetch = async () => ({ ok: false, status: 500, text: async () => 'erro' })
  const r = await tratarBoasVindas(pedido(), d)
  assert.equal(r.status, 502)
  assert.deepEqual(await r.json(), { erro: 'Não foi possível enviar as boas-vindas.' })
})

test('uses the complete identity from config_publica when sending E1', async () => {
  const d = deps()
  d.configPublica = async () => ({
    empresa: { nome: 'Brand <Test>', razao_social: 'Legal & Co', cnpj: '11.222.333/0001-30' },
  })
  const r = await tratarBoasVindas(pedido(), d)
  assert.equal(r.status, 200)
  const body = JSON.parse(d.chamadas[0]!.body)
  assert.match(body.html, /Brand &lt;Test&gt; .* Legal &amp; Co .* CNPJ 11\.222\.333\/0001-30/)
  assert.match(body.text, /Brand <Test> .* Legal & Co .* CNPJ 11\.222\.333\/0001-30/)
})

test('falls back atomically when config_publica fails', async () => {
  const d = deps()
  d.configPublica = async () => { throw new Error('offline') }
  const r = await tratarBoasVindas(pedido(), d)
  assert.equal(r.status, 200)
  const body = JSON.parse(d.chamadas[0]!.body)
  assert.match(body.text, /GESCOMP Ensina \u00b7 D\u00favidas/)
  assert.doesNotMatch(body.text, /CNPJ/)
  assert.doesNotMatch(body.text, /Brand <Test>|Legal & Co/)
})
