/**
 * Cliente do funil no navegador, atrás da interface `ApiFunil`.
 *  - `criarApiReal`: chama a Edge Function `funil-enviar` por fetch (produção).
 *  - `api-simulada.ts`: versão de desenvolvimento e de testes, sem rede e sem dados reais.
 * A tela só conhece a interface; quem escolhe a implementação é `cliente.ts`.
 */
import type { Atribuicao } from '../../lib/atribuicao.ts'
import { municipioOficial } from '../../lib/municipios.ts'
import { digitosDoWhatsApp, type FormularioDoFunil } from './validacao.ts'

export type PedidoDoFunil = Omit<
  FormularioDoFunil,
  'whatsapp' | 'aceite_privacidade' | 'declaracao_maioridade'
> & {
  /** Só dígitos com DDD (o servidor acrescenta o 55). */
  whatsapp: string
  aceite_privacidade: true
  declaracao_maioridade: true
  utm: Atribuicao
}

/** Resposta da Edge Function. O link do WhatsApp só vem para quem é qualificado. */
export type ResultadoDoEnvio = {
  qualificado: boolean
  codigo: string
  whatsapp_url: string | null
}

export interface ApiFunil {
  /** Envia as respostas. Lança `ErroApiFunil` (mensagem pronta para mostrar) se não der certo. */
  enviar(pedido: PedidoDoFunil): Promise<ResultadoDoEnvio>
}

export class ErroApiFunil extends Error {
  /** Status HTTP (0 = sem resposta do servidor). */
  status: number
  /** Mensagens por campo, quando o servidor recusou algum dado. */
  campos: Record<string, string>
  constructor(mensagem: string, status: number, campos: Record<string, string> = {}) {
    super(mensagem)
    this.name = 'ErroApiFunil'
    this.status = status
    this.campos = campos
  }
}

export const MSG_SEM_CONEXAO =
  'Não foi possível enviar agora. Confira sua internet e tente de novo em instantes.'
export const MSG_ERRO_GERAL =
  'Não foi possível enviar suas respostas agora. Tente novamente em instantes.'

/** Monta o corpo do pedido a partir do formulário (o aceite já foi conferido). */
export function montarPedido(valores: FormularioDoFunil, utm: Atribuicao): PedidoDoFunil {
  return {
    ...valores,
    cidade: municipioOficial(valores.uf, valores.cidade) ?? valores.cidade,
    whatsapp: digitosDoWhatsApp(valores.whatsapp),
    aceite_privacidade: true,
    declaracao_maioridade: true,
    utm,
  }
}

export type FetchLike = (
  url: string,
  init: {
    method: 'POST'
    headers: Record<string, string>
    body: string
    signal?: AbortSignal
  },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>

export type OpcoesDaApiReal = {
  /** Endereço do projeto Supabase (VITE_SUPABASE_URL). Vazio: o envio não está disponível. */
  urlDoProjeto: string
  /** Chave pública (anon/publishable), opcional: segue no cabeçalho `apikey`. */
  chavePublica?: string
  endpoint?: string
  fetch: FetchLike
  tempoLimiteMs?: number
}

function conferirResposta(dados: unknown): ResultadoDoEnvio {
  if (dados && typeof dados === 'object') {
    const d = dados as Record<string, unknown>
    const url = d.whatsapp_url
    if (
      typeof d.qualificado === 'boolean' &&
      typeof d.codigo === 'string' &&
      /^GE-[A-Z0-9]{4}$/.test(d.codigo) &&
      (url === null || (typeof url === 'string' && url.startsWith('https://wa.me/')))
    ) {
      return { qualificado: d.qualificado, codigo: d.codigo, whatsapp_url: url }
    }
  }
  throw new ErroApiFunil(MSG_ERRO_GERAL, 0)
}

function lerJson(texto: string): unknown {
  try {
    return JSON.parse(texto) as unknown
  } catch {
    return null
  }
}

export function criarApiReal(opcoes: OpcoesDaApiReal): ApiFunil {
  return {
    async enviar(pedido) {
      const base = opcoes.urlDoProjeto.trim().replace(/\/+$/, '')
      if (!base) {
        throw new ErroApiFunil('O envio ainda não está disponível neste ambiente.', 0)
      }
      const cabecalhos: Record<string, string> = { 'Content-Type': 'application/json' }
      if (opcoes.chavePublica) cabecalhos.apikey = opcoes.chavePublica

      const controle = new AbortController()
      const relogio = setTimeout(() => controle.abort(), opcoes.tempoLimiteMs ?? 15000)
      let resposta: Awaited<ReturnType<FetchLike>>
      let texto: string
      try {
        resposta = await opcoes.fetch(opcoes.endpoint ?? `${base}/functions/v1/funil-enviar`, {
          method: 'POST',
          headers: cabecalhos,
          body: JSON.stringify(pedido),
          signal: controle.signal,
        })
        texto = await resposta.text()
      } catch {
        throw new ErroApiFunil(MSG_SEM_CONEXAO, 0)
      } finally {
        clearTimeout(relogio)
      }

      const dados = lerJson(texto)
      if (!resposta.ok) {
        const d = dados && typeof dados === 'object' ? (dados as Record<string, unknown>) : {}
        const campos: Record<string, string> = {}
        if (d.campos && typeof d.campos === 'object') {
          for (const [k, v] of Object.entries(d.campos)) if (typeof v === 'string') campos[k] = v
        }
        const mensagem = typeof d.erro === 'string' && d.erro ? d.erro : MSG_ERRO_GERAL
        throw new ErroApiFunil(mensagem, resposta.status, campos)
      }
      return conferirResposta(dados)
    },
  }
}
