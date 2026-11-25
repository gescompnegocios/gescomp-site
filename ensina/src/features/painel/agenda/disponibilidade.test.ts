/** Testes das faixas da semana: validação, sobreposição, ordem e o que mudou. Sem rede. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  avisoDeDuracao,
  calcularMudancas,
  idDeFaixaNova,
  normalizarHora,
  ordenarFaixas,
  semanasIguais,
  sugestaoDeNovaFaixa,
  validarFaixa,
  validarSemana,
} from './disponibilidade.ts'
import type { FaixaDeDisponibilidade } from './tipos.ts'

const faixa = (id: string, dia: number, ini: string, fim: string): FaixaDeDisponibilidade => ({
  id,
  dia_semana: dia,
  hora_inicio: ini,
  hora_fim: fim,
})

describe('validarFaixa', () => {
  it('aceita horas de 15 em 15 minutos com o fim depois do início', () => {
    assert.deepEqual(validarFaixa({ hora_inicio: '19:00', hora_fim: '22:00' }), {})
    assert.deepEqual(validarFaixa({ hora_inicio: '08:15', hora_fim: '08:30' }), {})
    assert.deepEqual(validarFaixa({ hora_inicio: '00:00', hora_fim: '23:45' }), {})
  })

  it('recusa fim igual ou antes do início', () => {
    assert.equal(
      validarFaixa({ hora_inicio: '19:00', hora_fim: '19:00' }).fim,
      'O fim precisa ser depois do início.',
    )
    assert.equal(
      validarFaixa({ hora_inicio: '22:00', hora_fim: '19:00' }).fim,
      'O fim precisa ser depois do início.',
    )
  })

  it('recusa horas que não são múltiplas de 15 minutos', () => {
    assert.match(validarFaixa({ hora_inicio: '19:10', hora_fim: '22:00' }).inicio ?? '', /15 em 15/)
    assert.match(validarFaixa({ hora_inicio: '19:00', hora_fim: '21:50' }).fim ?? '', /15 em 15/)
  })

  it('recusa campos vazios ou inválidos, com mensagem em português', () => {
    assert.equal(
      validarFaixa({ hora_inicio: '', hora_fim: '22:00' }).inicio,
      'Informe a hora de início.',
    )
    assert.equal(validarFaixa({ hora_inicio: '19:00', hora_fim: '' }).fim, 'Informe a hora de fim.')
    assert.match(
      validarFaixa({ hora_inicio: '25:00', hora_fim: '22:00' }).inicio ?? '',
      /não é válida/,
    )
    assert.match(
      validarFaixa({ hora_inicio: '19h', hora_fim: '22:00' }).inicio ?? '',
      /não é válida/,
    )
  })
})

describe('validarSemana', () => {
  it('semana sem problemas não tem erros', () => {
    const semana = [faixa('a', 1, '19:00', '22:00'), faixa('b', 2, '19:00', '22:00')]
    assert.equal(validarSemana(semana).size, 0)
  })

  it('duas faixas do mesmo dia que se cruzam: as duas recebem o erro', () => {
    const erros = validarSemana([faixa('a', 1, '19:00', '21:00'), faixa('b', 1, '20:30', '22:00')])
    assert.match(erros.get('a')?.geral ?? '', /se sobrepõe à faixa das 20:30 às 22:00/)
    assert.match(erros.get('b')?.geral ?? '', /se sobrepõe à faixa das 19:00 às 21:00/)
  })

  it('uma faixa dentro da outra também é sobreposição', () => {
    const erros = validarSemana([faixa('a', 3, '18:00', '23:00'), faixa('b', 3, '19:00', '20:00')])
    assert.ok(erros.get('a')?.geral)
    assert.ok(erros.get('b')?.geral)
  })

  it('faixas que só se encostam (fim = início) são aceitas', () => {
    const erros = validarSemana([faixa('a', 1, '08:00', '12:00'), faixa('b', 1, '12:00', '14:00')])
    assert.equal(erros.size, 0)
  })

  it('o mesmo horário em dias diferentes não conflita', () => {
    const erros = validarSemana([faixa('a', 1, '19:00', '22:00'), faixa('b', 2, '19:00', '22:00')])
    assert.equal(erros.size, 0)
  })

  it('a ordem das faixas na lista não muda o resultado', () => {
    const erros = validarSemana([faixa('b', 1, '20:30', '22:00'), faixa('a', 1, '19:00', '21:00')])
    assert.ok(erros.get('a')?.geral)
    assert.ok(erros.get('b')?.geral)
  })

  it('mantém o erro da própria faixa e não a compara com as outras', () => {
    const erros = validarSemana([faixa('a', 1, '19:10', '22:00'), faixa('b', 1, '19:00', '21:00')])
    assert.match(erros.get('a')?.inicio ?? '', /15 em 15/)
    assert.equal(erros.get('b'), undefined)
  })

  it('três faixas, só a do meio atrapalha duas: as três aparecem com erro', () => {
    const erros = validarSemana([
      faixa('a', 5, '08:00', '10:00'),
      faixa('b', 5, '09:45', '14:00'),
      faixa('c', 5, '13:00', '15:00'),
    ])
    assert.deepEqual([...erros.keys()].sort(), ['a', 'b', 'c'])
  })
})

describe('avisoDeDuracao', () => {
  it('avisa quando a faixa é menor que o encontro', () => {
    assert.match(
      avisoDeDuracao({ hora_inicio: '19:00', hora_fim: '20:15' }, 90) ?? '',
      /75 minutos e o encontro dura 90/,
    )
  })
  it('não avisa quando cabe, nem quando a faixa tem erro', () => {
    assert.equal(avisoDeDuracao({ hora_inicio: '19:00', hora_fim: '20:30' }, 90), null)
    assert.equal(avisoDeDuracao({ hora_inicio: '20:00', hora_fim: '19:00' }, 90), null)
  })
})

describe('ordem e comparação', () => {
  it('ordena de segunda a domingo e depois por horário', () => {
    const ordenadas = ordenarFaixas([
      faixa('dom', 0, '10:00', '12:00'),
      faixa('ter2', 2, '20:00', '22:00'),
      faixa('seg', 1, '19:00', '22:00'),
      faixa('ter1', 2, '08:00', '10:00'),
    ])
    assert.deepEqual(
      ordenadas.map((f) => f.id),
      ['seg', 'ter1', 'ter2', 'dom'],
    )
  })

  it('normaliza a hora do Postgres', () => {
    assert.equal(normalizarHora('19:00:00'), '19:00')
    assert.equal(normalizarHora('9:30'), '09:30')
    assert.equal(normalizarHora('lixo'), 'lixo')
  })

  it('semanasIguais ignora a ordem e o formato da hora', () => {
    const a = [faixa('1', 1, '19:00', '22:00'), faixa('2', 2, '19:00', '22:00')]
    const b = [faixa('2', 2, '19:00:00', '22:00:00'), faixa('1', 1, '19:00', '22:00')]
    assert.equal(semanasIguais(a, b), true)
    assert.equal(semanasIguais(a, [a[0]!]), false)
    assert.equal(semanasIguais(a, [a[0]!, faixa('2', 2, '19:15', '22:00')]), false)
  })
})

describe('calcularMudancas', () => {
  const gravadas = [
    faixa('a', 1, '19:00', '22:00'),
    faixa('b', 2, '19:00', '22:00'),
    faixa('c', 3, '19:00:00', '22:00:00'),
  ]

  it('sem alterações, nada a gravar (hora do Postgres não conta como mudança)', () => {
    const rascunho = [
      faixa('a', 1, '19:00', '22:00'),
      faixa('b', 2, '19:00', '22:00'),
      faixa('c', 3, '19:00', '22:00'),
    ]
    assert.deepEqual(calcularMudancas(gravadas, rascunho), {
      criar: [],
      atualizar: [],
      remover: [],
    })
  })

  it('separa o que criar, o que atualizar e o que remover', () => {
    const rascunho = [
      faixa('a', 1, '18:00', '22:00'), // alterada
      // b removida
      faixa('c', 3, '19:00', '22:00'), // igual
      faixa(idDeFaixaNova(1), 4, '19:00', '21:00'), // nova
    ]
    const m = calcularMudancas(gravadas, rascunho)
    assert.deepEqual(m.criar, [{ dia_semana: 4, hora_inicio: '19:00', hora_fim: '21:00' }])
    assert.deepEqual(m.atualizar, [faixa('a', 1, '18:00', '22:00')])
    assert.deepEqual(m.remover, ['b'])
  })

  it('tudo removido remove tudo', () => {
    assert.deepEqual(calcularMudancas(gravadas, []).remover, ['a', 'b', 'c'])
  })
})

describe('sugestaoDeNovaFaixa', () => {
  it('dia sem faixa sugere 19:00 às 22:00', () => {
    assert.deepEqual(sugestaoDeNovaFaixa([]), { hora_inicio: '19:00', hora_fim: '22:00' })
  })
  it('dia com faixa sugere um horário depois dela', () => {
    const s = sugestaoDeNovaFaixa([{ hora_inicio: '08:00', hora_fim: '10:00' }])
    assert.deepEqual(s, { hora_inicio: '11:00', hora_fim: '14:00' })
    assert.deepEqual(validarFaixa(s), {})
  })
})
