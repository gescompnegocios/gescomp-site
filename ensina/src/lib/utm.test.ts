/** Testes da passagem dos parâmetros de campanha (UTMs) da página inicial para o funil. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parametrosDeCampanha } from './utm.ts'

describe('parametrosDeCampanha', () => {
  it('devolve vazio quando não há parâmetros', () => {
    assert.equal(parametrosDeCampanha(''), '')
    assert.equal(parametrosDeCampanha('?'), '')
  })

  it('mantém utm_* e fbclid só com permissão (aceite de cookies)', () => {
    const entrada = '?utm_source=instagram&utm_medium=cpc&utm_campaign=lancamento&fbclid=AbC123'
    assert.equal(parametrosDeCampanha(entrada, true), entrada)
    assert.equal(
      parametrosDeCampanha(entrada),
      '?utm_source=instagram&utm_medium=cpc&utm_campaign=lancamento',
    )
    assert.equal(parametrosDeCampanha('?fbclid=AbC123'), '')
  })

  it('descarta qualquer outro parâmetro', () => {
    assert.equal(parametrosDeCampanha('?token=segredo&utm_term=contabil&x=1'), '?utm_term=contabil')
  })

  it('aceita o texto sem o ponto de interrogação e recodifica os valores', () => {
    assert.equal(
      parametrosDeCampanha('utm_content=anuncio%20um&utm_source=a+b'),
      '?utm_source=a+b&utm_content=anuncio+um',
    )
  })

  it('ignora valores vazios ou longos demais', () => {
    assert.equal(parametrosDeCampanha(`?utm_source=&utm_medium=${'x'.repeat(201)}`), '')
  })
})
