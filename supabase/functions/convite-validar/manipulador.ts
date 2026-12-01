/**
 * Lógica da Edge Function `convite-validar` (sem `Deno.*`): recebe o token do link de cadastro e
 * devolve o estado do convite (`valido`, `usado`, `expirado` ou `invalido`) e, só se for válido, os
 * dados para preencher o cadastro. O `index.ts` só liga isto ao ambiente do Deno.
 *
 * Função ANÔNIMA (a pessoa ainda não tem conta; o link é a autorização). Por isso:
 *  - nada além do necessário sai daqui: valor, forma e data de pagamento, observação e e-mail do
 *    painel NÃO são devolvidos; `usado`, `expirado` e `invalido` não devolvem dado nenhum;
 *  - convite cancelado, token inexistente e token com formato errado respondem igual (`invalido`);
 *  - só o hash SHA-256 do token toca o banco, e o hash guardado é comparado em tempo constante;
 *  - limite de 10 tentativas INVÁLIDAS por hash de IP por hora (429), contado antes da consulta;
 *  - CORS só para `PUBLIC_SITE_URL`; corpo pequeno, só JSON.
 */
import { lerCorpoLimitado } from '../_shared/corpo.ts'
import { cabecalhosCors, origemDoSite, respostaJson, responderOpcoes } from '../_shared/cors.ts'
import {
  formatoDeTokenValido,
  hashDoToken,
  iguaisEmTempoConstante,
} from '../_shared/token-convite.ts'
import { hashDoIp, ipDaRequisicao } from '../funil-enviar/manipulador.ts'
import { tituloDoTemaDoConvite } from '../convite-gerar/regras.ts'
import type { ConviteParaValidar, LimitadorDeTentativas, RepositorioValidacao } from './tipos.ts'

export const LIMITE_DE_TENTATIVAS_INVALIDAS = 10
export const JANELA_DO_LIMITE_MS = 60 * 60 * 1000
const TAMANHO_MAXIMO_DO_CORPO = 600

export type EstadoDoConvite = 'valido' | 'usado' | 'expirado' | 'invalido'

export const MENSAGENS: Record<Exclude<EstadoDoConvite, 'valido'>, string> = {
  usado: 'Este link já foi usado. Se você já fez o cadastro, entre na área do aluno.',
  expirado: 'Este link expirou ou não é válido. Peça um novo link à Gabriela.',
  invalido: 'Este link expirou ou não é válido. Peça um novo link à Gabriela.',
}

export interface DadosParaPreencher {
  nome: string
  /** Só dígitos, com DDI 55. */
  whatsapp: string
  email: string | null
  tema: string
  encontros: number
  expira_em: string
}

export type RespostaDeValidar =
  | { estado: 'valido'; dados: DadosParaPreencher }
  | { estado: Exclude<EstadoDoConvite, 'valido'>; mensagem: string }

export interface DependenciasValidar {
  /** Variável PUBLIC_SITE_URL. */
  publicSiteUrl: string | undefined
  /** Variável IP_HASH_SALT (segredo). Sem ela a função recusa (nunca guarda nem compara IP puro). */
  ipHashSalt: string | undefined
  repositorio: RepositorioValidacao
  limitador: LimitadorDeTentativas
  agora?: () => Date
}

class ErroHttp extends Error {
  status: number
  headers: Record<string, string>
  constructor(status: number, mensagem: string, headers: Record<string, string> = {}) {
    super(mensagem)
    this.name = 'ErroHttp'
    this.status = status
    this.headers = headers
  }
}

/** Hash que nunca é igual a um hash real: serve para a comparação "à toa" quando o token não existe. */
const HASH_NULO = '0'.repeat(64)

/** Decide o estado de um convite encontrado. */
export function estadoDoConvite(convite: ConviteParaValidar, agora: Date): EstadoDoConvite {
  if (convite.status === 'usado') return 'usado'
  if (convite.status === 'cancelado') return 'invalido'
  const expira = Date.parse(convite.expira_em)
  if (Number.isNaN(expira) || expira <= agora.getTime()) return 'expirado'
  return 'valido'
}

