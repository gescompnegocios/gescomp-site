import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criarEncontro, moverEncontro } from '../../painel/agenda/encontros-simulados.ts'
import {
  LIMITE_DA_DUVIDA,
  LIMITE_DO_ASSUNTO,
  OUTRO_ASSUNTO,
  validarAssuntoDoEncontro,
} from './assunto-do-encontro.ts'

const catalogo = [
  { slug: 'fluxo-de-caixa', titulo: 'Fluxo de caixa', ativo: true },
  { slug: 'tema-aposentado', titulo: 'Tema desativado', ativo: false },
]
const vazio = { tema: '', outro: '', duvida: '' }

test('tema ativo conserva slug e título; dúvida em branco é opcional', () => {
  assert.deepEqual(
    validarAssuntoDoEncontro({ ...vazio, tema: 'fluxo-de-caixa', duvida: '   ' }, catalogo),
    { ok: true, assunto: { tema: 'Fluxo de caixa', temaSlug: 'fluxo-de-caixa', duvida: null } },
  )
})

test('sem tema, desativado ou desconhecido não confirma encontro', () => {
  for (const tema of ['', 'tema-aposentado', 'nao-existe']) {
    const resultado = validarAssuntoDoEncontro({ ...vazio, tema }, catalogo)
    assert.ok(!resultado.ok && resultado.erros.tema)
  }
})

test('Outro assunto exige texto e dúvida aceita quebras de linha', () => {
  const semAssunto = validarAssuntoDoEncontro({ ...vazio, tema: OUTRO_ASSUNTO, outro: '   ' }, [])
  assert.ok(!semAssunto.ok && semAssunto.erros.outro)
  const resultado = validarAssuntoDoEncontro(
    {
      tema: OUTRO_ASSUNTO,
      outro: '  Fechamento   mensal  ',
      duvida: '  Como revisar o mês?\nE os lançamentos anteriores? ',
    },
    [],
  )
  assert.deepEqual(resultado, {
    ok: true,
    assunto: {
      tema: 'Fechamento mensal',
      temaSlug: null,
      duvida: 'Como revisar o mês?\nE os lançamentos anteriores?',
    },
  })
})

test('validação do encontro limita textos longos e não usa rascunho Outro para tema normal', () => {
  const longo = validarAssuntoDoEncontro(
    {
      tema: OUTRO_ASSUNTO,
      outro: 'A'.repeat(LIMITE_DO_ASSUNTO + 1),
      duvida: 'B'.repeat(LIMITE_DA_DUVIDA + 1),
    },
    [],
  )
  assert.ok(!longo.ok && longo.erros.outro && longo.erros.duvida)
  const regular = validarAssuntoDoEncontro(
    {
      tema: 'fluxo-de-caixa',
      outro: 'rascunho não utilizado',
      duvida: 'Quero revisar os relatórios.',
    },
    catalogo,
  )
  assert.ok(regular.ok && regular.assunto.tema === 'Fluxo de caixa')
})

test('remarcar um encontro preserva assunto e pergunta por reserva', () => {
  const e = criarEncontro([], 'simulado', '2026-12-01T15:00:00Z')
  const detalhes = { tema: 'Fluxo de caixa', temaSlug: 'fluxo-de-caixa', duvida: 'Como conciliar?' }
  const [movido] = moverEncontro([{ ...e, ...detalhes }], e.id, '2026-12-02T15:00:00Z')
  assert.equal(movido?.tema, detalhes.tema)
  assert.equal(movido?.temaSlug, detalhes.temaSlug)
  assert.equal(movido?.duvida, detalhes.duvida)
  assert.equal(movido?.inicio, '2026-12-02T15:00:00Z')
})
