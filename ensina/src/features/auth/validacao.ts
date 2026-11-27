/**
 * Validação dos formulários de acesso (zod), com mensagens em português.
 * É a validação do navegador; o Supabase valida de novo no servidor (e é ele quem vale).
 */
import { z } from '../../lib/zod.ts'

export const SENHA_MINIMA = 8
/** O Supabase usa bcrypt, que só considera os 72 primeiros bytes da senha. */
export const SENHA_MAXIMA_BYTES = 72

export const AJUDA_DA_SENHA = `Use pelo menos ${SENHA_MINIMA} caracteres.`

const REGEX_EMAIL = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/

/** Tamanho em bytes (UTF-8), que é o que o bcrypt conta. */
function bytes(valor: string): number {
  return new TextEncoder().encode(valor).length
}

/** E-mail sem espaços nas pontas e em minúsculas (o Auth do Supabase não diferencia). */
export function normalizarEmail(valor: string): string {
  return valor.trim().toLowerCase()
}

export const campoEmail = z
  .string()
  .refine((v) => v.trim().length > 0, { message: 'Informe seu e-mail.' })
  .refine((v) => v.trim() === '' || (v.trim().length <= 254 && REGEX_EMAIL.test(v.trim())), {
    message: 'Informe um e-mail válido. Ex.: nome@exemplo.com.',
  })

/** Regras da senha NOVA (cadastro, redefinição, troca). Não faz trim: espaços contam. */
export const campoNovaSenha = z
  .string()
  .refine((v) => v.length > 0, { message: 'Crie uma senha.' })
  .refine((v) => v.length === 0 || Array.from(v).length >= SENHA_MINIMA, {
    message: `A senha deve ter pelo menos ${SENHA_MINIMA} caracteres.`,
  })
  .refine((v) => bytes(v) <= SENHA_MAXIMA_BYTES, {
    message: `A senha pode ter no máximo ${SENHA_MAXIMA_BYTES} caracteres.`,
  })

const confirmacao = z.string().refine((v) => v.length > 0, { message: 'Repita a nova senha.' })

export const esquemaDeLogin = z.object({
  email: campoEmail,
  // No login só exigimos que haja senha: contas antigas ou provisórias podem ter regras diferentes.
  senha: z.string().refine((v) => v.length > 0, { message: 'Informe sua senha.' }),
})
export type FormularioDeLogin = z.infer<typeof esquemaDeLogin>

export const esquemaEsqueciSenha = z.object({ email: campoEmail })
export type FormularioEsqueciSenha = z.infer<typeof esquemaEsqueciSenha>

export const esquemaRedefinirSenha = z
  .object({ senha: campoNovaSenha, confirmacao })
  .refine((d) => d.confirmacao.length === 0 || d.senha === d.confirmacao, {
    path: ['confirmacao'],
    message: 'As senhas não são iguais.',
  })
export type FormularioRedefinirSenha = z.infer<typeof esquemaRedefinirSenha>

export const esquemaTrocarSenha = z
  .object({
    senhaAtual: z.string().refine((v) => v.length > 0, { message: 'Informe a senha atual.' }),
    senha: campoNovaSenha,
    confirmacao,
  })
  .refine((d) => d.confirmacao.length === 0 || d.senha === d.confirmacao, {
    path: ['confirmacao'],
    message: 'As senhas não são iguais.',
  })
  .refine((d) => d.senha.length === 0 || d.senha !== d.senhaAtual, {
    path: ['senha'],
    message: 'A nova senha precisa ser diferente da atual.',
  })
export type FormularioTrocarSenha = z.infer<typeof esquemaTrocarSenha>

/** Valida e devolve `{ campo: mensagem }` (vazio se estiver tudo certo). Útil nos testes. */
export function errosDe(esquema: z.ZodType, valores: unknown): Record<string, string> {
  const resultado = esquema.safeParse(valores)
  const erros: Record<string, string> = {}
  if (resultado.success) return erros
  for (const problema of resultado.error.issues) {
    const campo = String(problema.path[0] ?? '')
    if (campo && !erros[campo]) erros[campo] = problema.message
  }
  return erros
}
