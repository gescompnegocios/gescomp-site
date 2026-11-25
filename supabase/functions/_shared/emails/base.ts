/** Tipos e conferências comuns aos modelos de e-mail. */
import type { AnexoEmail } from '../resend.ts'
import type { EmailRenderizado, Trecho } from './layout.ts'

export interface EmailComAnexos extends EmailRenderizado {
  anexos: AnexoEmail[]
}

/** Erro de programação ou de dados incompletos: faltou uma variável do modelo. */
export class ErroDeModelo extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ErroDeModelo'
  }
}

/** Garante que nenhuma variável obrigatória chegou vazia (evita "undefined" no e-mail). */
export function exigir(modelo: string, valores: Record<string, unknown>): void {
  const faltando = Object.entries(valores)
    .filter(([, v]) => v === undefined || v === null || (typeof v === 'string' && v.trim() === ''))
    .map(([nome]) => nome)
  if (faltando.length > 0) {
    throw new ErroDeModelo(`Modelo ${modelo}: faltam as variáveis ${faltando.join(', ')}.`)
  }
}

export function texto(valor: string | number): string {
  return String(valor)
}

export const negrito = (valor: string): Trecho => ({ negrito: valor })

/** Link cujo texto é o próprio endereço. */
export const linkUrl = (url: string): Trecho => ({ link: { texto: url, url } })

/** "1 encontro" / "3 encontros" (no pacote está "encontro(s)"). */
export function encontrosPorExtenso(total: number): string {
  return total === 1 ? '1 encontro' : `${total} encontros`
}
