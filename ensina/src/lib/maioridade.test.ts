import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ehMenorDe18, hojeEmSaoPaulo } from './maioridade.ts'

describe('maioridade (navegador)', () => {
  it('18 anos completos na data de hoje', () => {
    assert.equal(ehMenorDe18('2008-12-07', '2026-12-07'), false)
    assert.equal(ehMenorDe18('2008-12-08', '2026-12-07'), true)
    assert.equal(ehMenorDe18('2030-01-01', '2026-12-07'), true)
  })
  it('nascido em 29/02 completa 18 anos em 01/03 quando o ano não é bissexto', () => {
    assert.equal(ehMenorDe18('2008-02-29', '2026-02-28'), true)
    assert.equal(ehMenorDe18('2008-02-29', '2026-03-01'), false)
  })
  it('hoje é a data de São Paulo, não a do UTC', () => {
    assert.equal(hojeEmSaoPaulo(new Date('2026-12-08T02:30:00Z')), '2026-12-07')
    assert.equal(hojeEmSaoPaulo(new Date('2026-12-08T03:00:00Z')), '2026-12-08')
  })
})
