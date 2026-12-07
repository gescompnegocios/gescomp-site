/**
 * Edge Function `titular-pedido` (sem `Deno.*`): recebe o pedido de direitos do titular (LGPD, art. 18) feito em
 * /privacidade/seus-direitos e o grava em `pedidos_titular` pela função `titular_pedido_criar`.
 * Função anônima (sem JWT). Mesma proteção do funil: CORS só do site, campo isca (honeypot), validação no
 * servidor, limite de 5 pedidos por hash de IP por hora (o IP puro nunca é guardado) e corpo pequeno.
 * Responde só `{ ok, protocolo }`: nunca confirma se a pessoa já é aluna ou interessada.
 */
import { lerCorpoLimitado } from '../_shared/corpo.ts'
import { cabecalhosCors, origemDoSite, respostaJson, responderOpcoes } from '../_shared/cors.ts'
import { CAMPO_ISCA, hashDoIp, ipDaRequisicao } from '../funil-enviar/manipulador.ts'
import { avisarNovoPedido, type DependenciasDoAviso } from './aviso.ts'

export const TIPOS_DE_PEDIDO = [
  'confirmacao_acesso',
  'correcao',
  'exclusao',
  'portabilidade',
  'compartilhamento',
  'revogacao_consentimento',
  'outro',
] as const
export type TipoDePedido = (typeof TIPOS_DE_PEDIDO)[number]

export const LIMITE_DE_PEDIDOS_POR_HORA = 5
export const JANELA_DO_LIMITE_MS = 60 * 60 * 1000
const LIMITE_DO_CORPO_EM_BYTES = 8 * 1024

export interface PedidoDoTitular {
  nome: string
  email: string
  tipo: TipoDePedido
  descricao: string | null
}

export interface PedidoGravado {
  protocolo: string
  novo: boolean
  /** Datas ISO devolvidas pelo banco. */
  criadoEm: string
  prazoEm: string
}

export interface DependenciasTitular {
  /** Variável PUBLIC_SITE_URL. */
  publicSiteUrl: string | undefined
  /** Variável IP_HASH_SALT (segredo). Sem ela a função recusa gravar. */
  ipHashSalt: string | undefined
  /** Limitador guardado no banco (`criarLimitadorNoBanco`). */
  limite: {
    contar(chave: string, desdeMs: number): Promise<number>
    registrar(chave: string): Promise<void>
  }
  /** Grava o pedido (RPC `titular_pedido_registrar`). `novo: false` = repetição das últimas 24 h (sem aviso). */
  criarPedido(pedido: PedidoDoTitular): Promise<PedidoGravado>
  /** Aviso à Gabriela (T-071). Sem isto, nenhum e-mail é enviado. */
  aviso?: DependenciasDoAviso
  agora?: () => Date
}

export type ResultadoDaValidacao =
  | { ok: true; pedido: PedidoDoTitular }
  | { ok: false; erros: Record<string, string> }

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function validarPedidoDoTitular(corpo: unknown): ResultadoDaValidacao {
  const c = corpo && typeof corpo === 'object' && !Array.isArray(corpo) ? (corpo as Record<string, unknown>) : {}
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  const nome = texto(c.nome)
  const email = texto(c.email).toLowerCase()
  const descricao = texto(c.descricao)
  const erros: Record<string, string> = {}
  if (nome.length < 2 || nome.length > 120) erros.nome = 'Informe seu nome completo.'
  if (email.length > 254 || !EMAIL.test(email)) erros.email = 'Informe um e-mail válido.'
  if (typeof c.tipo !== 'string' || !(TIPOS_DE_PEDIDO as readonly string[]).includes(c.tipo)) {
    erros.tipo = 'Escolha o que você quer pedir.'
  }
  if (descricao.length > 1000) erros.descricao = 'Use até 1.000 caracteres na descrição.'
  if (Object.keys(erros).length > 0) return { ok: false, erros }
  return {
    ok: true,
    pedido: { nome, email, tipo: c.tipo as TipoDePedido, descricao: descricao || null },
  }
}

