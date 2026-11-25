/**
 * Utilidades de texto sem dependências (rodam no Deno e no Node).
 * Tudo o que vem de pessoas (nome, dificuldade, título do material) passa por aqui
 * antes de entrar em e-mail, assunto ou .ics.
 */

/** Escapa texto para dentro de HTML (conteúdo e atributos). */
export function escaparHtml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Remove caracteres de controle (inclui CR e LF) e espaços repetidos: para assuntos e nomes. */
export function limparLinha(valor: string): string {
  // eslint-disable-next-line no-control-regex
  return valor
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim()
}

/** Mantém quebras de linha, mas tira os demais caracteres de controle. */
export function limparBloco(valor: string, aparar = true): string {
  const limpo = valor
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029]/g, '')
    .replace(/\n{3,}/g, '\n\n')
  return aparar ? limpo.trim() : limpo
}

/** Corta o texto no limite (em caracteres) e marca o corte com reticências. */
export function limitar(valor: string, maximo: number): string {
  const letras = Array.from(valor)
  return letras.length <= maximo ? valor : letras.slice(0, maximo - 1).join('') + '…'
}

/** Só aceita endereço http(s). Devolve o endereço normalizado ou lança erro. */
export function urlSegura(valor: string): string {
  let url: URL
  try {
    url = new URL(valor)
  } catch {
    throw new TypeError('Endereço (URL) inválido.')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new TypeError('Endereço (URL) com protocolo não permitido.')
  }
  return url.toString()
}

const REGEX_EMAIL = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/

export function emailValido(valor: string): boolean {
  return valor.length <= 254 && REGEX_EMAIL.test(valor)
}

/** Primeiro nome para saudações ("Maria Souza" vira "Maria"). */
export function primeiroNome(nomeCompleto: string): string {
  return limparLinha(nomeCompleto).split(' ')[0] ?? ''
}

/** Troca qualquer ocorrência dos segredos informados por "***" (para mensagens de erro e logs). */
export function ocultarSegredos(
  texto: string,
  segredos: readonly (string | undefined | null)[],
): string {
  let resultado = texto
  for (const segredo of segredos) {
    if (segredo && segredo.length >= 4) resultado = resultado.split(segredo).join('***')
  }
  return resultado
}
