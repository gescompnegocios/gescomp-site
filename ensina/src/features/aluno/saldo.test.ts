import assert from 'node:assert/strict'
import { test } from 'node:test'
import { saldoDeEncontros } from './saldo.ts'

const contrato = {
  id: 'a',
  tema_slug: null,
  tema_outro: null,
  encontros_total: 4,
  status: 'em_andamento',
}
const marcado = { id: '1', contratacao_id: 'a', status: 'agendado' }

test('separa encontros disponíveis e marcados sem duplicar a mesma reserva', () => {
  assert.deepEqual(
    saldoDeEncontros(
      [contrato],
      [
        marcado,
        marcado,
        { id: '2', contratacao_id: 'a', status: 'realizado' },
        { id: '3', contratacao_id: 'a', status: 'cancelado' },
      ],
    ),
    { disponiveis: 2, agendados: 1, podeAgendar: false },
  )
})

test('um pacote adicional libera o saldo sem misturar os cancelados', () => {
  assert.deepEqual(
    saldoDeEncontros(
      [
        contrato,
        { ...contrato, id: 'b', encontros_total: 2 },
        { ...contrato, id: 'c', status: 'cancelada' },
      ],
      [marcado, { id: '4', contratacao_id: 'c', status: 'agendado' }],
    ),
    { disponiveis: 5, agendados: 1, podeAgendar: true },
  )
})
