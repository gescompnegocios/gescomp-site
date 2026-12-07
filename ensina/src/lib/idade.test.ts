import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { faixaEtaria, idadeEmAnos, resumoPorFaixa } from './idade.ts'
import { hojeEmSaoPaulo } from './maioridade.ts'

describe('idadeEmAnos', () => {
  it('conta anos completos na data de hoje', () => {
    assert.equal(idadeEmAnos('1990-12-07', '2026-12-07'), 36) // faz anos hoje
    assert.equal(idadeEmAnos('1990-12-08', '2026-12-07'), 35) // faz amanhã
    assert.equal(idadeEmAnos('2008-12-07', '2026-12-07'), 18)
    assert.equal(idadeEmAnos('1990-01-01', '2026-12-31'), 36)
  })
  it('29/02 faz anos em 01/03 nos anos sem 29/02', () => {
    assert.equal(idadeEmAnos('2000-02-29', '2026-02-28'), 25)
    assert.equal(idadeEmAnos('2000-02-29', '2026-03-01'), 26)
    assert.equal(idadeEmAnos('2000-02-29', '2028-02-28'), 27)
    assert.equal(idadeEmAnos('2000-02-29', '2028-02-29'), 28)
  })
  it('vazio, lixo ou futuro dá null', () => {
    for (const v of [null, undefined, '', 'lixo', '2027-01-01']) assert.equal(idadeEmAnos(v, '2026-12-07'), null)
  })
  it('usa o dia de São Paulo (08/12 02:00 UTC ainda é 07/12)', () => {
    const hoje = hojeEmSaoPaulo(new Date('2026-12-08T02:00:00Z'))
    assert.equal(hoje, '2026-12-07')
    assert.equal(idadeEmAnos('2000-12-08', hoje), 25)
  })
})

describe('faixaEtaria e resumoPorFaixa', () => {
  it('limites das faixas', () => {
    const f = faixaEtaria
    assert.deepEqual([f(18), f(24), f(25), f(34), f(35), f(44), f(45), f(90)], ['18-24', '18-24', '25-34', '25-34', '35-44', '35-44', '45+', '45+'])
    assert.deepEqual([f(null), f(17), f(0)], ['nao_informado', 'nao_informado', 'nao_informado'])
  })
  it('conta por faixa, com zeros e "não informado"', () => {
    const r = resumoPorFaixa(['2008-12-07', '2002-01-01', '1990-05-05', '1990-12-08', '1970-01-01', null, '', undefined], '2026-12-07')
    assert.deepEqual(r, { '18-24': 2, '25-34': 0, '35-44': 2, '45+': 1, nao_informado: 3 })
    assert.deepEqual(resumoPorFaixa([], '2026-12-07'), { '18-24': 0, '25-34': 0, '35-44': 0, '45+': 0, nao_informado: 0 })
  })
})
