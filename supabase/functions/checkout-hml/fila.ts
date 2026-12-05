import { montarPayloadResend, enviarEmail, type ConfigResend, type DependenciasResend } from '../_shared/resend.ts'
import { renderizarEmail } from '../_shared/emails/layout.ts'
import { hashDoToken, paraBase64Url } from '../_shared/token-convite.ts'

export const DESTINO_RESEND_HML = 'delivered@resend.dev'
export const PROJETO_HML = 'qoyvypeyqspdlkfermmd'
export const ASSUNTO = 'Pagamento confirmado | GESCOMP Ensina'
const encoder = new TextEncoder()

export async function derivarConvite(pedido: string, segredo: string) {
  const chave = await crypto.subtle.importKey('raw', encoder.encode(segredo), { name:'HMAC', hash:'SHA-256' }, false, ['sign'])
  const bytes = await crypto.subtle.sign('HMAC', chave, encoder.encode('checkout-hml/convite/v1/' + pedido))
  return paraBase64Url(new Uint8Array(bytes))
}

export function origemPrivada(supabase: string | undefined, site: string | undefined, habilitado: string | undefined) {
  if (habilitado !== 'true' || supabase !== 'https://' + PROJETO_HML + '.supabase.co') return null
  try {
    const url = new URL(site ?? '')
    return url.protocol === 'https:' && /^[a-z0-9-]+(?:\.[a-z0-9-]+)?\.pages\.dev$/.test(url.hostname) &&
      url.origin === site ? url.origin : null
  } catch {
    return null
  }
}

type EstadoFila = 'fila' | 'aceito' | 'falha' | 'revisao'
export type ItemFila = {
  pedido: string
  chave: string
  canal: 'convite' | 'login'
  formato: string
  centavos: number
  lease: string
  token_hash: string | null
}

type Fila = {
  reservar(): Promise<ItemFila | null>
  fixar(item: ItemFila, hash: string): Promise<boolean>
  finalizar(item: ItemFila, estado: EstadoFila, provedor?: string): Promise<boolean>
}

export async function drenarFila(fila: Fila, config: ConfigResend, fetch: DependenciasResend['fetch'], site: string, segredo: string) {
  if (!config.apiKey?.trim() || !config.from?.trim()) return 'indisponivel'
  const item = await fila.reservar()
  if (!item) return 'vazia'

  const login = new URL('/entrar', site).href
  let destino = login
  let rotulo = 'Entrar na plataforma'
  if (item.canal === 'convite') {
    const token = await derivarConvite(item.pedido,segredo)
    if (await hashDoToken(token) !== item.token_hash) {
      return await fila.finalizar(item,'revisao') ? 'revisao' : 'lease_perdido'
    }
    destino = new URL('/cadastro/' + token, site).href
    rotulo = 'Criar minha conta'
  }
  const total = new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL' }).format(item.centavos / 100)
  const referencia = item.pedido.slice(0,8)
  const email = renderizarEmail({
    assunto: ASSUNTO,
    preheader: 'Seu pedido de teste foi confirmado. Nenhuma cobrança foi feita.',
    linkWhatsapp: '',
    blocos: [
      { tipo: 'titulo', texto: 'Compra de teste confirmada' },
      { tipo: 'paragrafo', trechos: ['Este pedido é de homologação. Nenhuma cobrança foi feita.'] },
      { tipo: 'lista', itens: [[{ negrito: 'Formato: ' }, item.formato], [{ negrito: 'Valor simulado: ' }, total], [{ negrito: 'Referência: ' }, referencia]] },
      { tipo: 'botoes', botoes: [{ rotulo, url: destino }, ...(destino === login ? [] : [{ rotulo: 'Entrar na plataforma', url: login, principal: false }])] },
      { tipo: 'paragrafo', trechos: ['Depois de criar sua conta ou entrar, acesse a Área do Aluno para ver os próximos passos.'] },
    ],
  })
  const entrada = {
    tipo: 'pagamento_confirmado_hml',
    para: DESTINO_RESEND_HML,
    ...email,
    chaveIdempotencia: item.chave,
  }
  const remetente = { from:config.from.trim(), replyTo:config.replyTo?.trim() || undefined }
  const payload = montarPayloadResend(entrada, remetente)
  const fingerprint = await hashDoToken(JSON.stringify(payload))
  if (!await fila.fixar(item,fingerprint)) {
    return await fila.finalizar(item,'revisao') ? 'revisao' : 'lease_perdido'
  }

  const resultado = await enviarEmail({ config:{ ...config, ...remetente }, fetch, registrarLog:async () => {} }, entrada)
  const estado: EstadoFila = resultado.ok ? 'aceito'
    : resultado.codigo === 'rede' || resultado.statusHttp === 408 || resultado.statusHttp === 429 ||
        (resultado.statusHttp ?? 0) >= 500 || (resultado.statusHttp ?? 0) >= 200 && (resultado.statusHttp ?? 0) < 300
      ? 'fila'
      : resultado.statusHttp === 409 || resultado.codigo === 'configuracao'
        ? 'revisao'
        : 'falha'
  const aceito = await fila.finalizar(item,estado,resultado.ok ? resultado.resendId : undefined)
  return aceito ? estado : 'lease_perdido'
}
