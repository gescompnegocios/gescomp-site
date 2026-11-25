/**
 * `horariosLivres`: espelho, em TypeScript, da função `public.horarios_livres()` do SQL
 * (`0001_gescomp_ensina.sql`). Serve para pré-visualizar na tela da disponibilidade e para as
 * próximas telas (T-015, T-016). Pura: sem rede, sem relógio global e sem React.
 *
 * Regra (a mesma do SQL, na mesma ordem):
 *  1. Para cada dia, de hoje até hoje + `janela_dias` (inclusive), no calendário de Brasília,
 *     pega as faixas do dia da semana (0 = domingo).
 *  2. A faixa vira instantes reais (hora local de Brasília -> UTC) e é fatiada em encontros de
 *     `duracao_minutos`, começando na abertura da faixa e andando de `duracao + intervalo`. O último
 *     encontro precisa terminar até o fim da faixa.
 *  3. Descarta quem começa antes de `agora + antecedencia_horas` ou em/depois de `agora + janela_dias`.
 *  4. Descarta quem se sobrepõe a um bloqueio (intervalos semiabertos `[início, fim)`).
 *  5. Descarta quem se sobrepõe a um encontro `agendado` ou `realizado` ampliado em `intervalo_minutos`
 *     para cada lado.
 *  6. Ordena pelo início.
 * Como no SQL, não remove duplicados: faixas que se sobrepõem no mesmo dia geram horários repetidos
 * (a tela da disponibilidade impede essa sobreposição).
 *
 * T-034: conferir, no banco real, que o resultado é idêntico ao de `horarios_livres()`.
 */
import { formatInTimeZone } from 'date-fns-tz'
import { deBrasiliaParaInstante, FUSO_HORARIO } from '../../../lib/datas.ts'
import type { EncontroOcupado, FaixaDeDisponibilidade, RegrasDeAgenda } from './tipos.ts'

export type HorarioLivre = { inicio: Date; fim: Date }

type InstanteDeEntrada = Date | string | number

export type EntradaDeHorarios = {
  agora: InstanteDeEntrada
  disponibilidade: ReadonlyArray<
    Pick<FaixaDeDisponibilidade, 'dia_semana' | 'hora_inicio' | 'hora_fim'>
  >
  bloqueios: ReadonlyArray<{ inicio: InstanteDeEntrada; fim: InstanteDeEntrada }>
  encontros: ReadonlyArray<
    Pick<EncontroOcupado, 'status'> & { inicio: InstanteDeEntrada; fim: InstanteDeEntrada }
  >
  regras: RegrasDeAgenda
}

/** Status de encontro que ocupa a agenda (os mesmos do SQL). */
export const STATUS_QUE_OCUPAM: readonly string[] = ['agendado', 'realizado']

const MINUTO = 60_000
const HORA = 60 * MINUTO
const DIA = 24 * HORA

const ms = (entrada: InstanteDeEntrada): number =>
  entrada instanceof Date ? entrada.getTime() : new Date(entrada).getTime()

/** "19:00" ou "19:00:00" (como o Postgres devolve) em minutos desde meia-noite; null se inválido. */
export function minutosDaHora(hora: string): number | null {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(hora.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

/** Minutos desde meia-noite em "HH:MM". */
export function horaDosMinutos(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Soma dias a uma data civil "AAAA-MM-DD" (sem fuso, sem horário de verão). */
export function somarDias(dia: string, dias: number): string {
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10)
}

/** Dia da semana (0 = domingo) de uma data civil "AAAA-MM-DD". */
export function diaDaSemana(dia: string): number {
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay()
}

/** Data civil de Brasília ("AAAA-MM-DD") de um instante. */
export function diaDeBrasilia(instante: InstanteDeEntrada): string {
  return formatInTimeZone(new Date(ms(instante)), FUSO_HORARIO, 'yyyy-MM-dd')
}

/** Instante real (ms) de uma data civil mais uma hora local de Brasília. */
function instanteLocal(dia: string, hora: string): number {
  const minutos = minutosDaHora(hora)
  if (minutos === null) return Number.NaN
  return deBrasiliaParaInstante(`${dia}T${horaDosMinutos(minutos)}:00`).getTime()
}

/** Dois intervalos semiabertos `[a1, a2)` e `[b1, b2)` se sobrepõem? (como `tstzrange && tstzrange`) */
const sobrepoe = (a1: number, a2: number, b1: number, b2: number) => a1 < b2 && b1 < a2

/** Horários em que um encontro pode começar, do mais cedo para o mais tarde. */
export function horariosLivres(entrada: EntradaDeHorarios): HorarioLivre[] {
  const { regras } = entrada
  const duracao = regras.duracao_minutos * MINUTO
  const intervalo = regras.intervalo_minutos * MINUTO
  const passo = duracao + intervalo
  if (!(duracao > 0) || !(passo > 0)) return []

  const agora = ms(entrada.agora)
  if (Number.isNaN(agora)) return []
  const minimo = agora + regras.antecedencia_horas * HORA
  const limite = agora + regras.janela_dias * DIA

  const bloqueios = entrada.bloqueios.map((b) => [ms(b.inicio), ms(b.fim)] as const)
  const ocupados = entrada.encontros
    .filter((e) => e.status === undefined || STATUS_QUE_OCUPAM.includes(e.status))
    .map((e) => [ms(e.inicio) - intervalo, ms(e.fim) + intervalo] as const)

  const hoje = diaDeBrasilia(agora)
  const saida: HorarioLivre[] = []

  for (let n = 0; n <= regras.janela_dias; n++) {
    const dia = somarDias(hoje, n)
    const dow = diaDaSemana(dia)
    for (const faixa of entrada.disponibilidade) {
      if (faixa.dia_semana !== dow) continue
      const abre = instanteLocal(dia, faixa.hora_inicio)
      const fecha = instanteLocal(dia, faixa.hora_fim)
      if (Number.isNaN(abre) || Number.isNaN(fecha)) continue
      for (let inicio = abre; inicio <= fecha - duracao; inicio += passo) {
        const fim = inicio + duracao
        if (inicio < minimo || inicio >= limite) continue
        if (bloqueios.some(([b1, b2]) => sobrepoe(b1, b2, inicio, fim))) continue
        if (ocupados.some(([e1, e2]) => sobrepoe(e1, e2, inicio, fim))) continue
        saida.push({ inicio: new Date(inicio), fim: new Date(fim) })
      }
    }
  }

  return saida.sort((a, b) => a.inicio.getTime() - b.inicio.getTime())
}

/** Agrupa os horários por dia de Brasília ("AAAA-MM-DD"), mantendo a ordem. */
export function agruparPorDia(horarios: readonly HorarioLivre[]): Array<[string, HorarioLivre[]]> {
  const mapa = new Map<string, HorarioLivre[]>()
  for (const h of horarios) {
    const dia = diaDeBrasilia(h.inicio)
    const lista = mapa.get(dia)
    if (lista) lista.push(h)
    else mapa.set(dia, [h])
  }
  return [...mapa.entries()]
}
