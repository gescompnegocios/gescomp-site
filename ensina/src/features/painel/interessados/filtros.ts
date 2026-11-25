/**
 * Filtros, busca e ordenação da lista de interessados. Tudo puro e sem React, para testar no Node.
 * Datas no fuso de Brasília: "hoje" e "últimos 7 dias" contam dias do calendário de Brasília.
 */
import { formatInTimeZone } from 'date-fns-tz'
import { FUSO_HORARIO } from '../../../lib/datas.ts'
import { normalizarCodigo, normalizarTexto, soDigitos } from './texto.ts'
import type { Lead, StatusDoLead } from './tipos.ts'

/** `ativos` = Novos e Em conversa (padrão do pacote); `todos` = sem filtro de status. */
export type FiltroDeStatus = 'ativos' | 'todos' | StatusDoLead
export type FiltroDeQualificado = 'todos' | 'sim' | 'nao'
export type FiltroDePeriodo = 'todos' | 'hoje' | '7dias' | '30dias'
/** `todos`, o `slug` de um tema ou `outro` (Outro assunto). */
export type FiltroDeTema = string
export type Ordem = 'recentes' | 'antigos' | 'pontos_desc' | 'pontos_asc'

export type Filtros = {
  busca: string
  status: FiltroDeStatus
  qualificado: FiltroDeQualificado
  tema: FiltroDeTema
  periodo: FiltroDePeriodo
  soNaoVistos: boolean
  ordem: Ordem
}

export const FILTROS_PADRAO: Filtros = {
  busca: '',
  status: 'ativos',
  qualificado: 'todos',
  tema: 'todos',
  periodo: 'todos',
  soNaoVistos: false,
  ordem: 'recentes',
}

export const FILTRO_DE_TEMA_OUTRO = 'outro'

// ----------------------------------------------------------------------------- período

/** Dia do calendário de Brasília no formato `aaaa-mm-dd` (comparável como texto). */
export function diaDeBrasilia(instante: Date | string | number): string {
  const data = instante instanceof Date ? instante : new Date(instante)
  if (Number.isNaN(data.getTime())) return ''
  return formatInTimeZone(data, FUSO_HORARIO, 'yyyy-MM-dd')
}

function recuarDias(dia: string, dias: number): string {
  const [a, m, d] = dia.split('-').map(Number)
  const base = new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, d ?? 1))
  base.setUTCDate(base.getUTCDate() - dias)
  return base.toISOString().slice(0, 10)
}

/** Primeiro dia (de Brasília) que ainda conta no período, ou null para "todo o período". */
export function primeiroDiaDoPeriodo(periodo: FiltroDePeriodo, agora: Date): string | null {
  const hoje = diaDeBrasilia(agora)
  if (periodo === 'hoje') return hoje
  if (periodo === '7dias') return recuarDias(hoje, 6)
  if (periodo === '30dias') return recuarDias(hoje, 29)
  return null
}

// ----------------------------------------------------------------------------- busca

/** Busca por nome, e-mail, código e WhatsApp. Cada palavra digitada precisa aparecer em algum deles. */
export function combinaComBusca(lead: Lead, busca: string): boolean {
  const consulta = normalizarTexto(busca)
  if (!consulta) return true

  // Só número (com ou sem máscara, com ou sem 55): compara com o WhatsApp.
  if (/^[\d\s()+.-]+$/.test(busca.trim())) {
    const digitos = soDigitos(busca)
    return digitos.length >= 3 && soDigitos(lead.whatsapp).includes(digitos)
  }

  const codigo = normalizarTexto(lead.codigo)
  const palheiro = [
    normalizarTexto(lead.nome),
    normalizarTexto(lead.email ?? ''),
    codigo,
    codigo.replace('-', ''),
  ]
  return consulta.split(' ').every((palavra) => palheiro.some((campo) => campo.includes(palavra)))
}

/** O interessado cujo código é exatamente o digitado (ignora maiúsculas, espaços e hífen), se houver. */
export function acharPorCodigo(leads: readonly Lead[], busca: string): Lead | null {
  const codigo = normalizarCodigo(busca)
  if (!codigo) return null
  return leads.find((l) => l.codigo.toUpperCase() === codigo) ?? null
}

