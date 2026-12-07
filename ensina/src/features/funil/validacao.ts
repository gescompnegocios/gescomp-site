/**
 * Validação do formulário do funil (zod), com mensagens em português.
 * É a validação do NAVEGADOR (conforto de quem digita). O servidor valida tudo de novo em
 * `supabase/functions/funil-enviar/validacao.ts` e é quem vale.
 */
import { z } from '../../lib/zod.ts'
import { MSG_DECLARACAO_OBRIGATORIA } from '../../lib/maioridade.ts'
import { MENSAGEM_CIDADE_UF, municipioOficial } from '../../lib/municipios.ts'
import {
  CRC_SITUACOES,
  DIFICULDADE_MAXIMA,
  INVESTIMENTO,
  PERFIS,
  QUANDO,
  TEMAS,
  TEMA_OUTRO,
  TEMA_OUTRO_MAXIMO,
  UFS,
} from '../../config/funil.ts'

const MSG_ESCOLHA = 'Escolha uma das opções para continuar.'

const ehUma = (ids: readonly string[]) => (v: string) => ids.includes(v)
const ehUfValida = ehUma(UFS)

/** Letras (com acento), espaço, apóstrofo, ponto e hífen. Barra `<`, `>`, números e símbolos. */
const REGEX_NOME = /^[\p{L}\p{M}][\p{L}\p{M}' .\u2019-]*$/u
const REGEX_EMAIL = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/

const limpo = (v: string) => v.replace(/\s+/g, ' ').trim()

/** Só os dígitos, sem o 55 do país. Devolve '' se não for um telefone brasileiro plausível. */
export function digitosDoWhatsApp(valor: string): string {
  let digitos = valor.replace(/\D/g, '')
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) {
    digitos = digitos.slice(2)
  }
  if (digitos.length !== 10 && digitos.length !== 11) return ''
  if (!/^[1-9][1-9]/.test(digitos)) return ''
  if (digitos.length === 11 && digitos[2] !== '9') return ''
  return digitos
}

export { formatarWhatsApp } from '../../lib/whatsapp.ts'

const escolha = (ids: readonly string[]) => z.string().refine(ehUma(ids), MSG_ESCOLHA)

export const esquemaDoFunil = z
  .object({
    perfil: escolha(PERFIS.map((o) => o.id)),
    crc_situacao: escolha(CRC_SITUACOES.map((o) => o.id)),
    tema_id: escolha([...TEMAS.map((t) => t.id), TEMA_OUTRO]),
    tema_outro: z.string().refine((v) => Array.from(v.trim()).length <= TEMA_OUTRO_MAXIMO, {
      message: `Use no máximo ${TEMA_OUTRO_MAXIMO} caracteres.`,
    }),
    dificuldade: z
      .string()
      .refine((v) => v.trim().length > 0, {
        message: 'Conte em poucas palavras a sua dificuldade.',
      })
      .refine((v) => Array.from(v.trim()).length <= DIFICULDADE_MAXIMA, {
        message: `Use no máximo ${DIFICULDADE_MAXIMA} caracteres.`,
      }),
    quando: escolha(QUANDO.map((o) => o.id)),
    investimento: escolha(INVESTIMENTO.map((o) => o.id)),
    nome: z
      .string()
      .refine((v) => limpo(v).length > 0, { message: 'Informe seu nome completo.' })
      .refine((v) => Array.from(limpo(v)).length <= 120, {
        message: 'O nome deve ter no máximo 120 caracteres.',
      })
      .refine((v) => limpo(v) === '' || REGEX_NOME.test(limpo(v)), {
        message: 'Use apenas letras no nome.',
      })
      .refine(
        (v) =>
          limpo(v) === '' ||
          limpo(v)
            .split(' ')
            .filter((p) => Array.from(p).length >= 2).length >= 2,
        { message: 'Informe nome e sobrenome.' },
      ),
    whatsapp: z.string().refine((v) => digitosDoWhatsApp(v) !== '', {
      message: 'Informe um WhatsApp válido, com DDD. Ex.: (79) 90000-0000.',
    }),
    email: z
      .string()
      .refine((v) => v.trim().length > 0, { message: 'Informe seu e-mail.' })
      .refine((v) => v.trim() === '' || (v.trim().length <= 254 && REGEX_EMAIL.test(v.trim())), {
        message: 'Informe um e-mail válido. Ex.: nome@exemplo.com.',
      }),
    cidade: z
      .string()
      .refine((v) => limpo(v).length > 0, { message: 'Informe sua cidade.' })
      .refine(
        (v) =>
          limpo(v) === '' ||
          (Array.from(limpo(v)).length >= 2 && Array.from(limpo(v)).length <= 80),
        { message: 'A cidade deve ter de 2 a 80 caracteres.' },
      )
      .refine((v) => limpo(v) === '' || REGEX_NOME.test(limpo(v)), {
        message: 'Use apenas letras no nome da cidade.',
      }),
    uf: z.string().refine((v) => ehUfValida(v), {
      message: 'Escolha o seu estado (UF).',
    }),
    aceite_privacidade: z.boolean().refine((v) => v === true, {
      message: 'Para enviar, é preciso aceitar a política de privacidade.',
    }),
    declaracao_maioridade: z.boolean().refine((v) => v === true, {
      message: MSG_DECLARACAO_OBRIGATORIA,
    }),
    /** Campo isca (honeypot): fica escondido; pessoas não o preenchem. */
    site_empresa: z.string(),
  })
  .refine(
    ({ uf, cidade }) => !ehUfValida(uf) || !limpo(cidade) || municipioOficial(uf, cidade) !== null,
    { path: ['cidade'], message: MENSAGEM_CIDADE_UF },
  )

export type FormularioDoFunil = z.infer<typeof esquemaDoFunil>

export const VALORES_INICIAIS: FormularioDoFunil = {
  perfil: '',
  crc_situacao: '',
  tema_id: '',
  tema_outro: '',
  dificuldade: '',
  quando: '',
  investimento: '',
  nome: '',
  whatsapp: '',
  email: '',
  cidade: '',
  uf: '',
  aceite_privacidade: false,
  declaracao_maioridade: false,
  site_empresa: '',
}

/** Campos que cada passo valida antes de avançar. */
export const CAMPOS_DO_PASSO: readonly (readonly (keyof FormularioDoFunil)[])[] = [
  ['perfil'],
  ['crc_situacao'],
  ['tema_id', 'tema_outro'],
  ['dificuldade'],
  ['quando'],
  ['investimento'],
  ['nome', 'whatsapp', 'email', 'cidade', 'uf', 'aceite_privacidade', 'declaracao_maioridade'],
]

/** Valida só os campos dados e devolve `{ campo: mensagem }` (vazio se estiver tudo certo). */
export function errosDosCampos(
  valores: FormularioDoFunil,
  campos: readonly (keyof FormularioDoFunil)[],
): Partial<Record<keyof FormularioDoFunil, string>> {
  const resultado = esquemaDoFunil.safeParse(valores)
  const erros: Partial<Record<keyof FormularioDoFunil, string>> = {}
  if (resultado.success) return erros
  for (const problema of resultado.error.issues) {
    const campo = problema.path[0] as keyof FormularioDoFunil | undefined
    if (campo && campos.includes(campo) && !erros[campo]) erros[campo] = problema.message
  }
  return erros
}
