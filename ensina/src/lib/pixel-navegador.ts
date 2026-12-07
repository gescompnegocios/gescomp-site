/**
 * Partes do Meta Pixel que tocam o navegador, com `window` e `document` recebidos por parâmetro
 * (testáveis no Node). A decisão de carregar ou não é do núcleo (`pixel-nucleo.ts`), que só chama
 * estas funções com consentimento.
 */
import type { Fbq } from './pixel-nucleo.ts'

export type FbqDaMeta = Fbq & {
  callMethod?: (...argumentos: unknown[]) => void
  queue: unknown[]
  push: unknown
  loaded: boolean
  version: string
  disablePushState?: boolean
}

type JanelaComFbq = { fbq?: FbqDaMeta }
type DocumentoMinimo = {
  head: { appendChild(no: unknown): unknown }
  createElement(tag: 'script'): { async: boolean; src: string }
}

export const URL_DO_SCRIPT_DA_META = 'https://connect.facebook.net/en_US/fbevents.js'

/** Mesmo procedimento do snippet oficial da Meta: cria a fila e injeta o fbevents.js. */
export function carregarScriptDaMeta(win: JanelaComFbq, doc: DocumentoMinimo): Fbq {
  const fbq = function (...argumentos: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...argumentos)
    else fbq.queue.push(argumentos)
  } as FbqDaMeta
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  // Sem isso a Meta registra PageView sozinha a cada mudança de rota do SPA, inclusive na área do aluno.
  fbq.disablePushState = true
  win.fbq = fbq
  const script = doc.createElement('script')
  script.async = true
  script.src = URL_DO_SCRIPT_DA_META
  doc.head.appendChild(script)
  return fbq
}

const COOKIES_DA_META = ['_fbp', '_fbc']

/** Domínios onde a Meta pode ter gravado: o próprio host e cada domínio-pai (`a.b.com.br`, `b.com.br`, `com.br`). */
function dominiosPossiveis(hostname: string): string[] {
  const partes = hostname.split('.')
  const saida: string[] = []
  for (let i = 0; i < partes.length - 1; i += 1) saida.push(`.${partes.slice(i).join('.')}`)
  return saida
}

/** Apaga `_fbp` e `_fbc` (host e domínios-pai). O navegador ignora os domínios que não valem. */
export function removerCookiesDaMeta(doc: { cookie: string }, hostname: string): void {
  const vencido = 'expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  for (const nome of COOKIES_DA_META) {
    doc.cookie = `${nome}=; ${vencido}`
    for (const dominio of dominiosPossiveis(hostname))
      doc.cookie = `${nome}=; ${vencido}; domain=${dominio}`
  }
}