function paraResposta(convite: ConviteParaValidar, agora: Date): RespostaDeValidar {
  const estado = estadoDoConvite(convite, agora)
  if (estado !== 'valido') return { estado, mensagem: MENSAGENS[estado] }
  return {
    estado: 'valido',
    dados: {
      nome: convite.lead.nome,
      whatsapp: convite.lead.whatsapp,
      email: convite.lead.email,
      tema: tituloDoTemaDoConvite(convite.tema_slug, convite.tema_outro),
      encontros: convite.encontros_total,
      expira_em: convite.expira_em,
    },
  }
}

async function lerToken(req: Request): Promise<unknown> {
  const tipo = req.headers.get('Content-Type') ?? ''
  if (!tipo.toLowerCase().includes('application/json')) {
    throw new ErroHttp(415, 'Formato de pedido não aceito.')
  }
  const bruto = await lerCorpoLimitado(req, TAMANHO_MAXIMO_DO_CORPO)
  if (bruto === null) {
    throw new ErroHttp(413, 'Pedido grande demais.')
  }
  let corpo: unknown
  try {
    corpo = JSON.parse(bruto)
  } catch {
    throw new ErroHttp(400, 'Pedido inválido.')
  }
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
    throw new ErroHttp(400, 'Pedido inválido.')
  }
  return (corpo as Record<string, unknown>).token
}

/** Trata uma requisição à função `convite-validar`. Nunca lança. */
export async function tratarConviteValidar(
  req: Request,
  deps: DependenciasValidar,
): Promise<Response> {
  const cors = cabecalhosCors(req, deps.publicSiteUrl)
  try {
    if (req.method === 'OPTIONS') return responderOpcoes(req, deps.publicSiteUrl)
    if (req.method !== 'POST') return respostaJson({ erro: 'Método não permitido.' }, 405, cors)

    // Navegador de outro site: recusa. (Chamadas sem Origin, de servidor, seguem e são limitadas por IP.)
    const origem = req.headers.get('Origin')
    if (origem !== null && !('Access-Control-Allow-Origin' in cors)) {
      return respostaJson({ erro: 'Origem não permitida.' }, 403, cors)
    }
    if (!origemDoSite(deps.publicSiteUrl) || !deps.ipHashSalt) {
      throw new ErroHttp(500, 'Configuração do servidor incompleta.')
    }

    const token = await lerToken(req)
    const agora = (deps.agora ?? (() => new Date()))()
    const chave = await hashDoIp(ipDaRequisicao(req) || 'sem-ip', deps.ipHashSalt)

    // Limite ANTES de consultar: quem já errou demais não recebe nem a resposta de um token certo.
    const recentes = await deps.limitador.contar(chave, agora.getTime() - JANELA_DO_LIMITE_MS)
    if (recentes >= LIMITE_DE_TENTATIVAS_INVALIDAS) {
      throw new ErroHttp(
        429,
        'Muitas tentativas com links inválidos. Aguarde um pouco e tente de novo.',
        { 'Retry-After': '3600' },
      )
    }

    let convite: ConviteParaValidar | null = null
    let hashCalculado = HASH_NULO
    if (formatoDeTokenValido(token)) {
      hashCalculado = await hashDoToken(token)
      convite = await deps.repositorio.buscarPorHash(hashCalculado)
    }
    // Comparação em tempo constante do hash guardado com o calculado (também quando não achou nada,
    // para o tempo não separar "existe" de "não existe").
    const confere = iguaisEmTempoConstante(convite?.token_hash ?? HASH_NULO, hashCalculado)
    if (!convite || !confere || hashCalculado === HASH_NULO) {
      await deps.limitador.registrar(chave, agora.getTime())
      const invalido: RespostaDeValidar = { estado: 'invalido', mensagem: MENSAGENS.invalido }
      return respostaJson(invalido, 200, cors)
    }
    return respostaJson(paraResposta(convite, agora), 200, cors)
  } catch (e) {
    if (e instanceof ErroHttp) return respostaJson({ erro: e.message }, e.status, { ...cors, ...e.headers })
    // Sem detalhes: o erro pode conter dados de pessoas ou do banco (e nunca o token).
    console.error('convite-validar: erro inesperado', e instanceof Error ? e.name : '')
    return respostaJson(
      { erro: 'Não foi possível conferir o link agora. Tente novamente em instantes.' },
      500,
      cors,
    )
  }
}
