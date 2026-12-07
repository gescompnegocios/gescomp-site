/**
 * Validação do pedido do funil no SERVIDOR (sem dependências). Nada que vem do navegador é
 * confiado: tipos, tamanhos, listas de opções e formato são conferidos aqui, mesmo que o
 * formulário já tenha validado. Mensagens em português, pensadas para serem mostradas à pessoa.
 */
import { MSG_DECLARACAO_OBRIGATORIA } from '../_shared/maioridade.ts'
import { emailValido, limparBloco, limparLinha } from '../_shared/texto.ts'
import { MENSAGEM_CIDADE_UF, municipioOficial } from '../_shared/municipios.ts'
import {
  CRC_SITUACOES,
  DIFICULDADE_MAXIMA,
  INVESTIMENTO,
  PERFIS,
  QUANDO,
  TEMAS,
  TEMA_OUTRO,
  UFS,
} from './regras.ts'
import type { RespostasValidadas } from './regras.ts'

export const CAMPOS_DE_CAMPANHA = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
  'referrer',
] as const

export const LIMITES = {
  nome: 120,
  cidade: 80,
  email: 254,
  temaOutro: 100,
  campanha: 200,
  referrer: 300,
  corpoEmBytes: 10_000,
} as const

export interface DadosDoFunil extends RespostasValidadas {
  nome: string
  /** Só dígitos, com DDI 55 (ex.: 5579999999999). */
  whatsapp: string
  email: string
  cidade: string
  uf: string
  utm: Record<string, string>
}

export type ResultadoValidacao =
  { ok: true; dados: DadosDoFunil } | { ok: false; erros: Record<string, string> }

/** Letras (com acento), espaço, apóstrofo, ponto e hífen. Barra `<`, `>`, números e símbolos. */
const REGEX_NOME = /^[\p{L}\p{M}][\p{L}\p{M}' .’-]*$/u

type Corpo = Record<string, unknown>

function textoDe(corpo: Corpo, campo: string): string | null {
  const v = corpo[campo]
  return typeof v === 'string' ? v : null
}

/** Normaliza o WhatsApp para dígitos com DDI 55. Aceita DDD + 8 ou 9 dígitos, com ou sem 55. */
export function normalizarWhatsApp(valor: string): string | null {
  let digitos = valor.replace(/\D/g, '')
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) {
    digitos = digitos.slice(2)
  }
  if (digitos.length !== 10 && digitos.length !== 11) return null
  if (!/^[1-9][1-9]/.test(digitos)) return null // DDD de 11 a 99
  if (digitos.length === 11 && digitos[2] !== '9') return null // celular tem o 9 na frente
  return `55${digitos}`
}

/** Mantém só o endereço (origem e caminho) do referrer: sem consulta, sem fragmento. */
export function normalizarReferrer(valor: string): string | null {
  try {
    const url = new URL(valor)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return `${url.origin}${url.pathname}`.slice(0, LIMITES.referrer)
  } catch {
    return null
  }
}

/** UTMs, fbclid e referrer. Campos desconhecidos são descartados; nunca causa erro. */
export function limparCampanha(bruto: unknown): Record<string, string> {
  const saida: Record<string, string> = {}
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return saida
  const origem = bruto as Corpo
  for (const campo of CAMPOS_DE_CAMPANHA) {
    const v = origem[campo]
    if (typeof v !== 'string') continue
    const limpo =
      campo === 'referrer'
        ? normalizarReferrer(limparLinha(v))
        : Array.from(limparLinha(v)).slice(0, LIMITES.campanha).join('')
    if (limpo) saida[campo] = limpo
  }
  return saida
}

function escolha(
  corpo: Corpo,
  campo: string,
  ids: readonly string[],
  erros: Record<string, string>,
): string {
  const v = textoDe(corpo, campo)
  if (v === null || !ids.includes(v)) {
    erros[campo] = 'Escolha uma das opções para continuar.'
    return ''
  }
  return v
}

