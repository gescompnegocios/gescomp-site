import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { lerFormatosPublicos } from './formatos.ts'

describe('catálogo público', () => {
  it('valida e ordena formatos ativos, inclusive preço numeric textual', () => {
    assert.deepEqual(
      lerFormatosPublicos([
        { encontros: 4, nome: 'Pacote', valor: '500.50', destaque: true, ativo: true, ordem: 2 },
        { encontros: 1, nome: 'Individual', valor: 150, destaque: false, ativo: true, ordem: 1 },
        { encontros: 2, nome: 'Inativo', valor: 270, destaque: false, ativo: false, ordem: 0 },
      ]),
      [
        { encontros: 1, nome: 'Individual', valor: 150, destaque: undefined },
        { encontros: 4, nome: 'Pacote', valor: 500.5, destaque: 'Mais completo' },
      ],
    )
  })
  it('aceita catálogo vazio e rejeita linha inválida', () => {
    assert.deepEqual(lerFormatosPublicos([]), [])
    assert.throws(() =>
      lerFormatosPublicos([
        { encontros: 0, nome: 'Inválido', valor: 100, destaque: false, ativo: true, ordem: 0 },
      ]),
    )
  })
})