export async function tratarTitularPedido(req: Request, deps: DependenciasTitular): Promise<Response> {
  const cors = cabecalhosCors(req, deps.publicSiteUrl)
  try {
    if (req.method === 'OPTIONS') return responderOpcoes(req, deps.publicSiteUrl)
    if (req.method !== 'POST') return respostaJson({ erro: 'Método não permitido.' }, 405, cors)
    const origem = req.headers.get('Origin')
    if (origem !== null && !('Access-Control-Allow-Origin' in cors)) {
      return respostaJson({ erro: 'Origem não permitida.' }, 403, cors)
    }
    if (!origemDoSite(deps.publicSiteUrl) || !deps.ipHashSalt) {
      return respostaJson({ erro: 'Serviço indisponível no momento.' }, 500, cors)
    }
    if (!(req.headers.get('Content-Type') ?? '').toLowerCase().includes('application/json')) {
      return respostaJson({ erro: 'Formato de pedido não aceito.' }, 415, cors)
    }
    const bruto = await lerCorpoLimitado(req, LIMITE_DO_CORPO_EM_BYTES)
    if (bruto === null) return respostaJson({ erro: 'Pedido grande demais.' }, 413, cors)
    let corpo: unknown
    try {
      corpo = JSON.parse(bruto)
    } catch {
      return respostaJson({ erro: 'Pedido inválido.' }, 400, cors)
    }

    // Campo isca preenchido: robô. Responde como se tivesse dado certo e não grava nada.
    const isca = corpo && typeof corpo === 'object' ? (corpo as Record<string, unknown>)[CAMPO_ISCA] : undefined
    if (typeof isca === 'string' && isca.trim() !== '') {
      return respostaJson({ ok: true, protocolo: '00000000' }, 200, cors)
    }

    const validacao = validarPedidoDoTitular(corpo)
    if (!validacao.ok) {
      const primeira = Object.values(validacao.erros)[0] ?? 'Confira os dados informados.'
      return respostaJson({ erro: primeira, campos: validacao.erros }, 400, cors)
    }

    // Limite por IP (hash com sal). Registra antes de gravar: pedidos que falham também contam.
    const agora = (deps.agora ?? (() => new Date()))().getTime()
    const chave = `titular:${await hashDoIp(ipDaRequisicao(req) || 'sem-ip', deps.ipHashSalt)}`
    if ((await deps.limite.contar(chave, agora - JANELA_DO_LIMITE_MS)) >= LIMITE_DE_PEDIDOS_POR_HORA) {
      return respostaJson(
        { erro: 'Recebemos muitos pedidos deste aparelho em pouco tempo. Aguarde um pouco e tente de novo.' },
        429,
        { ...cors, 'Retry-After': '3600' },
      )
    }
    await deps.limite.registrar(chave)

    const gravado = await deps.criarPedido(validacao.pedido)
    const { protocolo } = gravado
    // Só pedido novo avisa a Gabriela; o aviso nunca lança, então não muda a resposta ao titular.
    if (gravado.novo && deps.aviso) {
      await avisarNovoPedido(deps.aviso, {
        tipo: validacao.pedido.tipo,
        protocolo,
        criadoEm: gravado.criadoEm,
        prazoEm: gravado.prazoEm,
        site: origemDoSite(deps.publicSiteUrl) ?? '',
      })
    }
    return respostaJson({ ok: true, protocolo }, 200, cors)
  } catch (e) {
    // Sem detalhes: o erro pode conter dados da pessoa ou do banco.
    console.error('titular-pedido: erro inesperado', e instanceof Error ? e.name : '')
    return respostaJson(
      { erro: 'Não foi possível enviar seu pedido agora. Tente novamente em instantes.' },
      500,
      cors,
    )
  }
}
