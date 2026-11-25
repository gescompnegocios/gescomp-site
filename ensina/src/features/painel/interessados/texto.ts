/** Funções de texto do painel: busca sem acento, código `GE-XXXX` e formatação do WhatsApp. */

/** Minúsculas, sem acento e com espaços simples. */
export function normalizarTexto(valor: string): string {
  return valor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

export function soDigitos(valor: string): string {
  return valor.replace(/\D/g, '')
}

/** Letras e números do código (sem I, L, O, 0 e 1), o mesmo alfabeto de `gerar_codigo_lead()`. */
const PADRAO_DO_CODIGO = /^(?:GE)?([A-HJKMNP-Z2-9]{4})$/

/**
 * Se o texto for um código completo, devolve-o no formato `GE-XXXX`.
 * Aceita minúsculas, espaços, hífen (inclusive traço longo) e o "GE" opcional:
 * "ge 4f7k", " GE-4F7K " e "4f7k" viram "GE-4F7K". Qualquer outra coisa devolve null.
 */
export function normalizarCodigo(busca: string): string | null {
  const limpo = busca
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
  const achado = PADRAO_DO_CODIGO.exec(limpo)
  return achado ? `GE-${achado[1]}` : null
}

/** "5579900000012" vira "(79) 90000-0012". Número fora do padrão volta como veio. */
export function formatarTelefone(whatsapp: string): string {
  const digitos = soDigitos(whatsapp)
  const local = digitos.startsWith('55') && digitos.length >= 12 ? digitos.slice(2) : digitos
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`
  return whatsapp
}
