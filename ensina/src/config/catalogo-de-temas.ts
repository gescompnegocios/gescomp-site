import { TEMAS } from './funil.ts'
import { MODULOS, TEMAS_COMPLEMENTARES } from './modulos.ts'

export type TipoDeTema = 'modulo' | 'complementar'
export type CadastroDeTema = { titulo: string; descricao: string; tipo: TipoDeTema }
export type TemaDoCatalogo = CadastroDeTema & { slug: string; ativo: boolean; ordem: number }

export const LIMITE_TITULO_TEMA = 100
export const LIMITE_DESCRICAO_TEMA = 280
export const SLUG_DE_TEMA = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const chaveDoTema = (valor: string): string =>
  valor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ')

export const slugDoTitulo = (titulo: string): string =>
  chaveDoTema(titulo)
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 64)
    .replace(/^-+|-+$/g, '') || 'tema'

/** Os títulos, descrições e tipos existentes, não uma lista fictícia de "outros". */
export function temasIniciaisDoCatalogo(): TemaDoCatalogo[] {
  const resumos = new Map([
    ...MODULOS.map(({ titulo, resumo }) => [titulo, resumo] as const),
    ...TEMAS_COMPLEMENTARES.map(({ titulo, descricao }) => [titulo, descricao] as const),
  ])
  return TEMAS.map((tema, indice) => ({
    slug: tema.id,
    titulo: tema.rotulo,
    descricao: resumos.get(tema.rotulo) ?? '',
    tipo: tema.tipo,
    ativo: true,
    ordem: (indice + 1) * 10,
  }))
}

export function lerCadastroDeTema(dados: unknown): CadastroDeTema | null {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return null
  const { titulo, descricao, tipo } = dados as Record<string, unknown>
  if (typeof titulo !== 'string' || typeof descricao !== 'string') return null
  const nome = titulo.trim().replace(/\s+/g, ' ')
  const resumo = descricao.trim().replace(/\r\n/g, '\n')
  if (
    nome.length < 2 ||
    nome.length > LIMITE_TITULO_TEMA ||
    !/[\p{L}\p{N}]/u.test(nome) ||
    /\p{Cc}/u.test(nome) ||
    resumo.length > LIMITE_DESCRICAO_TEMA ||
    /\p{Cc}/u.test(resumo.replace(/[\t\n\r]/g, '')) ||
    (tipo !== 'modulo' && tipo !== 'complementar')
  )
    return null
  return { titulo: nome, descricao: resumo, tipo }
}
