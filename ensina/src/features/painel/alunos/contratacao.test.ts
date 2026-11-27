import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { criarApiReal } from './api-real.ts'

test('contratação só envia aviso quando solicitado e mantém registro se aviso falhar', async () => {
  const chamadas: unknown[] = []
  const cliente = {
    from: () => ({ insert: () => ({ select: async () => ({ data: [{ id: 'contrato-ficticio' }], error: null }) }) }),
    functions: { invoke: async (_nome: string, opcoes: unknown) => { chamadas.push(opcoes); throw new Error('falha fictícia') } },
  }
  const api = criarApiReal(cliente as never)
  const dados = { tema_slug: null, tema_outro: 'Tema', encontros_total: 1, valor: 10, forma_pagamento: 'Pix', pago_em: null }
  assert.deepEqual(await api.adicionarContratacao('aluno-ficticio', dados, false), { emailEnviado: null })
  assert.deepEqual(chamadas, [])
  assert.deepEqual(await api.adicionarContratacao('aluno-ficticio', dados, true), { emailEnviado: false })
  assert.deepEqual(chamadas, [{ body: { tipo: 'nova_contratacao', id: 'contrato-ficticio' } }])
})
