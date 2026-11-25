/** Testes dos bloqueios: montagem, validação, passado não editável e texto do período. Sem rede. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  bloqueioPodeSerRemovido,
  dataValida,
  descreverPeriodo,
  limparMotivo,
  MOTIVO_MAXIMO,
  montarBloqueio,
  ordenarBloqueios,
  situacaoDoBloqueio,
  type CamposDoBloqueio,
} from './bloqueios.ts'

const AGORA = new Date('2026-11-25T15:00:00Z') // quarta, 12:00 em Brasília

const campos = (parcial: Partial<CamposDoBloqueio> = {}): CamposDoBloqueio => ({
  dataInicio: '2026-11-26',
  horaInicio: '19:00',
  dataFim: '2026-11-26',
  horaFim: '22:00',
  diaInteiro: false,
  motivo: '',
  ...parcial,
})

describe('montarBloqueio', () => {
  it('converte data e hora de Brasília em instantes UTC', () => {
    const r = montarBloqueio(campos({ motivo: 'Folga' }), AGORA)
    assert.equal(r.ok, true)
    if (r.ok) {
      assert.equal(r.valor.inicio, '2026-11-26T22:00:00.000Z')
      assert.equal(r.valor.fim, '2026-11-27T01:00:00.000Z')
      assert.equal(r.valor.motivo, 'Folga')
    }
  })

  it('aceita período que passa da meia-noite, em dois dias', () => {
    const r = montarBloqueio(campos({ dataFim: '2026-11-27', horaFim: '08:00' }), AGORA)
    assert.equal(r.ok, true)
    if (r.ok) assert.equal(r.valor.fim, '2026-11-27T11:00:00.000Z')
  })

  it('dia inteiro vai de 00:00 do primeiro dia até 00:00 depois do último', () => {
    const um = montarBloqueio(campos({ diaInteiro: true, horaInicio: '', horaFim: '' }), AGORA)
    assert.equal(um.ok, true)
    if (um.ok) {
      assert.equal(um.valor.inicio, '2026-11-26T03:00:00.000Z')
      assert.equal(um.valor.fim, '2026-11-27T03:00:00.000Z')
    }
    const varios = montarBloqueio(
      campos({ diaInteiro: true, dataFim: '2026-11-28', horaInicio: '', horaFim: '' }),
      AGORA,
    )
    assert.equal(varios.ok, true)
    if (varios.ok) assert.equal(varios.valor.fim, '2026-11-29T03:00:00.000Z')
  })

  it('dia inteiro sem data final usa o próprio dia', () => {
    const r = montarBloqueio(campos({ diaInteiro: true, dataFim: '' }), AGORA)
    assert.equal(r.ok, true)
    if (r.ok) assert.equal(r.valor.fim, '2026-11-27T03:00:00.000Z')
  })

  it('dia inteiro virando o mês e o ano', () => {
    const r = montarBloqueio(
      campos({ dataInicio: '2026-12-31', dataFim: '2026-12-31', diaInteiro: true }),
      AGORA,
    )
    assert.equal(r.ok, true)
    if (r.ok) assert.equal(r.valor.fim, '2027-01-01T03:00:00.000Z')
  })

  it('recusa fim igual ou antes do início', () => {
    const igual = montarBloqueio(campos({ horaFim: '19:00' }), AGORA)
    assert.deepEqual(igual, { ok: false, erros: { geral: 'O fim precisa ser depois do início.' } })
    const antes = montarBloqueio(campos({ horaInicio: '22:00', horaFim: '19:00' }), AGORA)
    assert.equal(antes.ok, false)
    const diaAntes = montarBloqueio(campos({ dataFim: '2026-11-25' }), AGORA)
    assert.equal(diaAntes.ok, false)
  })

  it('dia inteiro com fim antes do início indica o campo da data final', () => {
    const r = montarBloqueio(
      campos({ diaInteiro: true, dataFim: '2026-11-20', horaInicio: '', horaFim: '' }),
      AGORA,
    )
    assert.equal(r.ok, false)
    if (!r.ok) assert.match(r.erros.dataFim ?? '', /antes da data de início/)
  })

  it('período no passado não pode ser criado, mas em andamento pode', () => {
    const passado = montarBloqueio(
      campos({ dataInicio: '2026-11-24', dataFim: '2026-11-24' }),
      AGORA,
    )
    assert.equal(passado.ok, false)
    if (!passado.ok) assert.match(passado.erros.geral ?? '', /já passou/)

    // Das 10:00 às 18:00 de hoje (agora são 12:00): começou, mas ainda não terminou.
    const andamento = montarBloqueio(
      campos({
        dataInicio: '2026-11-25',
        dataFim: '2026-11-25',
        horaInicio: '10:00',
        horaFim: '18:00',
      }),
      AGORA,
    )
    assert.equal(andamento.ok, true)

    // Terminou exatamente agora: passado.
    const agoraMesmo = montarBloqueio(
      campos({
        dataInicio: '2026-11-25',
        dataFim: '2026-11-25',
        horaInicio: '10:00',
        horaFim: '12:00',
      }),
      AGORA,
    )
    assert.equal(agoraMesmo.ok, false)
  })

  it('campos vazios ou inválidos geram erros por campo, em português', () => {
    const r = montarBloqueio(
      campos({ dataInicio: '', dataFim: '2026-02-31', horaInicio: '', horaFim: '25:00' }),
      AGORA,
    )
    assert.equal(r.ok, false)
    if (!r.ok) {
      assert.equal(r.erros.dataInicio, 'Informe a data de início.')
      assert.equal(r.erros.dataFim, 'A data de fim não é válida.')
      assert.equal(r.erros.horaInicio, 'Informe a hora de início.')
      assert.match(r.erros.horaFim ?? '', /não é válida/)
    }
  })

  it('as horas não precisam ser de 15 em 15 minutos (bloqueio é livre)', () => {
    const r = montarBloqueio(campos({ horaInicio: '19:10', horaFim: '19:47' }), AGORA)
    assert.equal(r.ok, true)
  })

  it('limpa o motivo e limita o tamanho', () => {
    const r = montarBloqueio(campos({ motivo: '  Consulta \n  médica  ' }), AGORA)
    assert.equal(r.ok && r.valor.motivo, 'Consulta médica')
    const sem = montarBloqueio(campos({ motivo: '   ' }), AGORA)
    assert.equal(sem.ok && sem.valor.motivo, null)
    const longo = montarBloqueio(campos({ motivo: 'x'.repeat(MOTIVO_MAXIMO + 1) }), AGORA)
    assert.equal(longo.ok, false)
    if (!longo.ok) assert.match(longo.erros.motivo ?? '', /no máximo 120/)
    const limite = montarBloqueio(campos({ motivo: 'x'.repeat(MOTIVO_MAXIMO) }), AGORA)
    assert.equal(limite.ok, true)
  })
})

describe('dataValida e limparMotivo', () => {
  it('rejeita datas que não existem', () => {
    assert.equal(dataValida('2026-11-25'), true)
    assert.equal(dataValida('2028-02-29'), true)
    assert.equal(dataValida('2026-02-29'), false)
    assert.equal(dataValida('2026-13-01'), false)
    assert.equal(dataValida('25/11/2026'), false)
    assert.equal(dataValida(''), false)
  })

  it('tira caracteres de controle', () => {
    assert.equal(limparMotivo('a\u0000b\tc'), 'a b c')
    assert.equal(limparMotivo(''), null)
  })
})

describe('situação, remoção e ordem', () => {
  const passado = { id: 'p', inicio: '2026-11-22T22:00:00Z', fim: '2026-11-23T01:00:00Z' }
  const andamento = { id: 'a', inicio: '2026-11-25T13:00:00Z', fim: '2026-11-25T21:00:00Z' }
  const futuro = { id: 'f', inicio: '2026-11-30T22:00:00Z', fim: '2026-12-01T01:00:00Z' }
  const maisTarde = { id: 'g', inicio: '2026-12-10T22:00:00Z', fim: '2026-12-11T01:00:00Z' }
  const passadoAntigo = { id: 'q', inicio: '2026-10-01T22:00:00Z', fim: '2026-10-02T01:00:00Z' }

  it('classifica passado, em andamento e futuro', () => {
    assert.equal(situacaoDoBloqueio(passado, AGORA), 'passado')
    assert.equal(situacaoDoBloqueio(andamento, AGORA), 'em_andamento')
    assert.equal(situacaoDoBloqueio(futuro, AGORA), 'futuro')
    // Termina exatamente agora: já é passado.
    assert.equal(
      situacaoDoBloqueio({ inicio: '2026-11-25T10:00:00Z', fim: '2026-11-25T15:00:00Z' }, AGORA),
      'passado',
    )
  })

  it('só o que ainda não terminou pode ser removido', () => {
    assert.equal(bloqueioPodeSerRemovido(passado, AGORA), false)
    assert.equal(bloqueioPodeSerRemovido(andamento, AGORA), true)
    assert.equal(bloqueioPodeSerRemovido(futuro, AGORA), true)
  })

  it('ordena os vigentes do mais próximo ao mais distante e depois os passados, do mais recente', () => {
    const r = ordenarBloqueios([passadoAntigo, maisTarde, passado, futuro, andamento], AGORA)
    assert.deepEqual(
      r.map((b) => b.id),
      ['a', 'f', 'g', 'p', 'q'],
    )
  })
})

describe('descreverPeriodo', () => {
  it('mesmo dia: data e horas', () => {
    assert.equal(
      descreverPeriodo({ inicio: '2026-11-26T22:00:00Z', fim: '2026-11-27T01:00:00Z' }),
      '26/11/2026, das 19:00 às 22:00',
    )
  })
  it('dias diferentes: início e fim completos', () => {
    assert.equal(
      descreverPeriodo({ inicio: '2026-11-26T22:00:00Z', fim: '2026-11-27T11:00:00Z' }),
      '26/11/2026 19:00 a 27/11/2026 08:00',
    )
  })
  it('um dia inteiro e vários dias inteiros', () => {
    assert.equal(
      descreverPeriodo({ inicio: '2026-11-26T03:00:00Z', fim: '2026-11-27T03:00:00Z' }),
      '26/11/2026 (dia inteiro)',
    )
    assert.equal(
      descreverPeriodo({ inicio: '2026-11-26T03:00:00Z', fim: '2026-11-29T03:00:00Z' }),
      '26/11/2026 a 28/11/2026 (dias inteiros)',
    )
  })
  it('usa o fuso de Brasília na virada do dia em UTC', () => {
    // 21:00 às 23:00 locais: em UTC é 00:00 às 02:00 do dia seguinte.
    assert.equal(
      descreverPeriodo({ inicio: '2026-11-26T00:00:00Z', fim: '2026-11-26T02:00:00Z' }),
      '25/11/2026, das 21:00 às 23:00',
    )
  })
})
