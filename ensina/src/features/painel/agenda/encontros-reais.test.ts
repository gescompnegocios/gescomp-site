import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { encontrosDaAgenda } from './encontros-reais.ts'

test('agenda preserva o vínculo e o tema da contratação de cada encontro', () => {
  const alunos = [{ id: 'a', nome: 'Ana', contratacoes: [{ id: 'c', tema_outro: 'Folha', tema_slug: null }], encontros: [{ id: 'e', contratacao_id: 'c', numero: 1, inicio: '2026-01-01T12:00:00Z', fim: '2026-01-01T13:00:00Z', status: 'agendado', link_reuniao: null }] }]
  assert.deepEqual(encontrosDaAgenda(alunos), [{ id: 'e', alunoId: 'a', contratacao: 'c', aluno: 'Ana', tema: 'Folha', inicio: '2026-01-01T12:00:00Z', fim: '2026-01-01T13:00:00Z', status: 'agendado', remarcacoes: 0, link: '' }])
})
