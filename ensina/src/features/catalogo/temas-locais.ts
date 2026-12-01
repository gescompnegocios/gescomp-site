import { useQuery } from '@tanstack/react-query'
import { PREVIA_LOCAL_DA_MENTORIA } from '@/config/ambiente'
import {
  lerCadastroDeTema,
  SLUG_DE_TEMA,
  temasIniciaisDoCatalogo,
  type CadastroDeTema,
  type TemaDoCatalogo,
} from '@/config/catalogo-de-temas'

const ROTA_ADMIN = '/compra/painel/api/temas'
export const CHAVE_TEMAS_PUBLICOS_DO_CATALOGO = ['agendamento', 'catalogo-de-temas', 'ativos']
export const CHAVE_TEMAS_ADMIN = ['painel', 'catalogo-de-temas']
export type { CadastroDeTema, TemaDoCatalogo }

export class ErroDoCatalogo extends Error {
  readonly status: number
  constructor(mensagem: string, status: number) {
    super(mensagem)
    this.name = 'ErroDoCatalogo'
    this.status = status
  }
}

function lerTema(dados: unknown): TemaDoCatalogo | null {
  const cadastro = lerCadastroDeTema(dados)
  if (!cadastro) return null
  const { slug, ativo, ordem } = dados as Record<string, unknown>
  if (
    typeof slug !== 'string' ||
    !SLUG_DE_TEMA.test(slug) ||
    typeof ativo !== 'boolean' ||
    typeof ordem !== 'number' ||
    !Number.isInteger(ordem) ||
    ordem < 1
  )
    return null
  return { ...cadastro, slug, ativo, ordem }
}

function lerTemas(dados: unknown): TemaDoCatalogo[] {
  if (!Array.isArray(dados)) throw new Error('O catálogo de temas não pôde ser carregado.')
  const itens = dados.map(lerTema)
  if (!itens.every((item): item is TemaDoCatalogo => item !== null)) {
    throw new Error('Não foi possível ler os temas.')
  }
  return itens
}

async function requisitar(caminho: string, opcoes?: RequestInit) {
  if (!PREVIA_LOCAL_DA_MENTORIA)
    throw new Error('O catálogo editável está disponível apenas na prévia.')
  return fetch(caminho, {
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    ...opcoes,
  })
}

async function obterJson(resposta: Response): Promise<Record<string, unknown> | unknown[]> {
  const dados: unknown = await resposta.json().catch(() => null)
  if (!resposta.ok || !dados || typeof dados !== 'object') {
    const mensagem =
      dados && typeof dados === 'object' && 'erro' in dados && typeof dados.erro === 'string'
        ? dados.erro
        : 'Não foi possível acessar o catálogo de temas.'
    throw new ErroDoCatalogo(mensagem, resposta.status)
  }
  return dados as Record<string, unknown> | unknown[]
}

/** Só consulta a API local com a prévia ligada; fora dela, não envia nenhuma requisição. */
export function useTemasPublicosDoCatalogo() {
  return useQuery({
    queryKey: CHAVE_TEMAS_PUBLICOS_DO_CATALOGO,
    enabled: PREVIA_LOCAL_DA_MENTORIA,
    initialData: PREVIA_LOCAL_DA_MENTORIA ? undefined : temasIniciaisDoCatalogo,
    retry: false,
    queryFn: async ({ signal }) => {
      if (!PREVIA_LOCAL_DA_MENTORIA) return temasIniciaisDoCatalogo()
      const dados = await obterJson(await requisitar('/compra/temas', { signal }))
      return lerTemas(dados).filter((tema) => tema.ativo)
    },
  })
}

export function useTemasDaGabriela() {
  return useQuery({
    queryKey: CHAVE_TEMAS_ADMIN,
    enabled: PREVIA_LOCAL_DA_MENTORIA,
    retry: false,
    queryFn: async ({ signal }) => {
      const r = await requisitar(ROTA_ADMIN, { signal })
      if (r.status === 401) return { autorizado: false, temas: [] as TemaDoCatalogo[] }
      const dados = await obterJson(r)
      return { autorizado: true, temas: lerTemas('temas' in dados ? dados.temas : null) }
    },
  })
}

export async function autorizarCatalogo(senha: string): Promise<TemaDoCatalogo[]> {
  const body = new URLSearchParams({ senha })
  const dados = await obterJson(await requisitar(ROTA_ADMIN + '/entrar', { method: 'POST', body }))
  return lerTemas('temas' in dados ? dados.temas : null)
}

export async function salvarTema(
  slug: string | null,
  mudancas: CadastroDeTema | { ativo: boolean },
) {
  const caminho = slug ? ROTA_ADMIN + '/' + encodeURIComponent(slug) : ROTA_ADMIN
  const dados = await obterJson(
    await requisitar(caminho, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(mudancas),
    }),
  )
  const tema = lerTema('tema' in dados ? dados.tema : null)
  if (!tema) throw new Error('Não foi possível confirmar a alteração do tema.')
  return tema
}
