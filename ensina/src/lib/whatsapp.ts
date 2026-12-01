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

/** Máscara de digitação: (79) 90000-0000 (ou (79) 0000-0000 com 10 dígitos). */
export function formatarWhatsApp(valor: string): string {
  let d = valor.replace(/\D/g, '')
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2)
  d = d.slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}
