import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { lerIdentidadePublica } from './identidade-publica.ts'

const empresa = {
  nome: 'Marca <script>',
  razao_social: 'Raz?o **literal**',
  cnpj: '12.345.678/0001-95',
}

describe('identidade p?blica', () => {
  it('usa os três campos da identidade completa', () => {
    assert.deepEqual(lerIdentidadePublica({ empresa }), {
      nome: empresa.nome,
      razaoSocial: empresa.razao_social,
      cnpj: empresa.cnpj,
    })
  })
  it('retorna null quando a identificação está incompleta ou inválida', () => {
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
      assert.equal(lerIdentidadePublica(valor), null)
    }
  })
})
