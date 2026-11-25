/**
 * WhatsApp das mentorias para os botões do app (T-014): o número que a Gabriela configurou ou, se ela
 * deixou vazio, o do escritório. É o mesmo cálculo de `public.config_publica()` no SQL e dos e-mails
 * (as funções do Supabase usam `whatsapp_mentorias` e, na falta, `whatsapp_escritorio`).
 * Puro: sem React e sem rede, para rodar nos testes do Node.
 */
import { montarLinkWhatsApp, normalizarWhatsApp } from '../../lib/whatsapp.ts'

/** Chave da consulta; quem altera as configurações a invalida para os botões se atualizarem. */
export const CHAVE_DO_WHATSAPP_PUBLICO = ['contato', 'whatsapp'] as const

/** Lê a resposta de `config_publica()` (`{ "whatsapp": "5579..." }`); null se vier outra coisa. */
export function lerWhatsAppPublico(bruto: unknown): string | null {
  if (!bruto || typeof bruto !== 'object') return null
  const numero = (bruto as { whatsapp?: unknown }).whatsapp
  return typeof numero === 'string' ? normalizarWhatsApp(numero) : null
}

/** Link `wa.me` com o texto pronto; null se ainda não há número (o botão fica escondido). */
export function linkDoWhatsAppDasMentorias(numero: string | null, texto?: string): string | null {
  return numero ? montarLinkWhatsApp(numero, texto) : null
}
