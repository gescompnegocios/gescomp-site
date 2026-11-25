import { ptBR } from 'date-fns/locale/pt-BR'
import { formatInTimeZone, fromZonedTime, toZonedTime } from 'date-fns-tz'

/** Todas as datas do app são mostradas no fuso de Brasília. */
export const FUSO_HORARIO = 'America/Sao_Paulo'

export type EntradaDeData = Date | string | number

function paraData(entrada: EntradaDeData): Date {
  return entrada instanceof Date ? entrada : new Date(entrada)
}

function formatar(entrada: EntradaDeData, padrao: string): string {
  const data = paraData(entrada)
  if (Number.isNaN(data.getTime())) return ''
  return formatInTimeZone(data, FUSO_HORARIO, padrao, { locale: ptBR })
}

/** 25/11/2026 */
export const formatarData = (d: EntradaDeData): string => formatar(d, 'dd/MM/yyyy')

/** 19:00 */
export const formatarHora = (d: EntradaDeData): string => formatar(d, 'HH:mm')

/** 25/11/2026 às 19:00 */
export const formatarDataHora = (d: EntradaDeData): string => formatar(d, "dd/MM/yyyy 'às' HH:mm")

/** quarta-feira, 25/11 */
export const formatarDiaCurto = (d: EntradaDeData): string => formatar(d, 'EEEE, dd/MM')

/** Converte um instante para o relógio de Brasília (para cálculos de calendário). */
export function paraHorarioDeBrasilia(entrada: EntradaDeData): Date {
  return toZonedTime(paraData(entrada), FUSO_HORARIO)
}

/** Converte "2026-11-25T19:00" digitado no horário de Brasília para o instante real (UTC). */
export function deBrasiliaParaInstante(dataLocal: string | Date): Date {
  return fromZonedTime(dataLocal, FUSO_HORARIO)
}
