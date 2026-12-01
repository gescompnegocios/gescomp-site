import assert from 'node:assert/strict'
import { it } from 'node:test'
import { lerIdentidadePublica } from '../../contato/identidade-publica.ts'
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

it('não salva campos que fariam a identidade publica voltar ao rodapé anterior', () => {
  const dados = {
    nome: 'Marca ficticia',
    razaoSocial: 'Empresa ficticia',
    cnpj: '11.222.333/0001-30',
  }
  const recusados = [
    { ...dados, nome: 'Marca\tficticia' },
    { ...dados, razaoSocial: 'Empresa\u007fficticia' },
    { ...dados, cnpj: dados.cnpj + '\n' },
  ]
  for (const campos of recusados) assert.equal(mudancasDaEmpresa(campos), null)

  const mudancas = mudancasDaEmpresa(dados)
  const publico = lerIdentidadePublica({
    empresa: {
      nome: mudancas?.empresa_nome,
      razao_social: mudancas?.empresa_razao_social,
      cnpj: mudancas?.empresa_cnpj,
    },
  })
  assert.deepEqual(publico, dados)
})

it('aceita CNPJ alfanumérico no painel e na identidade pública sem aceitar letras no DV', () => {
  for (const [entrada, esperado] of [
    ['12.abc.345/01de-35', '12.ABC.345/01DE-35'],
    ['12abc34501de35', '12ABC34501DE35'],
  ]) {
    const dados = { nome: 'Teste', razaoSocial: 'Empresa fictícia', cnpj: entrada }
    assert.equal(mudancasDaEmpresa(dados)?.empresa_cnpj, esperado)
    const empresa = { nome: dados.nome, razao_social: dados.razaoSocial, cnpj: entrada }
    assert.equal(lerIdentidadePublica({ empresa })?.cnpj, esperado)
    assert.equal(mudancasDaEmpresa({ ...dados, cnpj: entrada.slice(0, -2) + 'A5' }), null)
    assert.equal(
      lerIdentidadePublica({ empresa: { ...empresa, cnpj: entrada.slice(0, -2) + 'A5' } }),
      null,
    )
  }
})
