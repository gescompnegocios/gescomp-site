/**
 * Links vindos de dados editáveis (admin, Edge Function) só entram em `href` depois destes filtros.
 * `<input type="url">` aceita `javascript:` e `data:`; o `href` do React não os bloqueia.
 */

/** Devolve o endereço normalizado se for `https://` sem usuário e senha; senão, null. */
export function linkHttpsSeguro(valor: unknown): string | null {
  if (typeof valor !== 'string' || valor.length > 2048) return null
  try {
    const url = new URL(valor.trim())
    if (url.protocol !== 'https:' || url.username || url.password) return null
    return url.href
  } catch {
    return null
  }
}

/** Aceita só link `https://wa.me/...` (o único destino que o painel gera para WhatsApp). */
export function linkWaMeSeguro(valor: unknown): string | null {
  const seguro = linkHttpsSeguro(valor)
  return seguro && new URL(seguro).origin === 'https://wa.me' ? seguro : null
}
