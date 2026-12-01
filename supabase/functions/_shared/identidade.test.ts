import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { carregarIdentidadeLegal, lerIdentidadeLegal } from './identidade.ts'

describe('lerIdentidadeLegal', () => {
  it('reads the empresa shape from config_publica and accepts formatted or unformatted CNPJ', () => {
    assert.deepEqual(
      lerIdentidadeLegal({
        empresa: { nome: 'Test Brand', razao_social: 'Test Company Ltda', cnpj: '11.222.333/0001-30' },
      }),
      { nome: 'Test Brand', razaoSocial: 'Test Company Ltda', cnpj: '11.222.333/0001-30' },
    )
    assert.deepEqual(
      lerIdentidadeLegal({
        empresa: { nome: 'Test Brand', razao_social: 'Test Company Ltda', cnpj: '11222333000130' },
      })?.cnpj,
      '11222333000130',
    )
  })

  it('rejects incomplete identity, malformed CNPJ, and control characters', () => {
    assert.equal(lerIdentidadeLegal(null), null)
    assert.equal(
      lerIdentidadeLegal({ empresa: { nome: 'Brand', razao_social: '', cnpj: '11.222.333/0001-30' } }),
      null,
    )
    assert.equal(
      lerIdentidadeLegal({ empresa: { nome: 'Brand', razao_social: 'Company', cnpj: '11.222.3330001-30' } }),
      null,
    )
    assert.equal(
      lerIdentidadeLegal({ empresa: { nome: 'Brand\nFake', razao_social: 'Company', cnpj: '11.222.333/0001-30' } }),
      null,
    )
    assert.equal(
      lerIdentidadeLegal({ empresa: { nome: 'Brand', razao_social: 'Company\u007f', cnpj: '11.222.333/0001-30' } }),
      null,
    )
  })
})

it('uses the previous identity when configuration cannot be retrieved', async () => {
  assert.equal(await carregarIdentidadeLegal(), undefined)
  assert.equal(await carregarIdentidadeLegal(async () => ({ empresa: {} })), undefined)
  assert.equal(
    await carregarIdentidadeLegal(async () => {
      throw new Error('indisponivel')
    }),
    undefined,
  )
})

it('normaliza CNPJ alfanumérico no e-mail e exige dois dígitos no final', () => {
  const empresa = { nome: 'Teste', razao_social: 'Empresa fictícia', cnpj: '12.abc.345/01de-35' }
  assert.equal(lerIdentidadeLegal({ empresa })?.cnpj, '12.ABC.345/01DE-35')
  assert.equal(lerIdentidadeLegal({ empresa: { ...empresa, cnpj: '12abc34501de35' } })?.cnpj, '12ABC34501DE35')
  assert.equal(lerIdentidadeLegal({ empresa: { ...empresa, cnpj: '12.abc.345/01de-3A' } }), null)
})
