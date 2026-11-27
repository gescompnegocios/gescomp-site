/** Leitor do WhatsApp dedicado usado nos botões do Ensina. Sem fallback para o escritório. */
import { montarLinkWhatsApp, normalizarWhatsApp } from '../../lib/whatsapp.ts'

/** Chave da consulta; quem altera as configurações a invalida para os botões se atualizarem. */
export const CHAVE_DO_WHATSAPP_PUBLICO = ['contato', 'whatsapp'] as const

/** Só publica o número dedicado quando `config_publica()` confirma whatsapp_mentorias_ok. */
export function lerWhatsAppPublico(bruto: unknown): string | null {
  if (!bruto || typeof bruto !== 'object') return null
  const config = bruto as { whatsapp_mentorias_ok?: unknown; whatsapp?: unknown }
  if (config.whatsapp_mentorias_ok !== true || typeof config.whatsapp !== 'string') return null
  return normalizarWhatsApp(config.whatsapp)
}

/** Texto usado no botão de dúvidas no fim do funil; é distinto da mensagem de contratação. */
export function mensagemDeDuvidas(codigo: string): string {
  return `Olá, Gabriela! Respondi ao formulário do Ensina e tenho dúvidas sobre a mentoria. Meu código é ${codigo}.`
}

/** Link `wa.me` com o texto pronto; null se ainda não há número (o botão fica escondido). */
export function linkDoWhatsAppDasMentorias(numero: string | null, texto?: string): string | null {
  return numero ? montarLinkWhatsApp(numero, texto) : null
}

/** Preserva a mensagem do funil e usa o número dedicado atual. */
export function linkDeContratacaoDasMentorias(
  numero: string | null,
  linkSalvo: string | null,
): string | null {
  if (!numero || !linkSalvo) return null
  try {
    const url = new URL(linkSalvo)
    const mensagem = url.searchParams.get('text')
    return url.origin === 'https://wa.me' && mensagem
      ? linkDoWhatsAppDasMentorias(numero, mensagem)
      : null
  } catch {
    return null
  }
}
