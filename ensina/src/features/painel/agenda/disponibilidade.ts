/**
 * Faixas de atendimento da semana: validação, comparação e cálculo do que mudou. Tudo puro (sem React
 * nem rede) para testar no Node.
 */
import { horaDosMinutos, minutosDaHora } from './horarios.ts'
import type { FaixaDeDisponibilidade } from './tipos.ts'

/** Passo das horas de atendimento, em minutos. */
export const PASSO_DAS_FAIXAS = 15

export type ErrosDaFaixa = {
  inicio?: string
  fim?: string
  /** Problema da faixa como um todo (ex.: sobreposição). */
  geral?: string
}

export type NovaFaixa = Omit<FaixaDeDisponibilidade, 'id'>

const PREFIXO_DO_ID_NOVO = 'novo-'

/** Id temporário de uma faixa que ainda não foi gravada. */
export const idDeFaixaNova = (sequencia: number) => `${PREFIXO_DO_ID_NOVO}${sequencia}`
export const faixaEhNova = (f: Pick<FaixaDeDisponibilidade, 'id'>) =>
  f.id.startsWith(PREFIXO_DO_ID_NOVO)

/** "19:00:00" (Postgres) vira "19:00". Texto fora do formato é devolvido como veio. */
export function normalizarHora(hora: string): string {
  const minutos = minutosDaHora(hora)
  return minutos === null ? hora : horaDosMinutos(minutos)
}

function validarHora(valor: string, rotulo: 'início' | 'fim'): string | undefined {
  if (valor.trim() === '') return `Informe a hora de ${rotulo}.`
  const minutos = minutosDaHora(valor)
  if (minutos === null) return `A hora de ${rotulo} não é válida. Use o formato 19:00.`
  if (minutos % PASSO_DAS_FAIXAS !== 0) {
    return `Use horas de 15 em 15 minutos (19:00, 19:15, 19:30...). A hora de ${rotulo} é ${valor}.`
  }
  return undefined
}

/** Valida uma faixa sozinha: horas válidas, múltiplas de 15 minutos e fim depois do início. */
export function validarFaixa(faixa: Pick<NovaFaixa, 'hora_inicio' | 'hora_fim'>): ErrosDaFaixa {
  const erros: ErrosDaFaixa = {}
  const inicio = validarHora(faixa.hora_inicio, 'início')
  const fim = validarHora(faixa.hora_fim, 'fim')
  if (inicio) erros.inicio = inicio
  if (fim) erros.fim = fim
  if (!inicio && !fim) {
    const i = minutosDaHora(faixa.hora_inicio) ?? 0
    const f = minutosDaHora(faixa.hora_fim) ?? 0
    if (f <= i) erros.fim = 'O fim precisa ser depois do início.'
  }
  return erros
}

/** Há algum erro neste conjunto? */
export const temErro = (erros: ErrosDaFaixa | undefined): boolean =>
  Boolean(erros && (erros.inicio || erros.fim || erros.geral))

/**
 * Valida a semana inteira: cada faixa e a sobreposição entre faixas do MESMO dia. Faixas que apenas se
 * encostam (uma termina quando a outra começa) são aceitas. Devolve os erros por id da faixa.
 */
export function validarSemana(
  faixas: readonly FaixaDeDisponibilidade[],
): Map<string, ErrosDaFaixa> {
  const erros = new Map<string, ErrosDaFaixa>()
  for (const f of faixas) {
    const e = validarFaixa(f)
    if (temErro(e)) erros.set(f.id, e)
  }

  const validas = faixas.filter((f) => !temErro(erros.get(f.id)))
  for (const dia of new Set(validas.map((f) => f.dia_semana))) {
    const doDia = validas
      .filter((f) => f.dia_semana === dia)
      .map((f) => ({
        f,
        ini: minutosDaHora(f.hora_inicio) ?? 0,
        fim: minutosDaHora(f.hora_fim) ?? 0,
      }))
      .sort((a, b) => a.ini - b.ini || a.fim - b.fim)
    for (let i = 0; i < doDia.length; i++) {
      for (let j = i + 1; j < doDia.length; j++) {
        const a = doDia[i]!
        const b = doDia[j]!
        if (b.ini >= a.fim) break
        const marcar = (alvo: typeof a, outra: typeof a) => {
          const atual = erros.get(alvo.f.id) ?? {}
          atual.geral ??= `Esta faixa se sobrepõe à faixa das ${outra.f.hora_inicio} às ${outra.f.hora_fim} do mesmo dia.`
          erros.set(alvo.f.id, atual)
        }
        marcar(a, b)
        marcar(b, a)
      }
    }
  }
  return erros
}