export function validarPedido(bruto: unknown): ResultadoValidacao {
  const erros: Record<string, string> = {}
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) {
    return { ok: false, erros: { _geral: 'Pedido inválido.' } }
  }
  const corpo = bruto as Corpo

  const perfil = escolha(
    corpo,
    'perfil',
    PERFIS.map((o) => o.id),
    erros,
  )
  const crc = escolha(
    corpo,
    'crc_situacao',
    CRC_SITUACOES.map((o) => o.id),
    erros,
  )
  const temaId = escolha(corpo, 'tema_id', [...TEMAS.map((t) => t.id), TEMA_OUTRO], erros)
  const quando = escolha(
    corpo,
    'quando',
    QUANDO.map((o) => o.id),
    erros,
  )
  const investimento = escolha(
    corpo,
    'investimento',
    INVESTIMENTO.map((o) => o.id),
    erros,
  )

  // Tema "outro": texto livre e opcional; nos demais temas o texto é ignorado.
  let temaOutro: string | null = null
  if (temaId === TEMA_OUTRO) {
    const v = corpo['tema_outro']
    if (v !== undefined && v !== null && v !== '') {
      if (typeof v !== 'string') erros['tema_outro'] = 'Texto do assunto inválido.'
      else {
        const limpo = limparLinha(v).normalize('NFC')
        if (Array.from(limpo).length > LIMITES.temaOutro) {
          erros['tema_outro'] = `O assunto deve ter no máximo ${LIMITES.temaOutro} caracteres.`
        } else if (limpo) temaOutro = limpo
      }
    }
  }

  let dificuldade = ''
  const bd = textoDe(corpo, 'dificuldade')
  if (bd === null) erros['dificuldade'] = 'Conte em poucas palavras a sua dificuldade.'
  else {
    dificuldade = limparBloco(bd).normalize('NFC')
    if (!dificuldade) erros['dificuldade'] = 'Conte em poucas palavras a sua dificuldade.'
    else if (Array.from(dificuldade).length > DIFICULDADE_MAXIMA) {
      erros['dificuldade'] = `Use no máximo ${DIFICULDADE_MAXIMA} caracteres.`
    }
  }

  let nome = ''
  const bn = textoDe(corpo, 'nome')
  if (bn === null || !limparLinha(bn)) erros['nome'] = 'Informe seu nome completo.'
  else {
    nome = limparLinha(bn).normalize('NFC')
    if (Array.from(nome).length > LIMITES.nome) {
      erros['nome'] = `O nome deve ter no máximo ${LIMITES.nome} caracteres.`
    } else if (!REGEX_NOME.test(nome)) {
      erros['nome'] = 'Use apenas letras no nome.'
    } else if (nome.split(' ').filter((p) => Array.from(p).length >= 2).length < 2) {
      erros['nome'] = 'Informe nome e sobrenome.'
    }
  }

  let whatsapp = ''
  const bw = textoDe(corpo, 'whatsapp')
  const wn = bw === null ? null : normalizarWhatsApp(bw)
  if (wn === null) erros['whatsapp'] = 'Informe um WhatsApp válido, com DDD. Ex.: (79) 90000-0000.'
  else whatsapp = wn

  let email = ''
  const be = textoDe(corpo, 'email')
  if (be === null || !limparLinha(be)) erros['email'] = 'Informe seu e-mail.'
  else {
    email = limparLinha(be).toLowerCase()
    if (!emailValido(email)) erros['email'] = 'Informe um e-mail válido. Ex.: nome@exemplo.com.'
  }

  let cidade = ''
  const bc = textoDe(corpo, 'cidade')
  if (bc === null || !limparLinha(bc)) erros['cidade'] = 'Informe sua cidade.'
  else {
    cidade = limparLinha(bc).normalize('NFC')
    if (Array.from(cidade).length < 2 || Array.from(cidade).length > LIMITES.cidade) {
      erros['cidade'] = `A cidade deve ter de 2 a ${LIMITES.cidade} caracteres.`
    }
  }

  const bu = textoDe(corpo, 'uf')
  const uf = bu === null ? '' : bu.trim().toUpperCase()
  if (!(UFS as readonly string[]).includes(uf)) erros['uf'] = 'Escolha o seu estado (UF).'
  if (!erros['cidade'] && !erros['uf']) {
    const oficial = municipioOficial(uf, cidade)
    if (!oficial) erros['cidade'] = MENSAGEM_CIDADE_UF
    else cidade = oficial
  }

  if (corpo['aceite_privacidade'] !== true) {
    erros['aceite_privacidade'] = 'Para enviar, é preciso aceitar a política de privacidade.'
  }

  if (corpo['declaracao_maioridade'] !== true) {
    erros['declaracao_maioridade'] = MSG_DECLARACAO_OBRIGATORIA
  }

  if (Object.keys(erros).length > 0) return { ok: false, erros }

  return {
    ok: true,
    dados: {
      perfil,
      crc_situacao: crc,
      tema_id: temaId,
      tema_outro: temaOutro,
      dificuldade,
      quando,
      investimento,
      nome,
      whatsapp,
      email,
      cidade,
      uf,
      utm: limparCampanha(corpo['utm']),
    },
  }
}
