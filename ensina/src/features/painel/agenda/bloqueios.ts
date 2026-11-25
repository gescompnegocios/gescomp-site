/**
 * Bloqueios de agenda: montagem a partir do formulário, validação, situação (passado, em andamento,
 * futuro) e texto do período. Puro, para testar no Node. Datas e horas digitadas valem em Brasília.
 */
import { deBrasiliaParaInstante, formatarData, formatarHora } from '../../../lib/datas.ts'
import { diaDeBrasilia, horaDosMinutos, minutosDaHora, somarDias } from './horarios.ts'
import type { Bloqueio, NovoBloqueio } from './tipos.ts'

export const MOTIVO_MAXIMO = 120

export type CamposDoBloqueio = {
  /** AAAA-MM-DD (campo `type="date"`). */
  dataInicio: string
  /** HH:MM (campo `type="time"`). Ignorado com `diaInteiro`. */
  horaInicio: string
  dataFim: string
  horaFim: string
  /** Bloqueia do começo do primeiro dia ao fim do último (meia-noite a meia-noite). */
  diaInteiro: boolean
  motivo: string
}

export type ErrosDoBloqueio = Partial<
  Record<'dataInicio' | 'horaInicio' | 'dataFim' | 'horaFim' | 'motivo' | 'geral', string>
>

export type ResultadoDoBloqueio =
  { ok: true; valor: NovoBloqueio } | { ok: false; erros: ErrosDoBloqueio }

export type SituacaoDoBloqueio = 'passado' | 'em_andamento' | 'futuro'

const REGEX_DATA = /^(\d{4})-(\d{2})-(\d{2})$/

/** A data existe no calendário (rejeita 2026-02-31)? */
export function dataValida(valor: string): boolean {
  const m = REGEX_DATA.exec(valor)
  if (!m) return false
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = new Date(Date.UTC(a, mes - 1, d))
  return t.getUTCFullYear() === a && t.getUTCMonth() === mes - 1 && t.getUTCDate() === d
}

/** Texto do motivo: sem quebras de linha nem espaços repetidos; vazio vira null. */
export function limparMotivo(motivo: string): string | null {
  // eslint-disable-next-line no-control-regex -- tirar caracteres de controle é justamente o objetivo
  const semControle = motivo.replace(/[\u0000-\u001f\u007f]+/g, ' ')
  const limpo = semControle.replace(/\s+/g, ' ').trim()
  return limpo === '' ? null : limpo
}

/**
 * Converte os campos do formulário em um bloqueio, ou devolve os erros em português. `agora` decide o
 * que é passado: o fim do bloqueio precisa estar no futuro.
 */
export function montarBloqueio(campos: CamposDoBloqueio, agora: Date): ResultadoDoBloqueio {
  const erros: ErrosDoBloqueio = {}

  if (campos.dataInicio.trim() === '') erros.dataInicio = 'Informe a data de início.'
  else if (!dataValida(campos.dataInicio)) erros.dataInicio = 'A data de início não é válida.'

  const dataFim =
    campos.dataFim.trim() === '' && campos.diaInteiro ? campos.dataInicio : campos.dataFim
  if (dataFim.trim() === '') erros.dataFim = 'Informe a data de fim.'
  else if (!dataValida(dataFim)) erros.dataFim = 'A data de fim não é válida.'

  let horaInicio = '00:00'
  let horaFim = '00:00'
  if (!campos.diaInteiro) {
    if (campos.horaInicio.trim() === '') erros.horaInicio = 'Informe a hora de início.'
    else if (minutosDaHora(campos.horaInicio) === null)
      erros.horaInicio = 'A hora de início não é válida. Use o formato 19:00.'
    else horaInicio = horaDosMinutos(minutosDaHora(campos.horaInicio) ?? 0)

    if (campos.horaFim.trim() === '') erros.horaFim = 'Informe a hora de fim.'
    else if (minutosDaHora(campos.horaFim) === null)
      erros.horaFim = 'A hora de fim não é válida. Use o formato 19:00.'
    else horaFim = horaDosMinutos(minutosDaHora(campos.horaFim) ?? 0)
  }

  const motivo = limparMotivo(campos.motivo)
  if (motivo && Array.from(motivo).length > MOTIVO_MAXIMO) {
    erros.motivo = `Use no máximo ${MOTIVO_MAXIMO} caracteres no motivo.`
  }

  if (Object.keys(erros).length > 0) return { ok: false, erros }

  const inicio = deBrasiliaParaInstante(`${campos.dataInicio}T${horaInicio}:00`)
  // Dia inteiro: o fim é a meia-noite que encerra o último dia.
  const fim = campos.diaInteiro
    ? deBrasiliaParaInstante(`${somarDias(dataFim, 1)}T00:00:00`)
    : deBrasiliaParaInstante(`${dataFim}T${horaFim}:00`)

  if (fim.getTime() <= inicio.getTime()) {
    return {
      ok: false,
      erros: campos.diaInteiro
        ? { dataFim: 'A data de fim não pode ser antes da data de início.' }
        : { geral: 'O fim precisa ser depois do início.' },
    }
  }
  if (fim.getTime() <= agora.getTime()) {
    return {
      ok: false,
      erros: { geral: 'Esse período já passou. Escolha um período que ainda não terminou.' },
    }
  }
  return { ok: true, valor: { inicio: inicio.toISOString(), fim: fim.toISOString(), motivo } }
}

