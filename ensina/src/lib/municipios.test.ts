import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UFS } from '../config/funil.ts'
import { MUNICIPIOS_IBGE } from '../dados/municipios-ibge.ts'
import {
  cidadesDaUf,
  estadoOficial,
  MENSAGEM_CIDADE_UF,
  municipioOficial,
  validarMunicipio,
} from './municipios.ts'

test('a base oficial contém os 26 estados e o DF, sem nomes de opção duplicados por UF', () => {
  assert.deepEqual(Object.keys(MUNICIPIOS_IBGE).sort(), [...UFS].sort())
  assert.equal(Object.values(MUNICIPIOS_IBGE).flat().length, 5571)
  for (const uf of UFS) {
    const cidades = cidadesDaUf(uf)
    assert.ok(cidades.length > 0)
    assert.equal(new Set(cidades).size, cidades.length)
  }
  assert.deepEqual(cidadesDaUf('DF'), ['Brasília'])
  assert.equal(municipioOficial('MT', 'Boa Esperança do Norte'), 'Boa Esperança do Norte')
  assert.equal(municipioOficial('PE', 'Fernando de Noronha'), 'Fernando de Noronha')
  assert.deepEqual(cidadesDaUf('xx'), [])
  assert.equal(estadoOficial(' __proto__ '), null)
})

test('o par UF/cidade controla município, aceita nomes homônimos e devolve a grafia oficial', () => {
  assert.equal(municipioOficial(' se ', '  SAO   CRISTOVAO '), 'São Cristóvão')
  assert.equal(municipioOficial('SP', 'Aracaju'), null)
  assert.equal(municipioOficial('SE', 'São Paulo'), null)
  assert.equal(municipioOficial('SE', 'Inventei Esta Cidade'), null)
  assert.equal(municipioOficial('PE', 'Bom Conselho'), 'Bom Conselho')
  assert.equal(municipioOficial('SP', 'Bom Conselho'), null)
  assert.equal(municipioOficial('RJ', 'Bom Jesus do Itabapoana'), 'Bom Jesus do Itabapoana')
  for (const uf of ['BA', 'RS', 'SP'])
    assert.equal(municipioOficial(uf, 'Santa Bárbara'), uf === 'BA' ? 'Santa Bárbara' : null)
  assert.equal(municipioOficial('SP', 'Santa Helena'), null)
  assert.equal(municipioOficial('MA', 'Santa Helena'), 'Santa Helena')
  assert.equal(municipioOficial('PR', 'Santa Helena'), 'Santa Helena')
})

test('localidade opcional aceita ambos vazios, mas não deixa sumir ou trocar só metade do cadastro', () => {
  assert.deepEqual(validarMunicipio('', ''), {})
  assert.ok(validarMunicipio('', '', true).uf)
  assert.ok(validarMunicipio('', '', true).cidade)
  assert.ok(validarMunicipio('SE', '').cidade)
  assert.ok(validarMunicipio('', 'Aracaju').uf)
  assert.equal(validarMunicipio('AL', 'Aracaju').cidade, MENSAGEM_CIDADE_UF)
  assert.deepEqual(validarMunicipio('SE', 'Aracaju'), {})
})
