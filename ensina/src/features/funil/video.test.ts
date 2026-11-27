import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { escolherVideoDoFunil } from './video.ts'

describe('escolherVideoDoFunil', () => {
  const origem = 'https://ensina.example.com'
  const geral = 'https://ensina.example.com/geral.mp4'
  const tema = 'https://ensina.example.com/tema.webm'
  it('prioriza o tema e usa o geral quando o tema nao e permitido', () => {
    assert.equal(escolherVideoDoFunil(tema, geral, origem), tema)
    assert.equal(escolherVideoDoFunil('https://externo.example.com/a.mp4', geral, origem), geral)
  })
  it('rejeita HTTP, hosts disfar?ados, credenciais, embeds e dados ausentes', () => {
    for (const url of ['http://ensina.example.com/a.mp4', 'https://ensina.example.com.evil.test/a.mp4', 'https://u@ensina.example.com/a.mp4', 'https://ensina.example.com/embed/123', null, 42]) {
      assert.equal(escolherVideoDoFunil(url, null, origem), undefined)
    }
  })
})
