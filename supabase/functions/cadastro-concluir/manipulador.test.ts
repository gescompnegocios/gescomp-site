import assert from 'node:assert/strict'
import { it } from 'node:test'
import { tratarCadastro } from './manipulador.ts'
const dados = {
  token: 'a'.repeat(43),
  nome: 'Maria Silva',
  email: 'maria@example.test',
  whatsapp: '5579999999999',
  senha: 'senha123',
  aceite_regras: true,
  aceite_privacidade: true,
  declaracao_maioridade: true,
}
const dep = {
  publicSiteUrl: 'https://ensina.test',
  agora: () => new Date('2026-12-07T15:00:00Z'),
  processar: async () => ({ estado: 'concluido' as const, emailEnviado: true }),
}
function pedido(corpo: unknown, origin = 'https://ensina.test') {
  return new Request('https://local.test', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin },
    body: JSON.stringify(corpo),
  })
}
it('recusa origem externa e dados sem aceites', async () => {
  assert.equal((await tratarCadastro(pedido(dados, 'https://exemplo.test'), dep)).status, 403)
  assert.equal((await tratarCadastro(pedido({ ...dados, aceite_regras: false }), dep)).status, 400)
})
it('sem a declaração de maioridade ou com data de menor de 18: 400 e não processa (T-052)', async () => {
  let chamadas = 0
  const contando = { ...dep, processar: async () => (chamadas++, { estado: 'concluido' as const, emailEnviado: true }) }
  const sem = await tratarCadastro(pedido({ ...dados, declaracao_maioridade: false }), contando)
  assert.equal(sem.status, 400)
  assert.match(((await sem.json()) as { erro: string }).erro, /18 anos ou mais/)
  const menor = await tratarCadastro(pedido({ ...dados, data_nascimento: '2009-01-01' }), contando)
  assert.equal(menor.status, 400)
  assert.match(((await menor.json()) as { erro: string }).erro, /maiores de 18 anos/)
  assert.equal(chamadas, 0)
  const ok = await tratarCadastro(pedido({ ...dados, data_nascimento: '2000-01-01' }), contando)
  assert.equal(ok.status, 200)
  assert.equal(chamadas, 1)
})
it('retorna o estado do processamento sem expor senha', async () => {
  const r = await tratarCadastro(pedido(dados), dep)
  assert.equal(r.status, 200)
  assert.deepEqual(await r.json(), { estado: 'concluido', emailEnviado: true })
})
it('limita tentativas antes de criar conta', async () => {
  const r = await tratarCadastro(pedido(dados), { ...dep, permitir: async () => false })
  assert.equal(r.status, 429)
})
