/**
 * Datas e valores para os e-mails, sempre no fuso de Brasília.
 *
 * Por que não reaproveitar `ensina/src/lib/datas.ts`: ele depende de `date-fns` e
 * `date-fns-tz` (pacotes npm do app), e os módulos de `_shared/` não têm dependências
 * para rodarem no Deno e no Node. Aqui usamos só `Intl`, que existe nos dois.
 * O formato é o mesmo do app (dd/mm/aaaa, 24 horas).
 */

export const FUSO_HORARIO = 'America/Sao_Paulo'

export type EntradaDeData = Date | string | number

function paraData(entrada: EntradaDeData): Date {
  const data = entrada instanceof Date ? entrada : new Date(entrada)
  if (Number.isNaN(data.getTime())) throw new RangeError('Data inválida.')
  return data
}

function formatar(entrada: EntradaDeData, opcoes: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO_HORARIO, ...opcoes }).format(
    paraData(entrada),
  )
}

/** quarta-feira, 25 de novembro de 2026 */
export const dataExtenso = (d: EntradaDeData): string =>
  formatar(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** 25/11/2026 */
export const dataCurta = (d: EntradaDeData): string =>
  formatar(d, { day: '2-digit', month: '2-digit', year: 'numeric' })

/** 19:00 */
export const hora = (d: EntradaDeData): string =>
  formatar(d, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** 25/11/2026 às 19:00 */
export const dataHora = (d: EntradaDeData): string => `${dataCurta(d)} às ${hora(d)}`

/** "2026-11-26" (coluna `date`, sem hora) vira "26/11/2026", sem mudar de dia por causa do fuso. */
export function dataCivil(valor: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor)
  if (!m) throw new RangeError('Data inválida.')
  return `${m[3]}/${m[2]}/${m[1]}`
}

/** 1234.5 vira "R$ 1.234,50". */
export function moeda(valor: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
    .format(valor)
    .replace(/\u00a0/g, ' ')
}
