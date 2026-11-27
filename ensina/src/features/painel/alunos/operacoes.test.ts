import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { gerarCsv, neutralizarCelula } from './csv.ts'
import { filtrarAlunos, podeAgendar } from './operacoes.ts'
import type { Aluno } from './tipos.ts'

const aluno: Aluno = {
  id: 'aluno-1',
  nome: 'Ágata',
  email: 'agata@example.test',
  whatsapp: '11999990000',
  cidade: 'São Paulo',
  uf: 'SP',
  tema: 'CRC',
  formato: '4 encontros',
  progresso: '1 de 4',
  proximo_encontro: null,
  status: 'ativo',
  ativo: true,
  criado_em: '2026-11-01T10:00:00Z',
  respostas: {},
  contratacoes: [],
  encontros: [],
  materiais: [],
  nota: '',
}

describe('painel de alunos', () => {
  it('filtra por texto e status sem alterar a lista original', () => {
    assert.deepEqual(
      filtrarAlunos(
        [aluno, { ...aluno, id: '2', nome: 'Bia', ativo: false, status: 'inativo' }],
        'ágata',
        'ativo',
      ).map((a) => a.id),
      ['aluno-1'],
    )
  })

  it('exporta CSV com BOM e neutraliza fórmulas em células de texto', () => {
    assert.equal(neutralizarCelula('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`)
    const csv = gerarCsv([aluno])
    assert.ok(csv.startsWith('\uFEFF'))
    assert.match(csv, /Ágata/)
    assert.ok(csv.includes(';'))
  })

  it('desativação bloqueia agendamento no estado local', () => {
    assert.equal(podeAgendar({ ...aluno, ativo: false }), false)
    assert.equal(podeAgendar(aluno), true)
  })
})
