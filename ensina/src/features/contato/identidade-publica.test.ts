import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { DADOS_DA_EMPRESA } from '../../config/metadados-legais.ts'
import { lerIdentidadePublica } from './identidade-publica.ts'

const empresa = {
  nome: 'Marca <script>',
  razao_social: 'Raz?o **literal**',
  cnpj: '12.345.678/0001-95',
}

describe('identidade p?blica', () => {
  it('usa os tr?s campos completos e n?o associa o CRC antigo', () => {
    assert.deepEqual(lerIdentidadePublica({ empresa }), {
      nome: empresa.nome,
      razaoSocial: empresa.razao_social,
      cnpj: empresa.cnpj,
      crc: null,
    })
  })
  it('mant?m a identidade anterior inteira quando faltam dados ou s?o inv?lidos', () => {
    const anterior = { nome: 'GESCOMP', ...DADOS_DA_EMPRESA }
    for (const valor of [
      null,
      {},
      { empresa: { ...empresa, nome: ' ' } },
      { empresa: { ...empresa, nome: 'x\n' } },
      { empresa: { ...empresa, razao_social: null } },
      { empresa: { ...empresa, cnpj: 'inv?lido' } },
      { empresa: { ...empresa, cnpj: 123 } },
      { empresa: { ...empresa, cnpj: empresa.cnpj + '\t' } },
    ]) {
      assert.deepEqual(lerIdentidadePublica(valor), anterior)
    }
  })
  it('preserva CRC quando raz?o e CNPJ pertencem ? identidade antiga', () => {
    assert.equal(
      lerIdentidadePublica({
        empresa: {
          ...empresa,
          nome: 'GESCOMP',
          razao_social: DADOS_DA_EMPRESA.razaoSocial,
          cnpj: DADOS_DA_EMPRESA.cnpj,
        },
      }).crc,
      DADOS_DA_EMPRESA.crc,
    )
  })
})
