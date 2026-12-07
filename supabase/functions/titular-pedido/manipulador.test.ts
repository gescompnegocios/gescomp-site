import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  LIMITE_DE_PEDIDOS_POR_HORA,
  tratarTitularPedido,
  validarPedidoDoTitular,
  type DependenciasTitular,
  type PedidoDoTitular,
} from './manipulador.ts'

const SITE = 'https://ensina.example.test'
const valido = { nome: ' Maria Souza ', email: 'Maria@Example.test', tipo: 'correcao', descricao: '  corrigir meu nome  ' }

function montar(sobras: Partial<DependenciasTitular> = {}) {
  const gravados: PedidoDoTitular[] = []
  const chaves: string[] = []
  let contagem = 0
  const deps: DependenciasTitular = {
    publicSiteUrl: SITE,
    ipHashSalt: 'sal-de-teste',
    limite: {
      contar: async () => contagem,
      registrar: async (chave) => void chaves.push(chave),
    },
    criarPedido: async (p) => {
      gravados.push(p)
      return 'A1B2C3D4'
    },
    ...sobras,
  }
  return { deps, gravados, chaves, definirContagem: (n: number) => (contagem = n) }
}

function pedido(corpo: unknown, cabecalhos: Record<string, string> = {}, metodo = 'POST'): Request {
  return new Request('https://x.test/functions/v1/titular-pedido', {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Origin: SITE, 'cf-connecting-ip': '203.0.113.7', ...cabecalhos },
    body: metodo === 'POST' ? (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)) : undefined,
  })
}

describe('validarPedidoDoTitular', () => {
  it('apara, normaliza o e-mail e aceita descrição vazia', () => {
    const r = validarPedidoDoTitular(valido)
    assert.ok(r.ok)
    assert.deepEqual(r.pedido, { nome: 'Maria Souza', email: 'maria@example.test', tipo: 'correcao', descricao: 'corrigir meu nome' })
    const sem = validarPedidoDoTitular({ ...valido, descricao: '   ' })
    assert.ok(sem.ok && sem.pedido.descricao === null)
  })
  it('recusa nome, e-mail, tipo e descrição inválidos', () => {
    for (const ruim of [
      { ...valido, nome: 'M' },
      { ...valido, email: 'sem-arroba' },
      { ...valido, tipo: 'apagar_tudo' },
      { ...valido, tipo: undefined },
      { ...valido, descricao: 'a'.repeat(1001) },
      null,
      [],
    ]) {
      assert.equal(validarPedidoDoTitular(ruim).ok, false, JSON.stringify(ruim))
    }
  })
})

describe('tratarTitularPedido', () => {
  it('pedido válido: grava, registra a tentativa e devolve o protocolo', async () => {
    const { deps, gravados, chaves } = montar()
    const r = await tratarTitularPedido(pedido(valido), deps)
    assert.equal(r.status, 200)
    assert.deepEqual(await r.json(), { ok: true, protocolo: 'A1B2C3D4' })
    assert.equal(gravados.length, 1)
    assert.equal(gravados[0]?.email, 'maria@example.test')
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), SITE)
    // a chave do limite é um hash com prefixo: nunca o IP puro
    assert.equal(chaves.length, 1)
    assert.match(chaves[0] ?? '', /^titular:[0-9a-f]{64}$/)
    assert.doesNotMatch(chaves[0] ?? '', /203\.0\.113\.7/)
  })

  it('campo isca preenchido: finge sucesso e não grava nem conta', async () => {
    const { deps, gravados, chaves } = montar()
    const r = await tratarTitularPedido(pedido({ ...valido, site_empresa: 'http://spam.example' }), deps)
    assert.equal(r.status, 200)
    assert.equal(gravados.length, 0)
    assert.equal(chaves.length, 0)
  })

  it('limite por IP: no sexto pedido da hora responde 429 e não grava', async () => {
    const { deps, gravados, definirContagem } = montar()
    definirContagem(LIMITE_DE_PEDIDOS_POR_HORA - 1)
    assert.equal((await tratarTitularPedido(pedido(valido), deps)).status, 200)
    definirContagem(LIMITE_DE_PEDIDOS_POR_HORA)
    const r = await tratarTitularPedido(pedido(valido), deps)
    assert.equal(r.status, 429)
    assert.equal(r.headers.get('Retry-After'), '3600')
    assert.equal(gravados.length, 1)
  })

  it('validação no servidor: 400 com o campo e sem gravar nem gastar o limite', async () => {
    const { deps, gravados, chaves } = montar()
    const r = await tratarTitularPedido(pedido({ ...valido, email: 'x' }), deps)
    assert.equal(r.status, 400)
    const corpo = (await r.json()) as { campos: Record<string, string> }
    assert.ok(corpo.campos.email)
    assert.equal(gravados.length + chaves.length, 0)
  })

  it('origem de outro site, método errado, corpo inválido e grande demais', async () => {
    const { deps, gravados } = montar()
    assert.equal((await tratarTitularPedido(pedido(valido, { Origin: 'https://outro.test' }), deps)).status, 403)
    assert.equal((await tratarTitularPedido(pedido(null, {}, 'GET'), deps)).status, 405)
    assert.equal((await tratarTitularPedido(pedido('{não é json'), deps)).status, 400)
    assert.equal((await tratarTitularPedido(pedido(valido, { 'Content-Type': 'text/plain' }), deps)).status, 415)
    assert.equal((await tratarTitularPedido(pedido({ ...valido, descricao: 'a'.repeat(9000) }), deps)).status, 413)
    assert.equal(gravados.length, 0)
  })

  it('sem sal do IP ou falha do banco: 500 genérico, sem detalhes', async () => {
    const semSal = montar({ ipHashSalt: undefined })
    assert.equal((await tratarTitularPedido(pedido(valido), semSal.deps)).status, 500)
    const falha = montar({
      criarPedido: async () => {
        throw new Error('detalhe interno com maria@example.test')
      },
    })
    const r = await tratarTitularPedido(pedido(valido), falha.deps)
    assert.equal(r.status, 500)
    assert.doesNotMatch(await r.text(), /maria|detalhe/)
  })
})
