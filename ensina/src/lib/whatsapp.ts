/** Deixa só os dígitos e acrescenta o 55 (Brasil) quando o número vier sem o código do país. */
export function normalizarWhatsApp(numero: string): string | null {
  const digitos = numero.replace(/\D/g, '').replace(/^0+/, '')
  const completo = digitos.length === 10 || digitos.length === 11 ? `55${digitos}` : digitos
  return /^55\d{10,11}$/.test(completo) ? completo : null
}

/**
 * Monta o link wa.me com o texto codificado.
 * Devolve null se o número for inválido (a tela deve esconder o botão ou avisar).
 */
export function montarLinkWhatsApp(numero: string, texto?: string): string | null {
  const normalizado = normalizarWhatsApp(numero)
  if (!normalizado) return null
  const base = `https://wa.me/${normalizado}`
  return texto && texto.trim() ? `${base}?text=${encodeURIComponent(texto.trim())}` : base
}
