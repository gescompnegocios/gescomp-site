/** Testes do arquivo .ics: formato RFC 5545, horário de Brasília, UID fixo e SEQUENCE. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import {
  criarIcs,
  dobrarLinha,
  enderecoDeDadosIcs,
  escaparTextoIcs,
  linkGoogleAgenda,
  uidDoEncontro,
} from './ics.ts'
import type { DadosEncontroIcs } from './ics.ts'

const ID = '00000000-0000-4000-8000-000000000001'

const base: DadosEncontroIcs = {
  id: ID,
  tema: 'Folha de Pagamento',
  inicio: '2026-11-25T19:00:00-03:00', // 19:00 em Brasília
  remarcacoes: 0,
  linkReuniao: 'https://zoom.example.com/j/0000000000',
  urlAreaAluno: 'https://ensina.gescompnegocios.com.br/aluno',
  numero: 1,
  encontrosTotal: 3,
  geradoEm: '2026-11-20T12:00:00Z',
}

/** Desfaz a dobra de linhas (RFC 5545, 3.1) e separa em linhas. */
function desdobrar(ics: string): string[] {
  return ics.replace(/\r\n[ \t]/g, '').split('\r\n')
}

describe('criarIcs: estrutura e formato', () => {
  const ics = criarIcs(base)

  it('usa CRLF em todas as quebras de linha e termina com CRLF', () => {
    assert.ok(ics.endsWith('\r\n'))
    assert.doesNotMatch(ics.replace(/\r\n/g, ''), /[\r\n]/, 'há CR ou LF solto')
  })

  it('tem os blocos e as propriedades obrigatórias', () => {
    const linhas = desdobrar(ics)
    assert.equal(linhas[0], 'BEGIN:VCALENDAR')
    assert.equal(linhas.at(-2), 'END:VCALENDAR')
    assert.equal(linhas.at(-1), '', 'depois do último CRLF não há mais nada')
    for (const esperado of [
      'VERSION:2.0',
      'PRODID:-//GESCOMP//GESCOMP Ensina//PT-BR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:encontro-${ID}@gescompnegocios.com.br`,
      'DTSTAMP:20261120T120000Z',
      'SEQUENCE:0',
      'SUMMARY:Mentoria GESCOMP Ensina: Folha de Pagamento',
      'LOCATION:https://zoom.example.com/j/0000000000',
      'URL:https://zoom.example.com/j/0000000000',
      'STATUS:CONFIRMED',
      'END:VEVENT',
    ]) {
      assert.ok(linhas.includes(esperado), `faltou a linha ${esperado}`)
    }
  })

  it('nenhuma linha passa de 75 octetos', () => {
    for (const linha of ics.split('\r\n')) {
      assert.ok(new TextEncoder().encode(linha).length <= 75, `linha longa: ${linha}`)
    }
  })

  it('a descrição leva o link da área do aluno e o do Zoom', () => {
    const descricao = desdobrar(ics).find((l) => l.startsWith('DESCRIPTION:'))!
    assert.ok(descricao.includes('Encontro 1 de 3.'))
    assert.ok(descricao.includes('Área do aluno: https://ensina.gescompnegocios.com.br/aluno'))
    assert.ok(descricao.includes('Link do Zoom: https://zoom.example.com/j/0000000000'))
  })
})

describe('criarIcs: horário de Brasília e duração', () => {
  it('19:00 em Brasília vira 22:00 UTC, com 90 minutos de duração', () => {
    const linhas = desdobrar(criarIcs(base))
    assert.ok(linhas.includes('DTSTART:20261125T220000Z'))
    assert.ok(linhas.includes('DTEND:20261125T233000Z'))
  })

  it('o horário está certo no verão e no inverno (Brasília não tem horário de verão desde 2019)', () => {
    const verao = desdobrar(criarIcs({ ...base, inicio: '2027-01-15T19:00:00-03:00' }))
    const inverno = desdobrar(criarIcs({ ...base, inicio: '2027-07-15T19:00:00-03:00' }))
    assert.ok(verao.includes('DTSTART:20270115T220000Z'))
    assert.ok(inverno.includes('DTSTART:20270715T220000Z'))
  })

  it('o instante vindo do banco em UTC (timestamptz) não muda', () => {
    const linhas = desdobrar(criarIcs({ ...base, inicio: '2026-11-25T22:00:00+00:00' }))
    assert.ok(linhas.includes('DTSTART:20261125T220000Z'))
  })

  it('usa o fim do encontro quando informado', () => {
    const linhas = desdobrar(criarIcs({ ...base, fim: '2026-11-25T20:45:00-03:00' }))
    assert.ok(linhas.includes('DTEND:20261125T234500Z'))
  })

  it('recusa fim antes do início e datas inválidas', () => {
    assert.throws(() => criarIcs({ ...base, fim: '2026-11-25T18:00:00-03:00' }), /fim do encontro/)
    assert.throws(() => criarIcs({ ...base, inicio: 'ontem' }), /Início inválido/)
    assert.throws(() => criarIcs({ ...base, duracaoMinutos: 0 }), /Duração inválida/)
  })
})

