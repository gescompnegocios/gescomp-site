import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { LinhaLog } from '../_shared/resend.ts'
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
      return { protocolo: 'A1B2C3D4', novo: true, criadoEm: '2026-12-07T15:00:00Z', prazoEm: '2026-12-22T15:00:00Z' }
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

describe('aviso por e-mail à Gabriela (T-071)', () => {
  type Chamada = { url: string; corpo: string }
  function comAviso(opcoes: { novo?: boolean; resposta?: { ok: boolean; status: number }; destinatario?: string | null } = {}) {
    const chamadas: Chamada[] = []
    const logs: LinhaLog[] = []
    const base = montar()
    const resposta = opcoes.resposta ?? { ok: true, status: 200 }
    const deps: DependenciasTitular = {
      ...base.deps,
      criarPedido: async (p) => {
        base.gravados.push(p)
        return { protocolo: 'A1B2C3D4', novo: opcoes.novo ?? true, criadoEm: '2026-12-07T15:00:00Z', prazoEm: '2026-12-22T15:00:00Z' }
      },
      aviso: {
        destinatario: async () => (opcoes.destinatario === undefined ? 'gabriela@example.test' : opcoes.destinatario),
        resend: {
          config: { apiKey: 're_chave_secreta', from: 'GESCOMP <ensina@example.test>' },
          fetch: async (url, init) => {
            chamadas.push({ url, corpo: init.body })
            return { ...resposta, text: async () => (resposta.ok ? '{"id":"abc"}' : '{"message":"chave re_chave_secreta recusada"}') }
          },
          registrarLog: async (l) => void logs.push(l),
        },
      },
    }
    return { deps, chamadas, logs }
  }

  it('pedido novo: envia um e-mail só com tipo, protocolo, data, prazo e link do painel', async () => {
    const { deps, chamadas, logs } = comAviso()
    const r = await tratarTitularPedido(pedido({ ...valido, descricao: 'meu segredo detalhado' }), deps)
    assert.equal(r.status, 200)
    assert.deepEqual(await r.json(), { ok: true, protocolo: 'A1B2C3D4' })
    assert.equal(chamadas.length, 1)
    const enviado = JSON.parse(chamadas[0]?.corpo ?? '{}') as { to: string[]; subject: string; html: string; text: string }
    assert.deepEqual(enviado.to, ['gabriela@example.test'])
    assert.equal(enviado.subject, 'Novo pedido de privacidade — protocolo A1B2C3D4')
    for (const parte of [enviado.html, enviado.text]) {
      assert.match(parte, /Correção de dados/)
      assert.match(parte, /A1B2C3D4/)
      assert.match(parte, /07\/12\/2026/)
      assert.match(parte, /22\/12\/2026/)
      assert.match(parte, new RegExp(`${SITE}/painel/pedidos-titular`))
      assert.doesNotMatch(parte, /Maria|maria@|example\.test\/?maria|corrigir meu nome|segredo detalhado/i)
    }
    assert.equal(logs.length, 1)
    assert.equal(logs[0]?.tipo, 'novo_pedido_titular')
    assert.equal(logs[0]?.status, 'enviado')
    assert.equal(logs[0]?.para, 'gabriela@example.test')
    assert.doesNotMatch(JSON.stringify(logs), /Maria|maria@|segredo detalhado/i)
  })

  it('repetição do mesmo pedido em 24 h: responde 200 e não envia', async () => {
    const { deps, chamadas, logs } = comAviso({ novo: false })
    const r = await tratarTitularPedido(pedido(valido), deps)
    assert.equal(r.status, 200)
    assert.deepEqual(await r.json(), { ok: true, protocolo: 'A1B2C3D4' })
    assert.equal(chamadas.length + logs.length, 0)
  })

  it('falha do Resend: o titular continua com 200 e o erro vai para emails_log sem a chave', async () => {
    const { deps, chamadas, logs } = comAviso({ resposta: { ok: false, status: 403 } })
    const r = await tratarTitularPedido(pedido(valido), deps)
    assert.equal(r.status, 200)
    assert.deepEqual(await r.json(), { ok: true, protocolo: 'A1B2C3D4' })
    assert.equal(chamadas.length, 1)
    assert.equal(logs.length, 1)
    assert.equal(logs[0]?.status, 'falhou')
    assert.match(logs[0]?.erro ?? '', /403/)
    assert.doesNotMatch(logs[0]?.erro ?? '', /re_chave_secreta/)
  })

  it('falha ao gravar o log, ao ler o destinatário ou rede caída: ainda 200', async () => {
    const semLog = comAviso()
    semLog.deps.aviso!.resend.registrarLog = async () => {
      throw new Error('banco fora')
    }
    assert.equal((await tratarTitularPedido(pedido(valido), semLog.deps)).status, 200)
    const semDest = comAviso()
    semDest.deps.aviso!.destinatario = async () => {
      throw new Error('banco fora')
    }
    assert.equal((await tratarTitularPedido(pedido(valido), semDest.deps)).status, 200)
    const semRede = comAviso()
    semRede.deps.aviso!.resend.fetch = async () => {
      throw new Error('rede caída')
    }
    assert.equal((await tratarTitularPedido(pedido(valido), semRede.deps)).status, 200)
  })

  it('sem destinatário configurado: não envia e responde 200', async () => {
    const { deps, chamadas } = comAviso({ destinatario: null })
    assert.equal((await tratarTitularPedido(pedido(valido), deps)).status, 200)
    assert.equal(chamadas.length, 0)
  })

  it('campo isca e limite estourado não avisam ninguém', async () => {
    const isca = comAviso()
    await tratarTitularPedido(pedido({ ...valido, site_empresa: 'http://spam.example' }), isca.deps)
    assert.equal(isca.chamadas.length, 0)
    const limite = comAviso()
    const contador = montar()
    contador.definirContagem(LIMITE_DE_PEDIDOS_POR_HORA)
    limite.deps.limite = contador.deps.limite
    assert.equal((await tratarTitularPedido(pedido(valido), limite.deps)).status, 429)
    assert.equal(limite.chamadas.length, 0)
  })
})
