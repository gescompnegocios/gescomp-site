import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fabricarLead } from './apoio-de-teste.ts'
import {
  FILTROS_PADRAO,
  acharPorCodigo,
  consultarLeads,
  contarNaoVistos,
  diaDeBrasilia,
  ordenarLeads,
  primeiroDiaDoPeriodo,
  temFiltroAtivo,
  type Filtros,
} from './filtros.ts'
import { formatarTelefone, normalizarCodigo } from './texto.ts'
import type { Lead } from './tipos.ts'

const AGORA = new Date('2026-11-21T15:00:00.000Z') // 12:00 em Brasília
const f = (p: Partial<Filtros> = {}): Filtros => ({ ...FILTROS_PADRAO, ...p })

const maria = fabricarLead({
  id: 'a',
  codigo: 'GE-4F7K',
  nome: 'Maria Fernanda Souza',
  whatsapp: '5579900000012',
  email: 'maria@example.com',
  pontuacao: 100,
  criado_em: '2026-11-21T14:00:00.000Z',
  visto_em: null,
})
const joao = fabricarLead({
  id: 'b',
  codigo: 'GE-9PX3',
  nome: 'João Pedro Álvares',
  whatsapp: '5511900000027',
  email: null,
  tema_slug: 'simples-nacional',
  pontuacao: 40,
  qualificado: false,
  status: 'nao_qualificado',
  criado_em: '2026-11-18T12:00:00.000Z',
  visto_em: '2026-11-18T13:00:00.000Z',
})
const ana = fabricarLead({
  id: 'c',
  codigo: 'GE-K82M',
  nome: 'Ana Beatriz Lima',
  email: 'ana@example.com',
  whatsapp: '5579900000034',
  tema_slug: null,
  tema_outro: 'Planejamento tributário',
  status: 'em_conversa',
  pontuacao: 65,
  criado_em: '2026-10-25T12:00:00.000Z',
  visto_em: '2026-10-25T13:00:00.000Z',
})
const rui = fabricarLead({
  id: 'd',
  codigo: 'GE-T6HW',
  nome: 'Rui Costa',
  email: 'rui@example.com',
  status: 'perdido',
  pontuacao: 65,
  criado_em: '2026-11-10T12:00:00.000Z',
  visto_em: '2026-11-10T13:00:00.000Z',
})
const todos: Lead[] = [joao, ana, maria, rui]
const ids = (ls: Lead[]) => ls.map((l) => l.id)

describe('filtros', () => {
  it('o padrão mostra só Novos e Em conversa', () => {
    assert.deepEqual(ids(consultarLeads(todos, f(), AGORA).itens).sort(), ['a', 'c'])
  })
  it('filtra por um status específico e por todos', () => {
    assert.deepEqual(ids(consultarLeads(todos, f({ status: 'perdido' }), AGORA).itens), ['d'])
    assert.equal(consultarLeads(todos, f({ status: 'todos' }), AGORA).itens.length, 4)
  })
  it('filtra por qualificado sim e não', () => {
    const t = f({ status: 'todos' })
    assert.deepEqual(ids(consultarLeads(todos, { ...t, qualificado: 'nao' }, AGORA).itens), ['b'])
    assert.equal(consultarLeads(todos, { ...t, qualificado: 'sim' }, AGORA).itens.length, 3)
  })
  it('filtra por tema, inclusive "Outro assunto"', () => {
    const t = f({ status: 'todos' })
    assert.deepEqual(ids(consultarLeads(todos, { ...t, tema: 'simples-nacional' }, AGORA).itens), [
      'b',
    ])
    assert.deepEqual(ids(consultarLeads(todos, { ...t, tema: 'outro' }, AGORA).itens), ['c'])
  })
  it('filtra só os não vistos', () => {
    const r = consultarLeads(todos, f({ status: 'todos', soNaoVistos: true }), AGORA)
    assert.deepEqual(ids(r.itens), ['a'])
    assert.equal(contarNaoVistos(todos), 1)
  })
  it('período usa os dias de Brasília', () => {
    const t = f({ status: 'todos' })
    assert.deepEqual(ids(consultarLeads(todos, { ...t, periodo: 'hoje' }, AGORA).itens), ['a'])
    assert.deepEqual(ids(consultarLeads(todos, { ...t, periodo: '7dias' }, AGORA).itens), [
      'a',
      'b',
    ])
    assert.deepEqual(ids(consultarLeads(todos, { ...t, periodo: '30dias' }, AGORA).itens), [
      'a',
      'b',
      'd',
      'c',
    ])
  })
  it('00:30 UTC do dia 21 ainda é dia 20 em Brasília (fuso, não UTC)', () => {
    assert.equal(diaDeBrasilia('2026-11-21T00:30:00Z'), '2026-11-20')
    assert.equal(diaDeBrasilia('2026-11-21T03:00:00Z'), '2026-11-21')
    assert.equal(primeiroDiaDoPeriodo('7dias', AGORA), '2026-11-15')
    assert.equal(primeiroDiaDoPeriodo('30dias', AGORA), '2026-10-23')
    assert.equal(primeiroDiaDoPeriodo('todos', AGORA), null)
  })
  it('detecta filtro ativo (a ordem não conta)', () => {
    assert.equal(temFiltroAtivo(f()), false)
    assert.equal(temFiltroAtivo(f({ ordem: 'antigos' })), false)
    assert.equal(temFiltroAtivo(f({ busca: 'x' })), true)
    assert.equal(temFiltroAtivo(f({ status: 'todos' })), true)
  })
})

