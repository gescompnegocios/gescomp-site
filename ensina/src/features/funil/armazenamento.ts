/**
 * Respostas e resultado do funil no `sessionStorage` (somem ao fechar a aba). Todo acesso passa
 * por try/catch: navegação privada, cota cheia ou bloqueio de armazenamento não podem quebrar o funil.
 * Nada vindo do armazenamento é confiado: o formato é conferido antes do uso.
 */
import { PASSOS } from '../../config/funil.ts'
import { VALORES_INICIAIS, type FormularioDoFunil } from './validacao.ts'

export type ArmazenamentoLike = {
  getItem(chave: string): string | null
  setItem(chave: string, valor: string): void
  removeItem(chave: string): void
}

export const CHAVE_DO_RASCUNHO = 'gescomp-ensina:funil:rascunho'
export const CHAVE_DO_RESULTADO = 'gescomp-ensina:funil:resultado'

/** O `sessionStorage` do navegador, ou null se não houver (Node) ou o acesso for bloqueado. */
export function armazenamentoDaSessao(): ArmazenamentoLike | null {
  try {
    return (globalThis as { sessionStorage?: ArmazenamentoLike }).sessionStorage ?? null
  } catch {
    return null
  }
}

function ler(chave: string, a: ArmazenamentoLike | null): unknown {
  if (!a) return null
  try {
    const bruto = a.getItem(chave)
    return bruto === null ? null : (JSON.parse(bruto) as unknown)
  } catch {
    return null
  }
}

function gravar(chave: string, valor: unknown, a: ArmazenamentoLike | null): void {
  if (!a) return
  try {
    a.setItem(chave, JSON.stringify(valor))
  } catch {
    // Sem armazenamento: o funil segue funcionando, só não guarda as respostas.
  }
}

function apagar(chave: string, a: ArmazenamentoLike | null): void {
  if (!a) return
  try {
    a.removeItem(chave)
  } catch {
    // ignorado de propósito
  }
}

// ----------------------------------------------------------------------------- rascunho

export type Rascunho = { passo: number; valores: FormularioDoFunil }

/** Guarda o passo e as respostas (sem o campo isca). */
export function salvarRascunho(
  rascunho: Rascunho,
  a: ArmazenamentoLike | null = armazenamentoDaSessao(),
): void {
  const valores: Partial<FormularioDoFunil> = { ...rascunho.valores }
  delete valores.site_empresa
  gravar(CHAVE_DO_RASCUNHO, { passo: rascunho.passo, valores }, a)
}

/** Lê o rascunho. Aceita só as chaves conhecidas, com o tipo certo; o resto é ignorado. */
export function lerRascunho(
  a: ArmazenamentoLike | null = armazenamentoDaSessao(),
): Rascunho | null {
  const bruto = ler(CHAVE_DO_RASCUNHO, a)
  if (!bruto || typeof bruto !== 'object') return null
  const { passo, valores: v } = bruto as { passo?: unknown; valores?: unknown }
  if (!v || typeof v !== 'object') return null
  const valores: FormularioDoFunil = { ...VALORES_INICIAIS }
  for (const chave of Object.keys(VALORES_INICIAIS) as (keyof FormularioDoFunil)[]) {
    const valor = (v as Record<string, unknown>)[chave]
    if (chave === 'aceite_privacidade') {
      if (typeof valor === 'boolean') valores.aceite_privacidade = valor
    } else if (typeof valor === 'string' && chave !== 'site_empresa') {
      valores[chave] = valor.slice(0, 600) as never
    }
  }
  const ultimo = PASSOS.length - 1
  const passoValido =
    typeof passo === 'number' && Number.isInteger(passo) && passo >= 0 && passo <= ultimo
  return { passo: passoValido ? passo : 0, valores }
}

export function limparRascunho(a: ArmazenamentoLike | null = armazenamentoDaSessao()): void {
  apagar(CHAVE_DO_RASCUNHO, a)
}

// ----------------------------------------------------------------------------- resultado

export type ResultadoGuardado = {
  qualificado: boolean
  codigo: string
  whatsapp_url: string | null
  primeiro_nome: string
}

const REGEX_CODIGO = /^GE-[A-Z0-9]{4}$/

export function salvarResultado(
  resultado: ResultadoGuardado,
  a: ArmazenamentoLike | null = armazenamentoDaSessao(),
): void {
  gravar(CHAVE_DO_RESULTADO, resultado, a)
}

/** Lê o resultado. Só aceita link do WhatsApp (https://wa.me/...): nada de outros endereços. */
export function lerResultado(
  a: ArmazenamentoLike | null = armazenamentoDaSessao(),
): ResultadoGuardado | null {
  const bruto = ler(CHAVE_DO_RESULTADO, a)
  if (!bruto || typeof bruto !== 'object') return null
  const r = bruto as Record<string, unknown>
  if (typeof r.qualificado !== 'boolean') return null
  if (typeof r.codigo !== 'string' || !REGEX_CODIGO.test(r.codigo)) return null
  if (typeof r.primeiro_nome !== 'string') return null
  const url = r.whatsapp_url
  if (url !== null && (typeof url !== 'string' || !url.startsWith('https://wa.me/'))) return null
  return {
    qualificado: r.qualificado,
    codigo: r.codigo,
    whatsapp_url: url,
    primeiro_nome: r.primeiro_nome.slice(0, 60),
  }
}

export function limparResultado(a: ArmazenamentoLike | null = armazenamentoDaSessao()): void {
  apagar(CHAVE_DO_RESULTADO, a)
}
