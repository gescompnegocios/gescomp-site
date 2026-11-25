/** Testes das funções puras do funil: qualificação, pontuação, mensagem e catálogo. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CRC_SITUACOES,
  DIFICULDADE_MINIMA,
  INVESTIMENTO,
  OPCOES_POR_CAMPO,
  PASSOS,
  PERFIS,
  QUANDO,
  TEMAS,
  TEMA_OUTRO,
  calcularPontuacao,
  estaQualificado,
  montarMensagemWhatsApp,
  primeiroNome,
  tituloDoTema,
} from './funil.ts'
import { MODULOS, TEMAS_COMPLEMENTARES } from './modulos.ts'

describe('qualificação (funil-de-perguntas.md)', () => {
  for (const q of QUANDO) {
    for (const i of INVESTIMENTO) {
      const esperado = q.id !== 'pesquisando' && i.id !== 'nao_no_momento'
      it(`quando=${q.id} + investimento=${i.id} => ${esperado ? 'qualificado' : 'não qualificado'}`, () => {
        assert.equal(estaQualificado({ quando: q.id, investimento: i.id }), esperado)
      })
    }
  }

  it('resposta vazia ou desconhecida não qualifica', () => {
    assert.equal(estaQualificado({ quando: '', investimento: 'sim' }), false)
    assert.equal(estaQualificado({ quando: 'o_quanto_antes', investimento: 'x' }), false)
  })

  it('a regra vem das opções: só "pesquisando" e "não no momento" desqualificam', () => {
    assert.deepEqual(
      QUANDO.filter((o) => o.desqualifica).map((o) => o.id),
      ['pesquisando'],
    )
    assert.deepEqual(
      INVESTIMENTO.filter((o) => o.desqualifica).map((o) => o.id),
      ['nao_no_momento'],
    )
  })
})

describe('pontuação', () => {
  const longa = 'x'.repeat(DIFICULDADE_MINIMA)
  it('quando: 40, 25 e 0; investimento: 40, 20 e 0', () => {
    assert.deepEqual(
      QUANDO.map((o) => o.pontos),
      [40, 25, 0],
    )
    assert.deepEqual(
      INVESTIMENTO.map((o) => o.pontos),
      [40, 20, 0],
    )
  })
  it('máximo de 100 e mínimo de 0', () => {
    assert.equal(
      calcularPontuacao({ quando: 'o_quanto_antes', investimento: 'sim', dificuldade: longa }),
      100,
    )
    assert.equal(
      calcularPontuacao({
        quando: 'pesquisando',
        investimento: 'nao_no_momento',
        dificuldade: 'a',
      }),
      0,
    )
  })
  it('dificuldade vale +20 só a partir de 30 caracteres (espaços nas pontas não contam)', () => {
    const base = { quando: 'proximas_semanas', investimento: 'entender' }
    assert.equal(calcularPontuacao({ ...base, dificuldade: 'x'.repeat(29) }), 45)
    assert.equal(calcularPontuacao({ ...base, dificuldade: 'x'.repeat(30) }), 65)
    assert.equal(calcularPontuacao({ ...base, dificuldade: `  ${'x'.repeat(29)}  ` }), 45)
  })
  it('conta letras acentuadas como um caractere', () => {
    const base = { quando: 'pesquisando', investimento: 'nao_no_momento' }
    assert.equal(calcularPontuacao({ ...base, dificuldade: 'ç'.repeat(30) }), 20)
  })
  it('perfil e CRC não entram na regra nem na pontuação (só preparam a Gabriela)', () => {
    for (const o of [...PERFIS, ...CRC_SITUACOES]) {
      assert.equal('desqualifica' in o, false, o.id)
      assert.equal('pontos' in o, false, o.id)
    }
    const respostas = { quando: 'o_quanto_antes', investimento: 'sim', dificuldade: 'a' }
    for (const perfil of PERFIS) {
      for (const crc of CRC_SITUACOES) {
        const completas = { ...respostas, perfil: perfil.id, crc_situacao: crc.id }
        assert.equal(estaQualificado(completas), true)
        assert.equal(calcularPontuacao(completas), 80)
      }
    }
  })
})

describe('mensagem do WhatsApp', () => {
  const base = { nome: 'Maria Souza', codigo: 'GE-4K7Q', tema: 'MEI na prática' }
  it('traz nome, código, tema e perfil', () => {
    const m = montarMensagemWhatsApp({ ...base, perfilId: 'recem_formado' })
    assert.equal(
      m,
      'Olá, Gabriela! Sou Maria Souza e respondi o questionário da GESCOMP Ensina ' +
        '(código GE-4K7Q). Tenho interesse no tema MEI na prática. Sou recém-formado(a).',
    )
  })
  it('cada perfil gera uma frase terminada em ponto', () => {
    for (const p of PERFIS) {
      const m = montarMensagemWhatsApp({ ...base, perfilId: p.id })
      assert.ok(m.endsWith(p.frase) && p.frase.endsWith('.'))
    }
  })
  it('título do tema: catálogo, texto livre ou "Outro assunto"', () => {
    assert.equal(tituloDoTema({ tema_id: 'simples-nacional', tema_outro: '' }), 'Simples Nacional')
    assert.equal(
      tituloDoTema({ tema_id: TEMA_OUTRO, tema_outro: '  reforma tributária ' }),
      'reforma tributária',
    )
    assert.equal(tituloDoTema({ tema_id: TEMA_OUTRO, tema_outro: '   ' }), 'Outro assunto')
  })
  it('primeiro nome', () => {
    assert.equal(primeiroNome('  Maria   de Souza '), 'Maria')
    assert.equal(primeiroNome(''), '')
  })
})

describe('catálogo', () => {
  it('os 12 temas seguem os títulos de config/modulos.ts (6 módulos + 6 complementares)', () => {
    const esperado = [...MODULOS.map((m) => m.titulo), ...TEMAS_COMPLEMENTARES.map((t) => t.titulo)]
    assert.deepEqual(
      TEMAS.map((t) => t.rotulo),
      esperado,
    )
    assert.equal(TEMAS.filter((t) => t.tipo === 'modulo').length, 6)
    assert.equal(TEMAS.filter((t) => t.tipo === 'complementar').length, 6)
  })
  it('o tema tem a opção "Outro assunto" no fim', () => {
    const o = OPCOES_POR_CAMPO.tema_id
    assert.equal(o.length, 13)
    assert.equal(o[12]?.id, TEMA_OUTRO)
  })
  it('são 7 passos na ordem do pacote, o último é o de contato', () => {
    assert.deepEqual(
      PASSOS.map((p) => (p.tipo === 'contato' ? 'contato' : p.campo)),
      ['perfil', 'crc_situacao', 'tema_id', 'dificuldade', 'quando', 'investimento', 'contato'],
    )
  })
  it('ids únicos dentro de cada lista', () => {
    for (const lista of Object.values(OPCOES_POR_CAMPO)) {
      const ids = lista.map((o) => o.id)
      assert.equal(new Set(ids).size, ids.length)
    }
  })
})
