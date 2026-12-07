/**
 * Meta Pixel do app. Sem VITE_META_PIXEL_ID válido, ou sem o aceite da pessoa no banner de cookies
 * (opt-in, T-051), tudo é no-op e NENHUM script da Meta é carregado.
 * O Pixel só vive no app (D-004) e só registra páginas públicas (ver config/seo.ts).
 *
 * Como usar nas telas (todas as funções são seguras de chamar com o Pixel desligado):
 *   import { pixel } from '@/lib/pixel'
 *   pixel.lead()               // T-007: ao enviar o funil com sucesso
 *   pixel.contato()            // T-007: ao clicar no botão do WhatsApp
 * O PageView e o ViewContent da página da mentoria já são enviados por `RaizDoApp`.
 */
import { seoDaRota } from '../config/seo'
import { consentimentoDoNavegador } from './consentimento-cookies'
import { criarPixel } from './pixel-nucleo'
import { carregarScriptDaMeta, removerCookiesDaMeta, type FbqDaMeta } from './pixel-navegador'

declare global {
  interface Window {
    fbq?: FbqDaMeta
  }
}

export const pixel = criarPixel({
  id: import.meta.env.VITE_META_PIXEL_ID,
  carregar: () => carregarScriptDaMeta(window, document),
  consentido: () => consentimentoDoNavegador.escolha() === 'aceito',
  limparRastros: () => removerCookiesDaMeta(document, window.location.hostname),
  // Nenhum evento sai em rota privada (área do aluno, painel, token na URL), mesmo com o script carregado.
  rotaRastreada: () => seoDaRota(window.location.pathname).rastrear,
})

// Sem aceite (recusa, revogação ou nenhuma escolha ainda), apaga cookies da Meta que já existam
// no aparelho, inclusive os de antes do banner, e repete isso a cada mudança de escolha.
function sincronizar() {
  if (consentimentoDoNavegador.escolha() !== 'aceito') pixel.revogar()
}
sincronizar()
consentimentoDoNavegador.assinar(sincronizar)
