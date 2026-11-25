/**
 * Cancelamento de e-mail AGENDADO no Resend (POST /emails/{id}/cancel), usado quando um convite é
 * cancelado ou substituído e o lembrete E4 (com o link antigo) ainda não saiu.
 *
 * Módulo puro (sem `Deno.*`): `fetch` e a chave chegam por parâmetro. NUNCA lança; devolve resultado
 * tipado. A chave nunca aparece no erro devolvido. Nunca foi executado contra o Resend (T-034).
 */
import { ocultarSegredos } from './texto.ts'
import type { ConfigResend, FetchLike } from './resend.ts'

export const URL_BASE_RESEND = 'https://api.resend.com/emails'
const REGEX_ID_RESEND = /^[A-Za-z0-9_-]{1,100}$/

export type ResultadoCancelamento = { ok: true } | { ok: false; erro: string }

export async function cancelarEmailAgendado(
  deps: { fetch: FetchLike; config: ConfigResend; tempoLimiteMs?: number },
  resendId: string,
): Promise<ResultadoCancelamento> {
  const { apiKey } = deps.config
  if (!apiKey) return { ok: false, erro: 'Envio de e-mail não configurado (chave ausente).' }
  // O id vai no caminho da URL: só aceita o formato do Resend, para nada estranho entrar no endereço.
  if (!REGEX_ID_RESEND.test(resendId)) return { ok: false, erro: 'Identificador de envio inválido.' }
  const controle = new AbortController()
  const temporizador = setTimeout(() => controle.abort(), deps.tempoLimiteMs ?? 10_000)
  try {
    const resposta = await deps.fetch(`${URL_BASE_RESEND}/${resendId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: '{}',
      signal: controle.signal,
    })
    const corpo = await resposta.text()
    if (!resposta.ok) {
      return {
        ok: false,
        erro: ocultarSegredos(`Resend respondeu ${resposta.status}: ${corpo}`, [apiKey]).slice(
          0,
          300,
        ),
      }
    }
    return { ok: true }
  } catch (e) {
    const motivo = controle.signal.aborted
      ? 'tempo esgotado'
      : e instanceof Error
        ? e.message
        : 'erro desconhecido'
    return { ok: false, erro: ocultarSegredos(`Falha de rede: ${motivo}`, [apiKey]).slice(0, 300) }
  } finally {
    clearTimeout(temporizador)
  }
}
