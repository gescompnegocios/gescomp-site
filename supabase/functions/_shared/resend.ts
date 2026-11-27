/**
 * Envio de e-mail pela API REST do Resend (https://api.resend.com/emails) e registro em `emails_log`.
 *
 * Módulo puro (sem `Deno.*`, sem `npm:`): tudo o que é do ambiente chega por parâmetro
 * (`fetch`, chave, remetente, gravação do log). Assim roda igual no Deno e nos testes do Node.
 *
 * Regras:
 *  - A chave do Resend vem de variável de ambiente injetada pela casca da função; nunca é gravada
 *    nem aparece em mensagens de erro (é trocada por "***").
 *  - `enviarEmail` NUNCA lança: devolve um resultado tipado. A falha fica em `emails_log` com o erro,
 *    e quem chamou decide o que fazer, sem desfazer a ação principal (agendar, cadastrar etc.).
 *  - Se nem o log puder ser gravado, o resultado diz `logRegistrado: false`.
 */
import { emailValido, limparLinha, ocultarSegredos } from './texto.ts'

export const URL_API_RESEND = 'https://api.resend.com/emails'

export interface AnexoEmail {
  /** Nome do arquivo, ex.: encontro.ics */
  nome: string
  /** Conteúdo em texto (UTF-8). O módulo converte para base64. */
  conteudo: string
}

export interface EntradaEmail {
  /** Tipo gravado em `emails_log.tipo` (ex.: encontro_confirmado). */
  tipo: string
  para: string
  assunto: string
  html: string
  texto: string
  anexos?: AnexoEmail[]
  /** Instante ISO 8601 para envio agendado (E4). */
  agendarPara?: string
  refTabela?: string
  chaveIdempotencia?: string
  refId?: string
}

export interface ConfigResend {
  apiKey: string | undefined
  /** Ex.: "GESCOMP Ensina <ensina@gescompnegocios.com.br>" */
  from: string | undefined
  replyTo?: string | undefined
}

export interface LinhaLog {
  tipo: string
  para: string
  assunto: string | null
  resend_id: string | null
  status: 'enviado' | 'agendado' | 'falhou' | 'cancelado'
  erro: string | null
  ref_tabela: string | null
  ref_id: string | null
}