describe('busca', () => {
  const t = f({ status: 'todos' })
  const achar = (busca: string) => ids(consultarLeads(todos, { ...t, busca }, AGORA).itens)

  it('por nome, sem acento nem maiúsculas', () => {
    assert.deepEqual(achar('joao alvares'), ['b'])
    assert.deepEqual(achar('JOÃO'), ['b'])
    assert.deepEqual(achar('maria sousa'), [])
    assert.deepEqual(achar('fernanda'), ['a'])
  })
  it('por e-mail', () => {
    assert.deepEqual(achar('maria@example'), ['a'])
  })
  it('por WhatsApp com ou sem máscara, com ou sem 55', () => {
    assert.deepEqual(achar('(11) 90000-0027'), ['b'])
    assert.deepEqual(achar('11900000027'), ['b'])
    assert.deepEqual(achar('5511900000027'), ['b'])
    assert.deepEqual(achar('0027'), ['b'])
    assert.deepEqual(achar('12'), []) // menos de 3 dígitos não busca
  })
  it('por código completo: normaliza maiúsculas, espaços e hífen', () => {
    for (const q of ['GE-4F7K', 'ge-4f7k', ' ge 4f7k ', 'GE4F7K', '4f7k', 'ge–4f7k']) {
      const r = consultarLeads(todos, { ...t, busca: q }, AGORA)
      assert.deepEqual(ids(r.itens), ['a'], q)
      assert.equal(r.achadoPorCodigo?.id, 'a')
    }
  })
  it('o código achado direto ignora os filtros (ficha perdida e fora do período)', () => {
    const filtros = f({ busca: 'ge-t6hw', status: 'novo', periodo: 'hoje', qualificado: 'nao' })
    const r = consultarLeads(todos, filtros, AGORA)
    assert.deepEqual(ids(r.itens), ['d'])
    assert.equal(r.achadoPorCodigo?.codigo, 'GE-T6HW')
  })
  it('código parcial cai na busca de texto, respeitando os filtros', () => {
    assert.deepEqual(achar('ge-4f'), ['a'])
    assert.deepEqual(achar('4f7'), ['a'])
    assert.deepEqual(ids(consultarLeads(todos, f({ busca: 'ge-t6' }), AGORA).itens), []) // perdido some do padrão
  })
  it('código inexistente não acha nada', () => {
    assert.deepEqual(achar('GE-ZZZZ'), [])
    assert.equal(acharPorCodigo(todos, 'GE-ZZZZ'), null)
  })
  it('várias palavras: todas precisam aparecer', () => {
    assert.deepEqual(achar('maria souza'), ['a'])
    assert.deepEqual(achar('maria costa'), [])
  })
  it('normalizarCodigo recusa o que não é código', () => {
    assert.equal(normalizarCodigo('Luiz'), null) // L e I não existem no alfabeto dos códigos
    assert.equal(normalizarCodigo('GE-4F7'), null)
    assert.equal(normalizarCodigo('GE-4F7K9'), null)
    assert.equal(normalizarCodigo(''), null)
    assert.equal(normalizarCodigo('  ge 9px3 '), 'GE-9PX3')
  })
})

describe('ordenação', () => {
  it('por data, mais recentes e mais antigos', () => {
    assert.deepEqual(ids(ordenarLeads(todos, 'recentes')), ['a', 'b', 'd', 'c'])
    assert.deepEqual(ids(ordenarLeads(todos, 'antigos')), ['c', 'd', 'b', 'a'])
  })
  it('por pontuação, com desempate pelo mais recente', () => {
    assert.deepEqual(ids(ordenarLeads(todos, 'pontos_desc')), ['a', 'd', 'c', 'b'])
    // pontos_asc: 40 (b), depois os dois de 65 (o mais recente, d, primeiro) e por fim 100 (a)
    assert.deepEqual(ids(ordenarLeads(todos, 'pontos_asc')), ['b', 'd', 'c', 'a'])
  })
  it('não altera a lista original', () => {
    const copia = [...todos]
    ordenarLeads(todos, 'pontos_asc')
    assert.deepEqual(todos, copia)
  })
  it('consultarLeads aplica a ordem escolhida', () => {
    const r = consultarLeads(todos, f({ status: 'todos', ordem: 'pontos_desc' }), AGORA)
    assert.deepEqual(ids(r.itens), ['a', 'd', 'c', 'b'])
  })
})

describe('telefone', () => {
  it('formata celular e fixo, e devolve o original se não reconhecer', () => {
    assert.equal(formatarTelefone('5579900000012'), '(79) 90000-0012')
    assert.equal(formatarTelefone('557932221111'), '(79) 3222-1111')
    assert.equal(formatarTelefone('123'), '123')
  })
})
