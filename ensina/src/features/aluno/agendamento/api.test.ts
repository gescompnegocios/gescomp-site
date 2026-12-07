import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { confirmar, mensagemErro, contratacoesDisponiveis } from './api.ts'

test('reserva antes de notificar e mantém sucesso quando o aviso falha', async () => {
  const passos: string[] = []
  const resultado = await confirmar(
    {
      agendar: async () => {
        passos.push('agendar')
        return 'id'
      },
      notificar: async () => {
        passos.push('notificar')
        return false
      },
    },
    'ct',
    'hora',
  )
  assert.deepEqual(passos, ['agendar', 'notificar'])
  assert.deepEqual(resultado, { id: 'id', avisado: false })
})
test('não notifica reserva recusada e traduz disputa', async () => {
  let chamado = false
  await assert.rejects(
    confirmar(
      {
        agendar: async () => {
          throw new Error('ocupado')
        },
        notificar: async () => {
          chamado = true
          return true
        },
      },
      'ct',
      'hora',
    ),
  )
  assert.equal(chamado, false)
  assert.match(
    mensagemErro('Esse horário não está mais disponível. Escolha outro.'),
    /acabou de ser reservado/,
  )
})
test('libera apenas contratação com saldo e sem encontro agendado', () => {
  const c = [
    { id: 'a', tema_outro: 'A', tema_slug: null, encontros_total: 2, status: 'em_andamento' },
    { id: 'b', tema_outro: 'B', tema_slug: null, encontros_total: 1, status: 'em_andamento' },
  ]
  assert.deepEqual(
    contratacoesDisponiveis(c, [
      { contratacao_id: 'a', status: 'agendado' },
      { contratacao_id: 'b', status: 'realizado' },
    ]),
    [],
  )
})

test('mostra ao aluno a recusa de agendar com pedido de exclusão aberto (T-070)', () => {
  const frase = 'Você pediu a exclusão da conta. Enquanto o pedido está em análise, não é possível marcar novos encontros.'
  assert.equal(mensagemErro(frase), frase)
})
