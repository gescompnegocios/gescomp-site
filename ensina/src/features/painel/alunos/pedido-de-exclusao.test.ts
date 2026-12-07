import assert from 'node:assert/strict'
import { test } from 'node:test'
import { descreverPedido, hojeEmBrasilia, reembolsoPendente, type PedidoDaFila } from './pedido-de-exclusao.ts'

const base: PedidoDaFila = {
  aluno_id: 'a', solicitada_em: '2026-12-07T12:00:00Z', modalidade: 'sem_credito', creditos_reembolso: 0,
  valor_reembolso: 0, creditos_renunciados: 0, reembolso_feito_em: null, alunos: { nome: 'Aluno' },
}

test('só a desistência sem "reembolso feito" trava a conclusão', () => {
  assert.equal(reembolsoPendente(base), false)
  assert.equal(reembolsoPendente({ ...base, modalidade: 'renuncia', creditos_renunciados: 2 }), false)
  assert.equal(reembolsoPendente({ ...base, modalidade: 'arrependimento', creditos_reembolso: 3, valor_reembolso: 300 }), true)
  assert.equal(reembolsoPendente({ ...base, modalidade: 'arrependimento', creditos_reembolso: 3, reembolso_feito_em: '2026-12-08' }), false)
})

test('descreve a modalidade, os créditos e o valor', () => {
  assert.equal(descreverPedido(base), null)
  assert.equal(descreverPedido({ ...base, modalidade: 'renuncia', creditos_renunciados: 1 }), 'Renúncia a 1 crédito, sem reembolso.')
  const d = descreverPedido({ ...base, modalidade: 'arrependimento', creditos_reembolso: 3, valor_reembolso: 300, creditos_renunciados: 2 })
  assert.match(d ?? '', /devolver R\$\s300,00 \(3 créditos não usados\) pela InfinitePay, fora do sistema/)
  assert.match(d ?? '', /Renúncia a 2 créditos de compras mais antigas/)
  assert.match(d ?? '', /Reembolso ainda não feito\.$/)
  assert.match(descreverPedido({ ...base, modalidade: 'arrependimento', creditos_reembolso: 1, valor_reembolso: 50, reembolso_feito_em: '2026-12-08' }) ?? '', /Reembolso feito em 08\/12\/2026\.$/)
})

test('a data de hoje usa o dia de Brasília, não o de Greenwich', () => {
  assert.equal(hojeEmBrasilia(new Date('2026-12-08T01:30:00Z')), '2026-12-07')
  assert.equal(hojeEmBrasilia(new Date('2026-12-08T03:00:00Z')), '2026-12-08')
})