/** Passado (já terminou), em andamento ou futuro. */
export function situacaoDoBloqueio(
  bloqueio: Pick<Bloqueio, 'inicio' | 'fim'>,
  agora: Date,
): SituacaoDoBloqueio {
  const t = agora.getTime()
  if (new Date(bloqueio.fim).getTime() <= t) return 'passado'
  if (new Date(bloqueio.inicio).getTime() <= t) return 'em_andamento'
  return 'futuro'
}

/** Só bloqueios que ainda não terminaram podem ser removidos. */
export const bloqueioPodeSerRemovido = (
  bloqueio: Pick<Bloqueio, 'inicio' | 'fim'>,
  agora: Date,
): boolean => situacaoDoBloqueio(bloqueio, agora) !== 'passado'

/** Primeiro os que ainda valem (do mais próximo ao mais distante), depois os passados (do mais recente). */
export function ordenarBloqueios<T extends Pick<Bloqueio, 'inicio' | 'fim'>>(
  bloqueios: readonly T[],
  agora: Date,
): T[] {
  const inicio = (b: T) => new Date(b.inicio).getTime()
  const vigentes = bloqueios
    .filter((b) => situacaoDoBloqueio(b, agora) !== 'passado')
    .sort((a, b) => inicio(a) - inicio(b))
  const passados = bloqueios
    .filter((b) => situacaoDoBloqueio(b, agora) === 'passado')
    .sort((a, b) => inicio(b) - inicio(a))
  return [...vigentes, ...passados]
}

/** "25/11/2026, das 19:00 às 22:00", "25/11/2026 19:00 a 26/11/2026 08:00" ou "25/11/2026 (dia inteiro)". */
export function descreverPeriodo(bloqueio: Pick<Bloqueio, 'inicio' | 'fim'>): string {
  const inicio = new Date(bloqueio.inicio)
  const fim = new Date(bloqueio.fim)
  const diaIni = formatarData(inicio)
  const horaIni = formatarHora(inicio)
  const horaFim = formatarHora(fim)

  const diasCheios = horaIni === '00:00' && horaFim === '00:00'
  if (diasCheios) {
    // O fim é a meia-noite seguinte ao último dia bloqueado.
    const ultimoDia = formatarData(new Date(fim.getTime() - 60_000))
    return ultimoDia === diaIni
      ? `${diaIni} (dia inteiro)`
      : `${diaIni} a ${ultimoDia} (dias inteiros)`
  }
  const diaFim = formatarData(fim)
  if (diaFim === diaIni) return `${diaIni}, das ${horaIni} às ${horaFim}`
  return `${diaIni} ${horaIni} a ${diaFim} ${horaFim}`
}

/** Data de hoje em Brasília (`AAAA-MM-DD`), para o mínimo dos campos de data. */
export const hojeEmBrasilia = (agora: Date): string => diaDeBrasilia(agora)