/**
 * Aviso (não é erro) quando a faixa é mais curta que o encontro: ela é aceita, mas não gera nenhum
 * horário para o aluno.
 */
export function avisoDeDuracao(
  faixa: Pick<NovaFaixa, 'hora_inicio' | 'hora_fim'>,
  duracaoMinutos: number,
): string | null {
  if (temErro(validarFaixa(faixa))) return null
  const total = (minutosDaHora(faixa.hora_fim) ?? 0) - (minutosDaHora(faixa.hora_inicio) ?? 0)
  return total < duracaoMinutos
    ? `Esta faixa tem ${total} minutos e o encontro dura ${duracaoMinutos}: nenhum horário será oferecido nela.`
    : null
}

/** Faixas ordenadas por dia da semana (segunda a domingo) e depois por horário. */
export function ordenarFaixas<T extends NovaFaixa>(faixas: readonly T[]): T[] {
  const ordemDoDia = (d: number) => (d === 0 ? 7 : d)
  return [...faixas].sort(
    (a, b) =>
      ordemDoDia(a.dia_semana) - ordemDoDia(b.dia_semana) ||
      (minutosDaHora(a.hora_inicio) ?? 0) - (minutosDaHora(b.hora_inicio) ?? 0) ||
      (minutosDaHora(a.hora_fim) ?? 0) - (minutosDaHora(b.hora_fim) ?? 0),
  )
}

/** Duas listas de faixas são iguais (mesmos ids, dias e horas, em qualquer ordem)? */
export function semanasIguais(
  a: readonly FaixaDeDisponibilidade[],
  b: readonly FaixaDeDisponibilidade[],
): boolean {
  if (a.length !== b.length) return false
  const chave = (f: FaixaDeDisponibilidade) =>
    `${f.id}|${f.dia_semana}|${normalizarHora(f.hora_inicio)}|${normalizarHora(f.hora_fim)}`
  const sa = a.map(chave).sort()
  const sb = b.map(chave).sort()
  return sa.every((v, i) => v === sb[i])
}

export type MudancasDaSemana = {
  criar: NovaFaixa[]
  atualizar: FaixaDeDisponibilidade[]
  remover: string[]
}

/** O que precisa ser gravado para a lista gravada (`atual`) virar o rascunho. */
export function calcularMudancas(
  atual: readonly FaixaDeDisponibilidade[],
  rascunho: readonly FaixaDeDisponibilidade[],
): MudancasDaSemana {
  const gravadas = new Map(atual.map((f) => [f.id, f]))
  const mudancas: MudancasDaSemana = { criar: [], atualizar: [], remover: [] }
  const mantidos = new Set<string>()
  for (const f of rascunho) {
    const antiga = gravadas.get(f.id)
    if (!antiga || faixaEhNova(f)) {
      mudancas.criar.push({
        dia_semana: f.dia_semana,
        hora_inicio: f.hora_inicio,
        hora_fim: f.hora_fim,
      })
      continue
    }
    mantidos.add(f.id)
    if (
      antiga.dia_semana !== f.dia_semana ||
      normalizarHora(antiga.hora_inicio) !== f.hora_inicio ||
      normalizarHora(antiga.hora_fim) !== f.hora_fim
    ) {
      mudancas.atualizar.push(f)
    }
  }
  for (const f of atual) if (!mantidos.has(f.id)) mudancas.remover.push(f.id)
  return mudancas
}

/** Horário sugerido ao adicionar uma faixa: a que sobra depois da última do dia, ou 19:00–22:00. */
export function sugestaoDeNovaFaixa(
  doDia: readonly Pick<NovaFaixa, 'hora_inicio' | 'hora_fim'>[],
): Pick<NovaFaixa, 'hora_inicio' | 'hora_fim'> {
  if (doDia.length === 0) return { hora_inicio: '19:00', hora_fim: '22:00' }
  const ultimoFim = Math.max(...doDia.map((f) => minutosDaHora(f.hora_fim) ?? 0))
  const inicio = Math.min(ultimoFim + 60, 22 * 60)
  const fim = Math.min(inicio + 180, 23 * 60 + 45)
  return fim > inicio
    ? { hora_inicio: horaDosMinutos(inicio), hora_fim: horaDosMinutos(fim) }
    : { hora_inicio: '19:00', hora_fim: '22:00' }
}

/** "19:00 às 22:00" */
export const descreverFaixa = (f: Pick<NovaFaixa, 'hora_inicio' | 'hora_fim'>) =>
  `${f.hora_inicio} às ${f.hora_fim}`
