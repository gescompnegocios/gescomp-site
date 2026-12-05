import { useQuery } from '@tanstack/react-query'
import { PREVIA_LOCAL_DA_MENTORIA } from '@/config/ambiente'
import { conferirArquivoDaVsl, type TipoDoVideoDaVsl } from '@/lib/midia-vsl'
import { obterSupabase } from '@/lib/supabase'

const BUCKET_HML = 'vsl-homologacao'
export const MIDIA_HOSPEDADA_HML =
  (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/[/]+$/, '') ===
  'https://qoyvypeyqspdlkfermmd.supabase.co'

async function midiaHospedada(): Promise<MidiaSalva | null> {
  const bucket = obterSupabase().storage.from(BUCKET_HML)
  const { data, error } = await bucket.list('principal', {
    limit: 1, sortBy: { column: 'created_at', order: 'desc' },
  })
  if (error) throw error
  const salvo = data?.[0]
  if (!salvo) return null
  return assinarMidiaHospedada(salvo.name, Number(salvo.metadata?.size ?? 0))
}

async function assinarMidiaHospedada(nome: string, tamanho: number): Promise<MidiaSalva> {
  const { data, error } = await obterSupabase().storage.from(BUCKET_HML)
    .createSignedUrl('principal/' + nome, 900)
  if (error || !data?.signedUrl) throw error ?? new Error('O vídeo não pôde ser aberto.')
  return {
    nome: null,
    tipo: nome.endsWith('.mp4') ? 'video/mp4' : 'video/webm',
    tamanho,
    revisao: null,
    urlAdmin: data.signedUrl,
  }
}

const API = '/compra/painel/api/vsl'
const CAMINHO_DO_VIDEO = '/compra/midia'
export const CHAVE_DA_VSL_PUBLICA = ['mentoria', 'midia-da-previa']
export const CHAVE_DA_VSL_ADMIN = ['painel', 'mentoria', 'midia-da-previa']

export type MidiaSalva = {
  tipo: TipoDoVideoDaVsl
  tamanho: number
  nome: string | null
  revisao: string | null
  urlAdmin?: string
}
export type AcessoDaMidia = { autorizado: boolean; midia: MidiaSalva | null }

export class ErroDaMidiaDaPrevia extends Error {
  readonly status: number
  constructor(mensagem: string, status: number) {
    super(mensagem)
    this.name = 'ErroDaMidiaDaPrevia'
    this.status = status
  }
}

export function enderecoDaMidia(revisao: unknown): string {
  return typeof revisao === 'string' &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(revisao)
    ? CAMINHO_DO_VIDEO + '?v=' + revisao
    : CAMINHO_DO_VIDEO
}

async function requisitar(caminho: string, opcoes?: RequestInit) {
  if (!PREVIA_LOCAL_DA_MENTORIA) throw new Error('O upload local não está disponível.')
  return fetch(caminho, {
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    ...opcoes,
  })
}

async function respostaDaMidia(resposta: Response): Promise<MidiaSalva | null> {
  const dados = await resposta.json().catch(() => null)
  if (!resposta.ok || !dados || typeof dados !== 'object' || !('midia' in dados)) {
    throw new ErroDaMidiaDaPrevia(
      typeof dados?.erro === 'string' ? dados.erro : 'Não foi possível acessar o envio de vídeo.',
      resposta.status,
    )
  }
  return dados.midia
}

export function useAcessoDaMidia() {
  return useQuery({
    queryKey: CHAVE_DA_VSL_ADMIN,
    queryFn: async ({ signal }): Promise<AcessoDaMidia> => {
      if (MIDIA_HOSPEDADA_HML) {
        const { data: { user }, error } = await obterSupabase().auth.getUser()
        if (error || !user) throw new Error('Entre novamente para acessar o vídeo.')
        return { autorizado: true, midia: await midiaHospedada() }
      }
      const resposta = await requisitar(API, { signal })
      if (resposta.status === 401) return { autorizado: false, midia: null }
      return { autorizado: true, midia: await respostaDaMidia(resposta) }
    },
    retry: false,
  })
}

export function useMidiaDaVslPublica() {
  return useQuery({
    queryKey: CHAVE_DA_VSL_PUBLICA,
    enabled: PREVIA_LOCAL_DA_MENTORIA || MIDIA_HOSPEDADA_HML,
    queryFn: async ({ signal }): Promise<string | null> => {
      const resposta = await requisitar('/compra/video', { signal })
      if (!resposta.ok) throw new Error('Não foi possível carregar o vídeo.')
      const dados = await resposta.json()
      return dados?.url === CAMINHO_DO_VIDEO ? enderecoDaMidia(dados.revisao) : null
    },
    retry: false,
  })
}

export async function autorizarEnvioDaPrevia(
  senha: string,
  signal: AbortSignal,
): Promise<MidiaSalva | null> {
  const corpo = new URLSearchParams({ senha })
  return respostaDaMidia(await requisitar(API + '/entrar', { method: 'POST', body: corpo, signal }))
}

export async function enviarMidiaDaVsl(arquivo: File, signal: AbortSignal): Promise<MidiaSalva> {
  if (MIDIA_HOSPEDADA_HML) {
    const validacao = await conferirArquivoDaVsl(arquivo)
    if (!validacao.valido) throw new ErroDaMidiaDaPrevia('Selecione um vídeo MP4 ou WebM válido.', 400)
    signal.throwIfAborted()
    const tipo = validacao.tipo
    const nome = crypto.randomUUID() + (tipo === 'video/mp4' ? '.mp4' : '.webm')
    const { error } = await obterSupabase().storage.from(BUCKET_HML).upload('principal/' + nome, arquivo, {
      contentType: tipo, upsert: false, cacheControl: '0',
    })
    if (error) throw error
    return assinarMidiaHospedada(nome, arquivo.size)
  }
  const corpo = new FormData()
  corpo.append('video', arquivo)
  const midia = await respostaDaMidia(
    await requisitar(API, { method: 'POST', body: corpo, signal }),
  )
  if (!midia)
    throw new Error(
      'O servidor não confirmou o vídeo. Confira a mídia salva antes de tentar novamente.',
    )
  return midia
}
