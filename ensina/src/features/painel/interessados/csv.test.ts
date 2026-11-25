import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fabricarLead } from './apoio-de-teste.ts'
import { BOM, CABECALHO_DO_CSV, celulaSegura, gerarCsv, nomeDoArquivoCsv } from './csv.ts'

describe('celulaSegura', () => {
  it('texto simples fica como está', () => {
    assert.equal(celulaSegura('Maria'), 'Maria')
    assert.equal(celulaSegura(null), '')
    assert.equal(celulaSegura(undefined), '')
    assert.equal(celulaSegura(80), '80')
  })
  it('escapa ponto e vírgula, aspas e quebras de linha', () => {
    assert.equal(celulaSegura('a;b'), '"a;b"')
    assert.equal(celulaSegura('disse "oi"'), '"disse ""oi"""')
    assert.equal(celulaSegura('linha 1\nlinha 2'), '"linha 1\nlinha 2"')
    assert.equal(celulaSegura('linha 1\r\nlinha 2'), '"linha 1\r\nlinha 2"')
  })
  it('neutraliza fórmula: prefixa apóstrofo em = + - @ (e tabulação)', () => {
    assert.equal(celulaSegura('=SOMA(A1:A2)'), "'=SOMA(A1:A2)")
    assert.equal(celulaSegura('+5511999999999'), "'+5511999999999")
    assert.equal(celulaSegura('-2+3'), "'-2+3")
    assert.equal(celulaSegura('@usuario'), "'@usuario")
    assert.equal(celulaSegura('\t=1+1'), "'\t=1+1")
  })
  it('fórmula com ponto e vírgula: apóstrofo e depois aspas, na ordem certa', () => {
    assert.equal(
      celulaSegura('=HYPERLINK("http://x";"clique")'),
      '"\'=HYPERLINK(""http://x"";""clique"")"',
    )
  })
  it('só o início conta: igual no meio do texto não recebe apóstrofo', () => {
    assert.equal(celulaSegura('a=b'), 'a=b')
    assert.equal(celulaSegura('R$ 150 - 1 encontro'), 'R$ 150 - 1 encontro')
  })
})

describe('gerarCsv', () => {
  const lead = fabricarLead({
    nome: 'Ana; "Bia" Souza',
    dificuldade: '=CMD|"/c calc"!A1',
    observacoes: 'Ligar na terça;\nlevar proposta',
    // 21/11/2026 02:30 UTC ainda é dia 20 em Brasília
    criado_em: '2026-11-21T02:30:00.000Z',
    utm: { utm_source: 'instagram', utm_campaign: 'mentoria-novembro' },
  })
  const csv = gerarCsv([
    lead,
    fabricarLead({
      codigo: 'GE-9PX3',
      status: 'em_conversa',
      visto_em: '2026-11-21T15:00:00.000Z',
    }),
  ])

  it('começa com o BOM do UTF-8 (os bytes EF BB BF)', () => {
    assert.equal(csv.startsWith(BOM), true)
    assert.deepEqual([...Buffer.from(csv, 'utf8').subarray(0, 3)], [0xef, 0xbb, 0xbf])
  })
  it('usa ponto e vírgula e CRLF; cabeçalho primeiro', () => {
    const [primeira] = csv.slice(1).split('\r\n')
    assert.equal(primeira, CABECALHO_DO_CSV.join(';'))
    assert.equal(csv.endsWith('\r\n'), true)
  })
  it('data em dd/mm/aaaa no fuso de Brasília (não o dia do UTC)', () => {
    assert.match(csv, /GE-4F7K;20\/11\/2026;/)
  })
  it('escapa ; e aspas do nome e quebra de linha da anotação', () => {
    assert.match(csv, /"Ana; ""Bia"" Souza"/)
    assert.match(csv, /"Ligar na terça;\nlevar proposta"/)
  })
  it('a dificuldade que começa com = vira texto (sem fórmula injetável)', () => {
    assert.match(csv, /"'=CMD\|""\/c calc""!A1"/)
    // nenhuma célula do arquivo começa com um caractere de fórmula
    const celulas = csv.slice(1).split(/\r\n|;/)
    for (const c of celulas) assert.doesNotMatch(c, /^[=+\-@]/, c)
  })
  it('status e qualificado em português; visto com data', () => {
    assert.match(csv, /;Sim;80;Novo;instagram;mentoria-novembro;Não;/)
    assert.match(csv, /;Em conversa;instagram;;Sim, em 21\/11\/2026 às 12:00;/)
  })
  it('WhatsApp sai formatado e não vira número científico', () => {
    assert.match(csv, /;\(79\) 90000-0012;/)
  })
  it('lista vazia gera só o cabeçalho', () => {
    assert.equal(gerarCsv([]), BOM + CABECALHO_DO_CSV.join(';') + '\r\n')
  })
  it('nome do arquivo usa a data de Brasília', () => {
    assert.equal(nomeDoArquivoCsv(new Date('2026-11-21T02:30:00Z')), 'interessados-2026-11-20.csv')
    assert.equal(nomeDoArquivoCsv(new Date('2026-11-21T15:00:00Z')), 'interessados-2026-11-21.csv')
  })
})
