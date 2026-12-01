import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { lerCorpoLimitado } from './corpo.ts'

const pedido = (corpo: BodyInit | null, cabecalhos: Record<string, string> = {}) =>
  new Request('https://exemplo.test/f', { method: 'POST', body: corpo, headers: cabecalhos })

// Corpo que chega em pedaços e conta quantos foram lidos (para provar que a leitura para no limite).
function corpoEmPedacos(pedacos: number, tamanho: number) {
  let lidos = 0
  const fluxo = new ReadableStream<Uint8Array>({
    pull(controle) {
      if (lidos === pedacos) return controle.close()
      lidos++
      controle.enqueue(new Uint8Array(tamanho).fill(0x61))
    },
  })
  return { fluxo, lidos: () => lidos }
}

describe('lerCorpoLimitado', () => {
  it('devolve o texto dentro do limite, inclusive acentos', async () => {
    assert.equal(await lerCorpoLimitado(pedido('{"nome":"João"}'), 100), '{"nome":"João"}')
    assert.equal(await lerCorpoLimitado(pedido(null), 100), '')
  })

  it('recusa acima do limite sem ler o resto do corpo', async () => {
    const { fluxo, lidos } = corpoEmPedacos(1000, 1024)
    const req = new Request('https://exemplo.test/f', {
      method: 'POST',
      body: fluxo,
      duplex: 'half',
    } as RequestInit)
    assert.equal(await lerCorpoLimitado(req, 4096), null)
    assert.ok(lidos() < 10, `leu ${lidos()} pedaços de 1 KB para um limite de 4 KB`)
  })

  it('recusa pelo Content-Length declarado e por corpo compactado', async () => {
    assert.equal(await lerCorpoLimitado(pedido('{}', { 'content-length': '999999' }), 100), null)
    for (const codificacao of ['gzip', 'br', 'deflate', 'GZIP'])
      assert.equal(
        await lerCorpoLimitado(pedido('{}', { 'content-encoding': codificacao }), 100),
        null,
        codificacao,
      )
    assert.equal(
      await lerCorpoLimitado(pedido('{}', { 'content-encoding': 'identity' }), 100),
      '{}',
    )
  })
})
