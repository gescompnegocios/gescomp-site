import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { criarApiSimulada } from './api-simulada.ts'

describe('API simulada de alunos', () => {
  it('adiciona contratação, atualiza acesso e remove apenas a ficha fictícia', async () => {
    const api = criarApiSimulada(0)
    const aluno = (await api.listar())[0]
    assert.ok(aluno)
    await api.adicionarContratacao(aluno.id, {
      tema_slug: null,
      tema_outro: 'EFD-Reinf',
      encontros_total: 2,
      valor: 270,
      forma_pagamento: 'Pix',
      pago_em: '2026-11-27',
    })
    await api.definirAcesso(aluno.id, false)
    const alterado = await api.buscar(aluno.id)
    assert.equal(alterado?.contratacoes[0]?.status, 'aguardando_agendamento')
    assert.equal(alterado?.ativo, false)
    assert.equal(alterado?.tema, 'Outro assunto · EFD-Reinf')
    await api.excluirLocal(aluno.id)
    assert.equal(await api.buscar(aluno.id), null)
  })
})
