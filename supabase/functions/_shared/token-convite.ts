/**
 * Token do link de cadastro (convite). Módulo puro, sem `Deno.*` nem `npm:`.
 *
 * Regras (02-arquitetura/seguranca.md):
 *  - 32 bytes aleatórios do gerador criptográfico, em base64url sem preenchimento (43 caracteres);
 *  - o banco guarda SÓ o hash SHA-256 (hex minúsculo, 64 caracteres) do texto do token;
 *  - quem recebe um token o confere pelo hash, com comparação em tempo constante.
 * O token em si só existe na resposta de `convite-gerar` (e no e-mail E4 agendado): nunca em log.
 */

export const BYTES_DO_TOKEN = 32
/** 32 bytes em base64url, sem `=`. */
export const TAMANHO_DO_TOKEN = 43
const REGEX_TOKEN = /^[A-Za-z0-9_-]{43}$/
const REGEX_HASH = /^[0-9a-f]{64}$/

/** Bytes para base64url (RFC 4648, sem preenchimento). `btoa` existe no Deno e no Node. */
export function paraBase64Url(bytes: Uint8Array): string {
  let binario = ''
  for (const byte of bytes) binario += String.fromCharCode(byte)
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Gera um token novo. O sorteio é injetável só para os testes; o padrão é o gerador criptográfico. */
export function gerarToken(
  sortear: (destino: Uint8Array<ArrayBuffer>) => Uint8Array = (destino) => crypto.getRandomValues(destino),
): string {
  const bytes = sortear(new Uint8Array(BYTES_DO_TOKEN))
  if (bytes.length !== BYTES_DO_TOKEN) throw new RangeError('Sorteio com tamanho inesperado.')
  return paraBase64Url(bytes)
}

/** O texto tem o formato de um token? (Não diz se existe: só evita consultar o banco com lixo.) */
export function formatoDeTokenValido(valor: unknown): valor is string {
  return typeof valor === 'string' && REGEX_TOKEN.test(valor)
}

export function formatoDeHashValido(valor: unknown): valor is string {
  return typeof valor === 'string' && REGEX_HASH.test(valor)
}

/** SHA-256 em hexadecimal minúsculo do texto do token (é o que vai para `convites.token_hash`). */
export async function hashDoToken(token: string): Promise<string> {
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return Array.from(new Uint8Array(resumo), (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Comparação sem atalho: percorre sempre o maior dos dois textos e acumula as diferenças, para o
 * tempo não revelar em que posição os textos divergem. Textos de tamanhos diferentes são diferentes.
 */
export function iguaisEmTempoConstante(a: string, b: string): boolean {
  const tamanho = Math.max(a.length, b.length)
  let diferenca = a.length ^ b.length
  for (let i = 0; i < tamanho; i++) {
    diferenca |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0)
  }
  return diferenca === 0
}
