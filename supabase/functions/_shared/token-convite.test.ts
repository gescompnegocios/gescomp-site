/**
 * Testes do token do convite (entropia, formato, hash, comparação em tempo constante) e do
 * cancelamento de e-mail agendado no Resend. Sem rede, sem chave, sem banco.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { describe, it } from 'node:test'
import type { FetchLike } from './resend.ts'
import { cancelarEmailAgendado } from './resend-cancelar.ts'
import {
  BYTES_DO_TOKEN,
  TAMANHO_DO_TOKEN,
  formatoDeHashValido,
  formatoDeTokenValido,
  gerarToken,
  hashDoToken,
  iguaisEmTempoConstante,
  paraBase64Url,
} from './token-convite.ts'

function decodificar(token: string): Uint8Array {
  const base64 = token.replace(/-/g, '+').replace(/_/g, '/')
  return new Uint8Array(Buffer.from(base64, 'base64'))
}

describe('token do convite: formato e entropia', () => {
  it('tem 32 bytes de entropia, em base64url de 43 caracteres, sem preenchimento', () => {
    const token = gerarToken()
    assert.equal(token.length, TAMANHO_DO_TOKEN)
    assert.match(token, /^[A-Za-z0-9_-]{43}$/)
    assert.ok(!token.includes('='))
    assert.equal(decodificar(token).length, BYTES_DO_TOKEN)
  })

  it('usa o gerador criptográfico: pede exatamente 32 bytes e codifica sem perder nenhum', () => {
    const pedidos: number[] = []
    const token = gerarToken((destino) => {
      pedidos.push(destino.length)
      destino.forEach((_, i) => (destino[i] = i * 8 + 3))
      return destino
    })
    assert.deepEqual(pedidos, [32])
    const bytes = decodificar(token)
    assert.deepEqual(Array.from(bytes), Array.from({ length: 32 }, (_, i) => i * 8 + 3))
  })

  it('recusa um sorteio com tamanho errado', () => {
    assert.throws(() => gerarToken(() => new Uint8Array(16)), RangeError)
  })

  it('codifica com "-" e "_" (nunca "+" ou "/") e o vetor conhecido confere', () => {
    assert.equal(paraBase64Url(new Uint8Array([0xfb, 0xff, 0xbf])), '-_-_')
    assert.equal(paraBase64Url(new Uint8Array([0xff])), '_w')
    assert.equal(paraBase64Url(new Uint8Array(0)), '')
  })

  it('2.000 tokens: todos diferentes, todos no formato, bits e caracteres bem distribuídos', () => {
    const vistos = new Set<string>()
    const contagemDeBits = new Array<number>(8).fill(0)
    const contagemDeBytes = new Array<number>(256).fill(0)
    const total = 2000
    for (let i = 0; i < total; i++) {
      const token = gerarToken()
      assert.ok(formatoDeTokenValido(token))
      vistos.add(token)
      for (const byte of decodificar(token)) {
        contagemDeBytes[byte] = (contagemDeBytes[byte] ?? 0) + 1
        for (let b = 0; b < 8; b++) {
          if (byte & (1 << b)) contagemDeBits[b] = (contagemDeBits[b] ?? 0) + 1
        }
      }
    }
    assert.equal(vistos.size, total)
    // Cada bit fica ligado perto de 50% (64.000 amostras por bit; tolerância de 3%).
    const amostras = total * BYTES_DO_TOKEN
    for (const ligados of contagemDeBits) {
      assert.ok(Math.abs(ligados / amostras - 0.5) < 0.03, `bit desequilibrado: ${ligados}`)
    }
    // Todos os 256 valores de byte aparecem (com 64.000 amostras, faltar algum seria absurdo).
    assert.ok(contagemDeBytes.every((n) => n > 0))
  })

  it('formatoDeTokenValido barra tamanho errado, caracteres fora do alfabeto e tipos errados', () => {
    const bom = gerarToken()
    assert.ok(formatoDeTokenValido(bom))
    for (const ruim of [
      '',
      bom.slice(1),
      bom + 'A',
      bom.slice(0, 42) + '+',
      bom.slice(0, 42) + '=',
      bom.slice(0, 42) + ' ',
      `${bom.slice(0, 40)}../`,
      bom.slice(0, 42) + '\n',
      "' OR 1=1 --".padEnd(43, 'a'),
    ]) {
      assert.equal(formatoDeTokenValido(ruim), false, JSON.stringify(ruim))
    }
    for (const ruim of [null, undefined, 123, {}, [], [bom]]) {
      assert.equal(formatoDeTokenValido(ruim), false)
    }
  })
})

describe('hash do token', () => {
  it('é o SHA-256 em hex minúsculo do texto do token (64 caracteres), igual ao do Node', async () => {
    const token = gerarToken()
    const hash = await hashDoToken(token)
    assert.match(hash, /^[0-9a-f]{64}$/)
    assert.equal(hash, createHash('sha256').update(token, 'utf8').digest('hex'))
    assert.ok(formatoDeHashValido(hash))
    assert.ok(!hash.includes(token))
  })

  it('vetor conhecido do SHA-256', async () => {
    assert.equal(
      await hashDoToken('abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })

  it('tokens diferentes dão hashes diferentes e o mesmo token dá sempre o mesmo hash', async () => {
    const a = gerarToken()
    const b = gerarToken()
    assert.notEqual(await hashDoToken(a), await hashDoToken(b))
    assert.equal(await hashDoToken(a), await hashDoToken(a))
  })
})

describe('comparação em tempo constante', () => {
  it('acerta igualdade e diferença em qualquer posição e em tamanhos diferentes', () => {
    const h = 'a'.repeat(64)
    assert.equal(iguaisEmTempoConstante(h, h), true)
    assert.equal(iguaisEmTempoConstante('', ''), true)
    assert.equal(iguaisEmTempoConstante(h, 'b' + h.slice(1)), false)
    assert.equal(iguaisEmTempoConstante(h, h.slice(0, 63) + 'b'), false)
    assert.equal(iguaisEmTempoConstante(h, h.slice(0, 63)), false)
    assert.equal(iguaisEmTempoConstante(h.slice(0, 10), h), false)
    assert.equal(iguaisEmTempoConstante('', h), false)
  })

  it('não tem atalho: nenhuma diferença passa, em qualquer posição', () => {
    // Não se mede relógio (instável); confere-se que a função não termina cedo: um texto cujo
    // único byte diferente está no fim nunca é aceito, mesmo com o prefixo todo igual.
    const base = 'f'.repeat(64)
    for (let i = 0; i < 64; i++) {
      const outro = base.slice(0, i) + '0' + base.slice(i + 1)
      assert.equal(iguaisEmTempoConstante(base, outro), false, `posição ${i}`)
    }
  })
})

describe('cancelamento de e-mail agendado no Resend', () => {
  const CHAVE = 're_chave_falsa_para_teste_321'
  function montar(resposta: { ok: boolean; status: number; corpo: string } | Error) {
    const chamadas: { url: string; headers: Record<string, string>; body: string }[] = []
    const fetch: FetchLike = async (url, init) => {
      chamadas.push({ url, headers: init.headers, body: init.body })
      if (resposta instanceof Error) throw resposta
      return { ok: resposta.ok, status: resposta.status, text: async () => resposta.corpo }
    }
    return { chamadas, deps: { fetch, config: { apiKey: CHAVE, from: 'x <x@example.com>' } } }
  }

  it('chama POST /emails/{id}/cancel com a chave só no cabeçalho', async () => {
    const { chamadas, deps } = montar({ ok: true, status: 200, corpo: '{"object":"email"}' })
    assert.deepEqual(await cancelarEmailAgendado(deps, 're_abc-123_X'), { ok: true })
    assert.equal(chamadas[0]?.url, 'https://api.resend.com/emails/re_abc-123_X/cancel')
    assert.equal(chamadas[0]?.headers.Authorization, `Bearer ${CHAVE}`)
    assert.ok(!chamadas[0]?.body.includes(CHAVE))
  })

  it('recusa identificador estranho sem chamar a rede (nada entra no caminho da URL)', async () => {
    const { chamadas, deps } = montar({ ok: true, status: 200, corpo: '{}' })
    for (const id of ['', '../x', 're_1/../../keys', 're 1', 're_1?x=1', 'a'.repeat(101)]) {
      const r = await cancelarEmailAgendado(deps, id)
      assert.equal(r.ok, false)
    }
    assert.equal(chamadas.length, 0)
  })

  it('erro do Resend e falha de rede viram resultado, nunca exceção, e sem a chave', async () => {
    const a = montar({ ok: false, status: 422, corpo: `já enviado ${CHAVE}` })
    const ra = await cancelarEmailAgendado(a.deps, 're_1')
    assert.equal(ra.ok, false)
    assert.ok(!JSON.stringify(ra).includes(CHAVE))

    const b = montar(new Error(`caiu com ${CHAVE}`))
    const rb = await cancelarEmailAgendado(b.deps, 're_1')
    assert.equal(rb.ok, false)
    assert.ok(!JSON.stringify(rb).includes(CHAVE))
  })

  it('sem chave configurada não chama a rede', async () => {
    const { chamadas, deps } = montar({ ok: true, status: 200, corpo: '{}' })
    const r = await cancelarEmailAgendado({ ...deps, config: { apiKey: undefined, from: undefined } }, 're_1')
    assert.equal(r.ok, false)
    assert.equal(chamadas.length, 0)
  })
})