// ----------------------------------------------------------------------------- filtros

function passaNoStatus(lead: Lead, status: FiltroDeStatus): boolean {
  if (status === 'todos') return true
  if (status === 'ativos') return lead.status === 'novo' || lead.status === 'em_conversa'
  return lead.status === status
}

function passaNoTema(lead: Lead, tema: FiltroDeTema): boolean {
  if (tema === 'todos') return true
  if (tema === FILTRO_DE_TEMA_OUTRO) return !lead.tema_slug
  return lead.tema_slug === tema
}

function passaNoQualificado(lead: Lead, filtro: FiltroDeQualificado): boolean {
  if (filtro === 'todos') return true
  return filtro === 'sim' ? lead.qualificado : !lead.qualificado
}

export function passaNosFiltros(lead: Lead, filtros: Filtros, agora: Date): boolean {
  if (!passaNoStatus(lead, filtros.status)) return false
  if (!passaNoQualificado(lead, filtros.qualificado)) return false
  if (!passaNoTema(lead, filtros.tema)) return false
  if (filtros.soNaoVistos && lead.visto_em) return false
  const inicio = primeiroDiaDoPeriodo(filtros.periodo, agora)
  if (inicio !== null && diaDeBrasilia(lead.criado_em) < inicio) return false
  return combinaComBusca(lead, filtros.busca)
}

// ----------------------------------------------------------------------------- ordem

function porData(a: Lead, b: Lead): number {
  return Date.parse(b.criado_em) - Date.parse(a.criado_em)
}

/** Ordena sem alterar a lista original. Empate: o mais recente primeiro; depois o código. */
export function ordenarLeads(leads: readonly Lead[], ordem: Ordem): Lead[] {
  const copia = [...leads]
  const desempate = (a: Lead, b: Lead) => porData(a, b) || a.codigo.localeCompare(b.codigo)
  if (ordem === 'antigos') {
    return copia.sort((a, b) => -porData(a, b) || a.codigo.localeCompare(b.codigo))
  }
  if (ordem === 'pontos_desc') {
    return copia.sort((a, b) => b.pontuacao - a.pontuacao || desempate(a, b))
  }
  if (ordem === 'pontos_asc') {
    return copia.sort((a, b) => a.pontuacao - b.pontuacao || desempate(a, b))
  }
  return copia.sort(desempate)
}

// ----------------------------------------------------------------------------- consulta

export type ResultadoDaConsulta = {
  itens: Lead[]
  /** Preenchido quando a busca é um código completo que existe: a lista mostra só essa ficha. */
  achadoPorCodigo: Lead | null
}

/**
 * Aplica busca, filtros e ordem. Se a busca for um código completo (`GE-4F7K`, `ge 4f7k`, `4f7k`) e a
 * ficha existir, ela vem sozinha, SEM os filtros (achada direto, mesmo que esteja perdida ou antiga).
 */
export function consultarLeads(
  leads: readonly Lead[],
  filtros: Filtros,
  agora: Date = new Date(),
): ResultadoDaConsulta {
  const direto = acharPorCodigo(leads, filtros.busca)
  if (direto) return { itens: [direto], achadoPorCodigo: direto }
  const itens = ordenarLeads(
    leads.filter((l) => passaNosFiltros(l, filtros, agora)),
    filtros.ordem,
  )
  return { itens, achadoPorCodigo: null }
}

export function contarNaoVistos(leads: readonly Lead[]): number {
  return leads.reduce((n, l) => (l.visto_em ? n : n + 1), 0)
}

/** Há algum filtro diferente do padrão (a ordem não conta)? */
export function temFiltroAtivo(filtros: Filtros): boolean {
  return (
    filtros.busca.trim() !== '' ||
    filtros.status !== FILTROS_PADRAO.status ||
    filtros.qualificado !== FILTROS_PADRAO.qualificado ||
    filtros.tema !== FILTROS_PADRAO.tema ||
    filtros.periodo !== FILTROS_PADRAO.periodo ||
    filtros.soNaoVistos
  )
}
