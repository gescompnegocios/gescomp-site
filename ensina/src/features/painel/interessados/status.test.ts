import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fabricarLead } from './apoio-de-teste.ts'
import { podeMudarStatus, statusEhDoSistema, transicoesPermitidas } from './status.ts'

describe('transições de status', () => {
  it('novo vai para em_conversa ou perdido, nunca para status do sistema', () => {
    const novo = fabricarLead({ status: 'novo' })
    assert.deepEqual(transicoesPermitidas(novo), ['em_conversa', 'perdido'])
    assert.equal(podeMudarStatus(novo, 'cadastrado'), false)
    assert.equal(podeMudarStatus(novo, 'convite_enviado'), false)
    assert.equal(podeMudarStatus(novo, 'nao_qualificado'), false)
  })

  it('em_conversa volta a novo só se for qualificado', () => {
    assert.deepEqual(
      transicoesPermitidas(fabricarLead({ status: 'em_conversa', qualificado: true })),
      ['novo', 'perdido'],
    )
    assert.deepEqual(
      transicoesPermitidas(fabricarLead({ status: 'em_conversa', qualificado: false })),
      ['perdido'],
    )
  })

  it('nao_qualificado pode virar em_conversa (regra do pacote) ou perdido, mas não novo', () => {
    const l = fabricarLead({ status: 'nao_qualificado', qualificado: false })
    assert.equal(podeMudarStatus(l, 'em_conversa'), true)
    assert.equal(podeMudarStatus(l, 'perdido'), true)
    assert.equal(podeMudarStatus(l, 'novo'), false)
  })

  it('perdido reabre em em_conversa (e em novo só se qualificado)', () => {
    assert.deepEqual(transicoesPermitidas(fabricarLead({ status: 'perdido', qualificado: true })), [
      'novo',
      'em_conversa',
    ])
    assert.deepEqual(
      transicoesPermitidas(fabricarLead({ status: 'perdido', qualificado: false })),
      ['em_conversa'],
    )
  })

  it('convite_enviado e cadastrado são só do sistema: nenhuma saída', () => {
    assert.deepEqual(transicoesPermitidas(fabricarLead({ status: 'convite_enviado' })), [])
    assert.deepEqual(transicoesPermitidas(fabricarLead({ status: 'cadastrado' })), [])
    assert.equal(statusEhDoSistema('convite_enviado'), true)
    assert.equal(statusEhDoSistema('em_conversa'), false)
  })

  it('nenhum status transiciona para si mesmo', () => {
    for (const status of ['novo', 'em_conversa', 'perdido', 'nao_qualificado'] as const) {
      assert.equal(podeMudarStatus(fabricarLead({ status }), status), false)
    }
  })
})
