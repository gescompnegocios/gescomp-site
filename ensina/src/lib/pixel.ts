/**
 * Meta Pixel do app. Sem VITE_META_PIXEL_ID válido, tudo é no-op e NENHUM script da Meta é carregado.
 * O Pixel só vive no app (D-004) e só registra páginas públicas (ver config/seo.ts).
 *
 * Como usar nas telas (todas as funções são seguras de chamar com o Pixel desligado):
 *   import { pixel } from '@/lib/pixel'
 *   pixel.lead()               // T-007: ao enviar o funil com sucesso
 *   pixel.contato()            // T-007: ao clicar no botão do WhatsApp
 *   pixel.cadastroConcluido()  // T-009: ao concluir o cadastro do aluno
 * O PageView e o ViewContent da página da mentoria já são enviados por `RastreadorDoPixel`.
 */
import { criarPixel, type Fbq } from './pixel-nucleo'

type FbqDaMeta = Fbq & {
  callMethod?: (...argumentos: unknown[]) => void
  queue: unknown[]
  push: unknown
  loaded: boolean
  version: string
}

declare global {
  interface Window {
    fbq?: FbqDaMeta
  }
}

/** Mesmo procedimento do snippet oficial da Meta: cria a fila e injeta o fbevents.js. */
function carregarScriptDaMeta(): Fbq {
  const fbq = function (...argumentos: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...argumentos)
    else fbq.queue.push(argumentos)
  } as FbqDaMeta
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  window.fbq = fbq
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://connect.facebook.net/en_US/fbevents.js'
  document.head.appendChild(script)
  return fbq
}

export const pixel = criarPixel({
  id: import.meta.env.VITE_META_PIXEL_ID,
  carregar: carregarScriptDaMeta,
})
