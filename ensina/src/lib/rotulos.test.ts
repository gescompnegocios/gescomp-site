import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { rotuloDaFormaDePagamento, seloDaContratacao, seloDoEncontro } from './rotulos.ts'

describe('rótulos de status', () => {
  it('traduz os status do encontro e da contratação', () => {
    assert.deepEqual(seloDoEncontro('falta'), { rotulo: 'Faltou', tom: 'erro' })
    assert.equal(seloDaContratacao('aguardando_agendamento').rotulo, 'Aguardando agendamento')
  })
  it('mostra o valor como veio quando o status é desconhecido', () => {
    assert.deepEqual(seloDoEncontro('outro'), { rotulo: 'outro', tom: 'neutro' })
  })
})

it('formata os meios conhecidos sem apagar descrições livres e desconhecidas', () => {
  assert.equal(rotuloDaFormaDePagamento('cartao_de_credito'), 'Cartão de crédito')
  assert.equal(rotuloDaFormaDePagamento(' PIX '), 'Pix')
  assert.equal(rotuloDaFormaDePagamento('transferência'), 'Transferência')
  assert.equal(rotuloDaFormaDePagamento('Recebido no balcão'), 'Recebido no balcão')
  assert.equal(rotuloDaFormaDePagamento(null), 'Não informado')
  assert.deepEqual(seloDoEncontro('__proto__'), { rotulo: '__proto__', tom: 'neutro' })
})
