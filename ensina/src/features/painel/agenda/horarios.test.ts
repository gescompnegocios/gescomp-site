/**
 * Testes de `horariosLivres` (espelho de `horarios_livres()` do SQL), com datas fixas. Sem rede.
 * Legenda: 25/11/2026 é uma quarta-feira; Brasília é UTC-3 (sem horário de verão desde 2019).
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  agruparPorDia,
  diaDaSemana,
  diaDeBrasilia,
  horaDosMinutos,
  horariosLivres,
  minutosDaHora,
  somarDias,
  type EntradaDeHorarios,
} from './horarios.ts'
import { faixasDeExemplo } from './dados-simulados.ts'

const REGRAS = {
  duracao_minutos: 90,
  intervalo_minutos: 15,
  antecedencia_horas: 12,
  janela_dias: 7,
}

function entrada(parcial: Partial<EntradaDeHorarios> = {}): EntradaDeHorarios {
  return {
    agora: '2026-11-25T15:00:00Z', // quarta, 12:00 em Brasília
    disponibilidade: faixasDeExemplo(), // segunda a sexta, 19:00 às 22:00
    bloqueios: [],
    encontros: [],
    regras: REGRAS,
    ...parcial,
  }
}

const inicios = (e: EntradaDeHorarios) => horariosLivres(e).map((h) => h.inicio.toISOString())

describe('apoio de datas e horas', () => {
  it('converte hora em minutos e de volta, aceitando o formato do Postgres', () => {
    assert.equal(minutosDaHora('19:00'), 1140)
    assert.equal(minutosDaHora('19:00:00'), 1140)
    assert.equal(minutosDaHora('7:05'), 425)
    assert.equal(minutosDaHora('24:00'), null)
    assert.equal(minutosDaHora('19:60'), null)
    assert.equal(minutosDaHora(''), null)
    assert.equal(horaDosMinutos(1140), '19:00')
    assert.equal(horaDosMinutos(5), '00:05')
  })

  it('soma dias e acha o dia da semana sem depender do fuso da máquina', () => {
    assert.equal(somarDias('2026-11-30', 1), '2026-12-01')
    assert.equal(somarDias('2026-03-01', -1), '2026-02-28')
    assert.equal(somarDias('2028-02-28', 1), '2028-02-29')
    assert.equal(diaDaSemana('2026-11-25'), 3) // quarta
    assert.equal(diaDaSemana('2026-11-29'), 0) // domingo
  })

  it('o dia de Brasília vira depois das 03:00 UTC', () => {
    assert.equal(diaDeBrasilia('2026-11-26T02:59:00Z'), '2026-11-25')
    assert.equal(diaDeBrasilia('2026-11-26T03:00:00Z'), '2026-11-26')
  })
})

describe('horariosLivres: regra geral', () => {
  it('com 3 h de atendimento e intervalo de 15 min cabe 1 encontro por dia, às 19:00', () => {
    // quarta 12:00 + 12 h = quinta 00:00: a quarta de hoje já passou. Janela de 7 dias: até 02/12 às 12:00.
    assert.deepEqual(inicios(entrada()), [
      '2026-11-26T22:00:00.000Z', // quinta 19:00
      '2026-11-27T22:00:00.000Z', // sexta 19:00
      '2026-11-30T22:00:00.000Z', // segunda 19:00
      '2026-12-01T22:00:00.000Z', // terça 19:00
    ])
    const h = horariosLivres(entrada())[0]!
    assert.equal(h.fim.toISOString(), '2026-11-26T23:30:00.000Z') // 90 minutos depois
  })

  it('sem intervalo cabem 2 encontros seguidos (19:00 e 20:30)', () => {
    const r = horariosLivres(
      entrada({
        regras: { ...REGRAS, intervalo_minutos: 0 },
        disponibilidade: [{ dia_semana: 4, hora_inicio: '19:00', hora_fim: '22:00' }],
      }),
    )
    assert.deepEqual(
      r.map((h) => h.inicio.toISOString()),
      ['2026-11-26T22:00:00.000Z', '2026-11-26T23:30:00.000Z'],
    )
  })

  it('o passo é duração + intervalo e o último encontro termina até o fim da faixa', () => {
    // faixa de 19:00 às 23:00 (240 min), passo de 105 min: 19:00 e 20:45 (termina 22:15); o 3º (22:30) estouraria.
    const r = horariosLivres(
      entrada({
        disponibilidade: [{ dia_semana: 4, hora_inicio: '19:00', hora_fim: '23:00' }],
        regras: { ...REGRAS, janela_dias: 1 },
        agora: '2026-11-26T10:00:00Z',
      }),
    )
    assert.deepEqual(
      r.map((h) => h.inicio.toISOString()),
      ['2026-11-26T22:00:00.000Z', '2026-11-26T23:45:00.000Z'],
    )
  })

  it('faixa mais curta que o encontro não gera horário', () => {
    const r = horariosLivres(
      entrada({ disponibilidade: [{ dia_semana: 4, hora_inicio: '19:00', hora_fim: '20:15' }] }),
    )
    assert.deepEqual(r, [])
  })

  it('faixa de exatamente a duração gera 1 horário', () => {
    const r = horariosLivres(
      entrada({ disponibilidade: [{ dia_semana: 4, hora_inicio: '19:00', hora_fim: '20:30' }] }),
    )
    assert.equal(r.length, 1)
  })

  it('duas faixas no mesmo dia somam horários, em ordem', () => {
    const r = horariosLivres(
      entrada({
        disponibilidade: [
          { dia_semana: 4, hora_inicio: '19:00', hora_fim: '20:30' },
          { dia_semana: 4, hora_inicio: '08:00', hora_fim: '09:30' },
        ],
      }),
    )
    assert.deepEqual(
      r.map((h) => h.inicio.toISOString()),
      ['2026-11-26T11:00:00.000Z', '2026-11-26T22:00:00.000Z'],
    )
  })

  it('sem disponibilidade, ou com regras impossíveis, devolve vazio', () => {
    assert.deepEqual(horariosLivres(entrada({ disponibilidade: [] })), [])
    assert.deepEqual(horariosLivres(entrada({ regras: { ...REGRAS, duracao_minutos: 0 } })), [])
    assert.deepEqual(horariosLivres(entrada({ agora: 'não é data' })), [])
  })

  it('ignora faixa com hora inválida', () => {
    const r = horariosLivres(
      entrada({ disponibilidade: [{ dia_semana: 4, hora_inicio: 'abc', hora_fim: '22:00' }] }),
    )
    assert.deepEqual(r, [])
  })

  it('espelha o SQL: faixas repetidas no mesmo dia geram horários repetidos (a tela impede isso)', () => {
    const faixa = { dia_semana: 4, hora_inicio: '19:00', hora_fim: '20:30' }
    assert.equal(horariosLivres(entrada({ disponibilidade: [faixa, faixa] })).length, 2)
  })
})

describe('horariosLivres: antecedência e janela', () => {
  it('antecedência de 12 h: quem começa antes de agora + 12 h some, e o limite exato entra', () => {
    // agora = quarta 17:00 local (20:00Z); o horário de quarta é às 19:00 local (22:00Z).
    const base = {
      agora: '2026-11-25T20:00:00Z',
      regras: { ...REGRAS, antecedencia_horas: 2, janela_dias: 1 },
    }
    assert.deepEqual(inicios(entrada(base)), ['2026-11-25T22:00:00.000Z']) // 20:00Z + 2 h = 22:00Z (entra)
    const cedo = entrada({ ...base, agora: '2026-11-25T20:00:01Z' }) // 1 s depois: já não entra
    assert.deepEqual(inicios(cedo), [])
  })

  it('antecedência 0 aceita o horário que começa neste instante', () => {
    const r = inicios(
      entrada({
        agora: '2026-11-25T22:00:00Z',
        regras: { ...REGRAS, antecedencia_horas: 0, janela_dias: 1 },
      }),
    )
    assert.deepEqual(r, ['2026-11-25T22:00:00.000Z'])
  })

  it('janela de 7 dias: o início precisa ser ESTRITAMENTE menor que agora + 7 dias', () => {
    const base = { agora: '2026-11-25T22:00:00Z', regras: { ...REGRAS, antecedencia_horas: 0 } }
    const r = inicios(entrada(base))
    assert.equal(r[0], '2026-11-25T22:00:00.000Z') // hoje às 19:00 (= agora)
    assert.equal(r.at(-1), '2026-12-01T22:00:00.000Z') // terça
    assert.ok(!r.includes('2026-12-02T22:00:00.000Z')) // quarta 02/12 às 19:00 = agora + 7 dias exatos: fora
    assert.equal(r.length, 5) // qua, qui, sex, seg, ter
  })

  it('janela maior alcança mais dias', () => {
    const curta = horariosLivres(entrada({ regras: { ...REGRAS, janela_dias: 7 } })).length
    const longa = horariosLivres(entrada({ regras: { ...REGRAS, janela_dias: 14 } })).length
    assert.equal(curta, 4)
    assert.equal(longa, 9)
  })
})

describe('horariosLivres: fuso e virada de dia', () => {
  it('a hora local é convertida para UTC (19:00 em Brasília = 22:00Z)', () => {
    assert.equal(inicios(entrada())[0], '2026-11-26T22:00:00.000Z')
  })

  it('um horário que cruza a meia-noite em UTC continua no dia local certo', () => {
    // Quarta 21:00 às 23:00 em Brasília = quinta 00:00Z às 02:00Z.
    const r = horariosLivres(
      entrada({
        agora: '2026-11-25T12:00:00Z',
        disponibilidade: [{ dia_semana: 3, hora_inicio: '21:00', hora_fim: '23:00' }],
        regras: { ...REGRAS, antecedencia_horas: 0, janela_dias: 1 },
      }),
    )
    assert.deepEqual(
      r.map((h) => h.inicio.toISOString()),
      ['2026-11-26T00:00:00.000Z'],
    )
    // Quinta 00:00Z ainda é quarta 21:00 em Brasília.
    assert.equal(diaDeBrasilia(r[0]!.inicio), '2026-11-25')
  })

  it('"hoje" é o dia de Brasília, não o dia UTC (22:30 local já é o dia seguinte em UTC)', () => {
    // agora = 25/11 22:30 em Brasília (26/11 01:30Z). A faixa de quarta 23:00–23:45 ainda vale hoje.
    const r = horariosLivres(
      entrada({
        agora: '2026-11-26T01:30:00Z',
        disponibilidade: [{ dia_semana: 3, hora_inicio: '23:00', hora_fim: '23:45' }],
        regras: {
          duracao_minutos: 15,
          intervalo_minutos: 0,
          antecedencia_horas: 0,
          janela_dias: 1,
        },
      }),
    )
    assert.deepEqual(
      r.map((h) => h.inicio.toISOString()),
      ['2026-11-26T02:00:00.000Z', '2026-11-26T02:15:00.000Z', '2026-11-26T02:30:00.000Z'],
    )
  })

  it('datas fixas de 2018, quando ainda havia horário de verão: 29/10 era UTC-3 e 05/11 era UTC-2', () => {
    // O horário de verão acabou em 2019, mas o cálculo usa o fuso de verdade (como o SQL), não "-03:00" fixo.
    const r = horariosLivres({
      agora: '2018-10-27T12:00:00Z',
      disponibilidade: [{ dia_semana: 1, hora_inicio: '19:00', hora_fim: '20:30' }],
      bloqueios: [],
      encontros: [],
      regras: { ...REGRAS, janela_dias: 14 },
    })
    assert.deepEqual(
      r.map((h) => h.inicio.toISOString()),
      ['2018-10-29T22:00:00.000Z', '2018-11-05T21:00:00.000Z'],
    )
  })

  it('em 2026 não há horário de verão: a mesma hora local dá o mesmo UTC o ano todo', () => {
    const janeiro = horariosLivres(
      entrada({
        agora: '2026-01-05T12:00:00Z',
        disponibilidade: [{ dia_semana: 2, hora_inicio: '19:00', hora_fim: '20:30' }],
      }),
    )
    assert.equal(janeiro[0]!.inicio.toISOString(), '2026-01-06T22:00:00.000Z')
    const julho = horariosLivres(
      entrada({
        agora: '2026-07-06T12:00:00Z',
        disponibilidade: [{ dia_semana: 2, hora_inicio: '19:00', hora_fim: '20:30' }],
      }),
    )
    assert.equal(julho[0]!.inicio.toISOString(), '2026-07-07T22:00:00.000Z')
  })
})

describe('horariosLivres: bloqueios', () => {
  it('bloqueio que cobre o horário inteiro o remove', () => {
    const r = inicios(
      entrada({ bloqueios: [{ inicio: '2026-11-26T21:00:00Z', fim: '2026-11-27T02:00:00Z' }] }),
    )
    assert.ok(!r.includes('2026-11-26T22:00:00.000Z'))
    assert.equal(r.length, 3)
  })

  it('bloqueio parcial (só um pedaço do horário) também o remove', () => {
    // 19:30 às 20:00 locais, dentro do horário de 19:00 às 20:30.
    const r = inicios(
      entrada({ bloqueios: [{ inicio: '2026-11-26T22:30:00Z', fim: '2026-11-26T23:00:00Z' }] }),
    )
    assert.ok(!r.includes('2026-11-26T22:00:00.000Z'))
  })

  it('bloqueio que só encosta nas pontas não remove (intervalos semiabertos)', () => {
    const encostaNoInicio = { inicio: '2026-11-26T21:00:00Z', fim: '2026-11-26T22:00:00Z' }
    const encostaNoFim = { inicio: '2026-11-26T23:30:00Z', fim: '2026-11-27T00:30:00Z' }
    assert.ok(
      inicios(entrada({ bloqueios: [encostaNoInicio] })).includes('2026-11-26T22:00:00.000Z'),
    )
    assert.ok(inicios(entrada({ bloqueios: [encostaNoFim] })).includes('2026-11-26T22:00:00.000Z'))
  })

  it('com 2 horários no dia, o bloqueio parcial tira só o que ele atinge', () => {
    const base = {
      disponibilidade: [{ dia_semana: 4, hora_inicio: '19:00', hora_fim: '22:00' }],
      regras: { ...REGRAS, intervalo_minutos: 0 },
    }
    // Sem bloqueio: 19:00 e 20:30 de quinta. Bloqueio das 21:00 às 21:30 locais atinge só o segundo.
    assert.equal(horariosLivres(entrada(base)).length, 2)
    const r = inicios(
      entrada({
        ...base,
        bloqueios: [{ inicio: '2026-11-27T00:00:00Z', fim: '2026-11-27T00:30:00Z' }],
      }),
    )
    assert.deepEqual(r, ['2026-11-26T22:00:00.000Z'])
  })

  it('bloqueio de dia inteiro tira todos os horários do dia', () => {
    // Quinta 26/11, de 00:00 a 00:00 local (03:00Z a 03:00Z do dia seguinte).
    const r = inicios(
      entrada({ bloqueios: [{ inicio: '2026-11-26T03:00:00Z', fim: '2026-11-27T03:00:00Z' }] }),
    )
    assert.ok(!r.includes('2026-11-26T22:00:00.000Z'))
    assert.ok(r.includes('2026-11-27T22:00:00.000Z'))
  })
})

describe('horariosLivres: encontros', () => {
  it('encontro agendado tira o horário e a folga do intervalo ao redor', () => {
    // Encontro na quinta das 19:00 às 20:30 (22:00Z–23:30Z).
    const r = inicios(
      entrada({
        encontros: [
          { inicio: '2026-11-26T22:00:00Z', fim: '2026-11-26T23:30:00Z', status: 'agendado' },
        ],
      }),
    )
    assert.ok(!r.includes('2026-11-26T22:00:00.000Z'))
  })

  it('o intervalo conta: encontro que termina a menos de 15 min do horário o tira; a 15 min exatos libera', () => {
    const base = { disponibilidade: [{ dia_semana: 4, hora_inicio: '20:00', hora_fim: '21:30' }] }
    // Horário de quinta: 20:00–21:30 (23:00Z–00:30Z). Encontro anterior termina 19:50 local (22:50Z): 10 min de folga.
    const apertado = entrada({
      ...base,
      encontros: [
        { inicio: '2026-11-26T21:20:00Z', fim: '2026-11-26T22:50:00Z', status: 'agendado' },
      ],
    })
    assert.deepEqual(inicios(apertado), [])
    // Termina 19:45 local (22:45Z): exatamente 15 min de folga, libera.
    const folgado = entrada({
      ...base,
      encontros: [
        { inicio: '2026-11-26T21:15:00Z', fim: '2026-11-26T22:45:00Z', status: 'agendado' },
      ],
    })
    assert.deepEqual(inicios(folgado), ['2026-11-26T23:00:00.000Z'])
  })

  it('encontro cancelado ou faltou não ocupa; realizado ocupa', () => {
    const quinta = { inicio: '2026-11-26T22:00:00Z', fim: '2026-11-26T23:30:00Z' }
    assert.ok(
      inicios(entrada({ encontros: [{ ...quinta, status: 'cancelado' }] })).includes(
        '2026-11-26T22:00:00.000Z',
      ),
    )
    assert.ok(
      inicios(entrada({ encontros: [{ ...quinta, status: 'falta' }] })).includes(
        '2026-11-26T22:00:00.000Z',
      ),
    )
    assert.ok(
      !inicios(entrada({ encontros: [{ ...quinta, status: 'realizado' }] })).includes(
        '2026-11-26T22:00:00.000Z',
      ),
    )
  })

  it('sem status informado, o encontro ocupa (a tela só busca os que ocupam)', () => {
    const quinta = { inicio: '2026-11-26T22:00:00Z', fim: '2026-11-26T23:30:00Z' }
    assert.ok(!inicios(entrada({ encontros: [quinta] })).includes('2026-11-26T22:00:00.000Z'))
  })
})

describe('agruparPorDia', () => {
  it('agrupa pelo dia de Brasília, mantendo a ordem', () => {
    const grupos = agruparPorDia(
      horariosLivres(entrada({ regras: { ...REGRAS, intervalo_minutos: 0 } })),
    )
    assert.equal(grupos[0]![0], '2026-11-26')
    assert.equal(grupos[0]![1].length, 2)
    assert.equal(grupos.length, 4)
  })
})