/** Parte de `fetch` de que o módulo precisa; o `fetch` real do Deno/Node atende. */
export type FetchLike = (
  url: string,
  init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>

export interface DependenciasResend {
  fetch: FetchLike
  config: ConfigResend
  /** Grava uma linha em `emails_log` (com a service_role, na casca da função). */
  registrarLog: (linha: LinhaLog) => Promise<void>
  /** Tempo máximo da chamada ao Resend. Padrão: 10 s. */
  tempoLimiteMs?: number
}

export type CodigoErroEnvio = 'configuracao' | 'dados_invalidos' | 'rede' | 'resend'

export type ResultadoEnvio =
  | { ok: true; resendId: string; agendado: boolean; logRegistrado: boolean }
  | {
      ok: false
      codigo: CodigoErroEnvio
      erro: string
      statusHttp?: number
      logRegistrado: boolean
    }

export interface PayloadResend {
  from: string
  to: string[]
  subject: string
  html: string
  text: string
  reply_to?: string
  attachments?: { filename: string; content: string }[]
  scheduled_at?: string
}

/** UTF-8 para base64 (o `btoa` sozinho quebra com acentos). */
export function paraBase64(texto: string): string {
  const bytes = new TextEncoder().encode(texto)
  let binario = ''
  for (const byte of bytes) binario += String.fromCharCode(byte)
  return btoa(binario)
}

/** Monta o corpo JSON da API REST do Resend (campos em snake_case). Não faz rede. */
export function montarPayloadResend(
  entrada: EntradaEmail,
  config: { from: string; replyTo?: string },
): PayloadResend {
  const payload: PayloadResend = {
    from: config.from,
    to: [entrada.para],
    subject: limparLinha(entrada.assunto),
    html: entrada.html,
    text: entrada.texto,
  }
  if (config.replyTo) payload.reply_to = config.replyTo
  if (entrada.anexos && entrada.anexos.length > 0) {
    payload.attachments = entrada.anexos.map((a) => ({
      filename: a.nome,
      content: paraBase64(a.conteudo),
    }))
  }
  if (entrada.agendarPara) payload.scheduled_at = entrada.agendarPara
  return payload
}

function validarEntrada(entrada: EntradaEmail): string | null {
  if (!emailValido(entrada.para)) return 'Endereço de e-mail do destinatário inválido.'
  if (!limparLinha(entrada.assunto)) return 'Assunto vazio.'
  if (!entrada.html.trim() || !entrada.texto.trim())
    return 'O e-mail precisa ter a versão em HTML e a versão em texto.'
  if (entrada.agendarPara && Number.isNaN(new Date(entrada.agendarPara).getTime())) {
    return 'Data de envio agendado inválida.'
  }
  return null
}

function extrairMensagem(corpo: string): string {
  try {
    const json: unknown = JSON.parse(corpo)
    if (json && typeof json === 'object' && 'message' in json && typeof json.message === 'string') {
      return json.message
    }
  } catch {
    // corpo que não é JSON: usa o texto cru, cortado
  }
  return corpo
}

/**
 * Envia o e-mail e registra em `emails_log`. Nunca lança.
 * Quem chama deve tratar `ok: false` sem desfazer a ação principal.
 */
export async function enviarEmail(
  deps: DependenciasResend,
  entrada: EntradaEmail,
): Promise<ResultadoEnvio> {
  const { apiKey, from, replyTo } = deps.config
  const segredos = [apiKey]

  async function registrar(
    status: LinhaLog['status'],
    resendId: string | null,
    erro: string | null,
  ): Promise<boolean> {
    try {
      await deps.registrarLog({
        tipo: entrada.tipo,
        para: entrada.para,
        assunto: limparLinha(entrada.assunto).slice(0, 300) || null,
        resend_id: resendId,
        status,
        erro: erro === null ? null : ocultarSegredos(erro, segredos).slice(0, 500),
        ref_tabela: entrada.refTabela ?? null,
        ref_id: entrada.refId ?? null,
      })
      return true
    } catch (e) {
      // Não vaza o motivo detalhado (pode ter dados do banco); registra só o tipo do problema.
      console.error(
        'emails_log: não foi possível gravar o registro do e-mail',
        e instanceof Error ? e.name : '',
      )
      return false
    }
  }

  async function falhar(
    codigo: CodigoErroEnvio,
    erro: string,
    statusHttp?: number,
  ): Promise<ResultadoEnvio> {
    const limpo = ocultarSegredos(erro, segredos).slice(0, 500)
    const logRegistrado = await registrar('falhou', null, limpo)
    return statusHttp === undefined
      ? { ok: false, codigo, erro: limpo, logRegistrado }
      : { ok: false, codigo, erro: limpo, statusHttp, logRegistrado }
  }

  try {
    if (!apiKey || !from) {
      return await falhar(
        'configuracao',
        'Envio de e-mail não configurado (chave ou remetente ausentes).',
      )
    }
    const problema = validarEntrada(entrada)
    if (problema) return await falhar('dados_invalidos', problema)

    const payload = montarPayloadResend(entrada, replyTo ? { from, replyTo } : { from })
    const controle = new AbortController()
    const temporizador = setTimeout(() => controle.abort(), deps.tempoLimiteMs ?? 10_000)
    let resposta: { ok: boolean; status: number; text(): Promise<string> }
    let corpo: string
    try {
      resposta = await deps.fetch(URL_API_RESEND, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', ...(entrada.chaveIdempotencia ? { 'Idempotency-Key': entrada.chaveIdempotencia } : {}) },
        body: JSON.stringify(payload),
        signal: controle.signal,
      })
      corpo = await resposta.text()
    } catch (e) {
      const motivo = controle.signal.aborted
        ? 'tempo esgotado'
        : e instanceof Error
          ? e.message
          : 'erro desconhecido'
      return await falhar('rede', `Não foi possível falar com o Resend: ${motivo}`)
    } finally {
      clearTimeout(temporizador)
    }

    if (!resposta.ok) {
      const detalhe = extrairMensagem(corpo).slice(0, 300)
      return await falhar(
        'resend',
        `Resend respondeu ${resposta.status}: ${detalhe}`,
        resposta.status,
      )
    }

    let resendId = ''
    try {
      const json: unknown = JSON.parse(corpo)
      if (json && typeof json === 'object' && 'id' in json && typeof json.id === 'string')
        resendId = json.id
    } catch {
      // resposta sem JSON válido: tratada abaixo
    }
    if (!resendId)
      return await falhar(
        'resend',
        'Resposta do Resend sem identificador do envio.',
        resposta.status,
      )

    const agendado = Boolean(entrada.agendarPara)
    const logRegistrado = await registrar(agendado ? 'agendado' : 'enviado', resendId, null)
    return { ok: true, resendId, agendado, logRegistrado }
  } catch (e) {
    // Rede de proteção: nada daqui pode derrubar a ação principal.
    const motivo = e instanceof Error ? e.message : 'erro desconhecido'
    const logRegistrado = await registrar('falhou', null, `Erro inesperado ao enviar: ${motivo}`)
    return { ok: false, codigo: 'rede', erro: 'Erro inesperado ao enviar o e-mail.', logRegistrado }
  }
}
