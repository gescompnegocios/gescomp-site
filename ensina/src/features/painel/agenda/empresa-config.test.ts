import assert from 'node:assert/strict'
import { it } from 'node:test'
import { mudancasDaEmpresa } from './empresa-config.ts'
import { mudancasPermitidas } from './api.ts'
import { lerConfiguracoes, COLUNAS_DAS_CONFIGURACOES } from './api-real.ts'
import { criarApiSimulada } from './api-simulada.ts'

it('valida nome e formato do CNPJ e permite remover dados opcionais', () => {
  assert.equal(mudancasDaEmpresa({ nome: ' ', razaoSocial: '', cnpj: '' }), null)
  assert.equal(mudancasDaEmpresa({ nome: 'Empresa', razaoSocial: '', cnpj: '123' }), null)
  assert.deepEqual(mudancasDaEmpresa({ nome: ' Empresa ', razaoSocial: ' ', cnpj: ' ' }), {
    empresa_nome: 'Empresa',
    empresa_razao_social: null,
    empresa_cnpj: null,
  })
  assert.ok(mudancasDaEmpresa({ nome: 'Empresa', razaoSocial: '', cnpj: '12.345.678/0001-90' }))
  assert.ok(mudancasDaEmpresa({ nome: 'Empresa', razaoSocial: '', cnpj: '12345678000190' }))
  assert.equal(
    mudancasDaEmpresa({ nome: 'Empresa', razaoSocial: '', cnpj: '12.345.6780001-90' }),
    null,
  )
})

it('preserva os campos na leitura, na lista permitida e na API simulada', async () => {
  const mudancas = {
    empresa_nome: 'Empresa',
    empresa_razao_social: 'Razão',
    empresa_cnpj: '12345678000190',
  }
  for (const chave of Object.keys(mudancas))
    assert.ok(COLUNAS_DAS_CONFIGURACOES.split(',').includes(chave))
  assert.deepEqual(mudancasPermitidas(mudancas), mudancas)
  assert.equal(lerConfiguracoes(mudancas)?.empresa_razao_social, 'Razão')
  const api = criarApiSimulada({ atrasoMs: 0 })
  await api.salvarConfiguracoes(mudancas)
  assert.equal((await api.lerConfiguracoes()).empresa_cnpj, mudancas.empresa_cnpj)
  await api.salvarConfiguracoes({ empresa_cnpj: null, empresa_razao_social: null })
  assert.equal((await api.lerConfiguracoes()).empresa_cnpj, null)
})
