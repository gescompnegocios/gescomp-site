import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { contratosDaAgenda, encontrosDaAgenda } from './encontros-reais.ts'

test('agenda preserva o vínculo e o tema da contratação de cada encontro', () => {
  const alunos = [
    {
      id: 'a',
      nome: 'Ana',
      contratacoes: [{ id: 'c', tema_outro: 'Folha', tema_slug: null }],
      encontros: [
        {
          id: 'e',
          contratacao_id: 'c',
          numero: 1,
          inicio: '2026-01-01T12:00:00Z',
          fim: '2026-01-01T13:00:00Z',
          status: 'agendado',
          link_reuniao: null,
        },
      ],
    },
  ]
  assert.deepEqual(encontrosDaAgenda(alunos), [
    {
      id: 'e',
      alunoId: 'a',
      contratacao: 'c',
      aluno: 'Ana',
      tema: 'Folha',
      inicio: '2026-01-01T12:00:00Z',
      fim: '2026-01-01T13:00:00Z',
      status: 'agendado',
      remarcacoes: 0,
      link: '',
    },
  ])
})

test('sugere somente contratos de alunos ativos sem reserva ou pacote consumido', () => {
  const c = {
    id: 'a',
    tema_outro: 'Tema',
    tema_slug: null,
    status: 'aguardando_agendamento',
    encontros_total: 1,
    criado_em: '2026-01-01T00:00:00Z',
  }
  const consumido = { ...c, id: 'b' }
  const encerrado = { ...c, id: 'c', status: 'concluida' }
  const e = {
    id: 'e',
    contratacao_id: 'b',
    numero: 1,
    inicio: '2026-01-01T12:00:00Z',
    fim: '2026-01-01T13:00:00Z',
    status: 'realizado',
    link_reuniao: null,
  }
  assert.deepEqual(
    contratosDaAgenda([
      { nome: 'Ana', ativo: true, contratacoes: [c, consumido, encerrado], encontros: [e] },
      { nome: 'Bia', ativo: false, contratacoes: [c], encontros: [] },
    ]),
    [{ id: 'a', aluno: 'Ana', tema: 'Tema', criadoEm: c.criado_em }],
  )
})