describe('criarIcs: UID fixo e SEQUENCE', () => {
  it('o UID não muda quando o encontro é remarcado, e o SEQUENCE acompanha as remarcações', () => {
    const original = desdobrar(criarIcs({ ...base, remarcacoes: 0 }))
    const remarcado = desdobrar(
      criarIcs({
        ...base,
        remarcacoes: 2,
        inicio: '2026-11-27T18:00:00-03:00',
        geradoEm: '2026-11-21T09:00:00Z',
      }),
    )
    const uid = (l: string[]) => l.find((x) => x.startsWith('UID:'))
    assert.equal(uid(original), uid(remarcado))
    assert.ok(original.includes('SEQUENCE:0'))
    assert.ok(remarcado.includes('SEQUENCE:2'))
    assert.ok(remarcado.includes('DTSTART:20261127T210000Z'))
  })

  it('o mesmo encontro sempre gera o mesmo UID; encontros diferentes, UIDs diferentes', () => {
    assert.equal(uidDoEncontro(ID), uidDoEncontro(ID))
    assert.notEqual(uidDoEncontro(ID), uidDoEncontro('00000000-0000-4000-8000-000000000002'))
  })

  it('recusa id com caracteres que quebrariam o arquivo', () => {
    assert.throws(() => uidDoEncontro('abc\r\nATTENDEE:x'), /Id do encontro inválido/)
    assert.throws(() => criarIcs({ ...base, id: '' }), /Id do encontro inválido/)
  })

  it('SEQUENCE nunca é negativo nem fracionado', () => {
    assert.ok(desdobrar(criarIcs({ ...base, remarcacoes: -3 })).includes('SEQUENCE:0'))
    assert.ok(desdobrar(criarIcs({ ...base, remarcacoes: 1.9 })).includes('SEQUENCE:1'))
  })
})

describe('criarIcs: escape e dobra de linhas', () => {
  it('escapa barra, ponto e vírgula, vírgula e quebra de linha', () => {
    assert.equal(escaparTextoIcs('a\\b;c,d\ne'), 'a\\\\b\\;c\\,d\\ne')
  })

  it('texto de pessoa não consegue criar propriedades novas no arquivo', () => {
    const ics = criarIcs({ ...base, tema: 'Tema\r\nATTENDEE:mailto:x@example.com\r\nEND:VEVENT' })
    const linhas = desdobrar(ics)
    assert.ok(!linhas.some((l) => l.startsWith('ATTENDEE')))
    assert.equal(linhas.filter((l) => l === 'END:VEVENT').length, 1)
    assert.ok(
      linhas
        .find((l) => l.startsWith('SUMMARY:'))!
        .includes('Tema ATTENDEE:mailto:x@example.com END:VEVENT'),
    )
  })

  it('link que não é http(s) é ignorado (nada de LOCATION/URL)', () => {
    const linhas = desdobrar(criarIcs({ ...base, linkReuniao: 'javascript:alert(1)' }))
    assert.ok(!linhas.some((l) => l.startsWith('LOCATION') || l.startsWith('URL:')))
  })

  it('dobra linhas longas sem partir caracteres de 2 e 3 bytes e sem perder nada', () => {
    const tema = 'Ação de gestão e conciliação contábil — módulo avançado '.repeat(6).trim()
    const ics = criarIcs({ ...base, tema })
    const decodificador = new TextDecoder('utf-8', { fatal: true })
    for (const linha of ics.split('\r\n')) {
      const bytes = new TextEncoder().encode(linha)
      assert.ok(bytes.length <= 75)
      decodificador.decode(bytes) // lança se um caractere foi partido
    }
    assert.ok(ics.includes('\r\n '), 'esperava linha dobrada')
    const resumo = desdobrar(ics).find((l) => l.startsWith('SUMMARY:'))!
    assert.equal(resumo, `SUMMARY:Mentoria GESCOMP Ensina: ${tema}`)
  })

  it('dobrarLinha: linha curta não muda; limite exato de 75 octetos não dobra; 76 dobra', () => {
    assert.equal(dobrarLinha('curta'), 'curta')
    assert.equal(dobrarLinha('x'.repeat(75)), 'x'.repeat(75))
    assert.equal(dobrarLinha('x'.repeat(76)), `${'x'.repeat(75)}\r\n x`)
  })
})

describe('linkGoogleAgenda', () => {
  const url = new URL(linkGoogleAgenda(base))
  it('aponta para o Google Agenda com título, datas em UTC e fuso de Brasília', () => {
    assert.equal(url.origin + url.pathname, 'https://calendar.google.com/calendar/render')
    assert.equal(url.searchParams.get('action'), 'TEMPLATE')
    assert.equal(url.searchParams.get('text'), 'Mentoria GESCOMP Ensina: Folha de Pagamento')
    assert.equal(url.searchParams.get('dates'), '20261125T220000Z/20261125T233000Z')
    assert.equal(url.searchParams.get('ctz'), 'America/Sao_Paulo')
    assert.equal(url.searchParams.get('location'), 'https://zoom.example.com/j/0000000000')
    assert.ok(
      url.searchParams
        .get('details')!
        .includes('Área do aluno: https://ensina.gescompnegocios.com.br/aluno'),
    )
  })
})

describe('enderecoDeDadosIcs', () => {
  it('devolve um endereço data: que decodifica para o mesmo arquivo', () => {
    const ics = criarIcs(base)
    const endereco = enderecoDeDadosIcs(ics)
    assert.ok(endereco.startsWith('data:text/calendar;charset=utf-8,'))
    assert.equal(decodeURIComponent(endereco.split(',')[1]!), ics)
  })
})

describe('cópia do frontend', () => {
  it('ensina/src/lib/ics.ts é idêntico a _shared/ics.ts', () => {
    const edge = readFileSync(new URL('./ics.ts', import.meta.url), 'utf8')
    const front = readFileSync(new URL('../../../ensina/src/lib/ics.ts', import.meta.url), 'utf8')
    assert.equal(front, edge, 'as duas cópias de ics.ts precisam ser iguais (edite as duas)')
  })
})
