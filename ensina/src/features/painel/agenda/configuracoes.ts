/**
 * Validação e conversão das configurações do painel (tabela `configuracoes`): WhatsApp das mentorias
 * (P4), link padrão do Zoom (P8), e-mail dos avisos, validade do convite e regras da agenda. Puro.
 * Os campos da tela são texto; aqui viram os valores do banco, com mensagens em português.
 */
import { digitosDoWhatsApp, formatarWhatsApp } from '../../funil/validacao.ts'
import { formatarReais, mascararValor } from '../interessados/convite.ts'
import {
  LIMITES,
  type Configuracoes,
  type FormatoDoCatalogo,
  type MudancaDeFormato,
  type MudancasDasConfiguracoes,
  type RegrasDeAgenda,
} from './tipos.ts'

export const ZOOM_TAMANHO_MAXIMO = 500
export const EMAIL_TAMANHO_MAXIMO = 254

const MSG_WHATSAPP = 'Informe um WhatsApp válido, com DDD. Ex.: (79) 90000-0000.'
const MSG_ZOOM_HTTPS = 'O link do Zoom precisa começar com https://.'
const MSG_ZOOM_DOMINIO =
  'Use um link do Zoom, com endereço terminado em zoom.us. Ex.: https://zoom.us/j/1234567890.'
const MSG_EMAIL = 'Informe um e-mail válido. Ex.: nome@empresa.com.br.'
const REGEX_EMAIL = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/

/* ---------------------------------- WhatsApp ---------------------------------- */

/** Máscara de digitação: (79) 90000-0000. Aceita número guardado com 55 na frente. */
export const mascararWhatsApp = (valor: string): string => formatarWhatsApp(valor)

/** Valor do banco (5579900000000 ou null) no formato da tela. */
export const whatsappParaCampo = (guardado: string | null): string =>
  guardado ? formatarWhatsApp(guardado) : ''

/** Erro do campo, ou undefined se estiver vazio (usa o do escritório) ou válido. */
export function validarWhatsApp(texto: string): string | undefined {
  if (texto.trim() === '') return undefined
  return digitosDoWhatsApp(texto) === '' ? MSG_WHATSAPP : undefined
}

/** Texto da tela em valor do banco: só dígitos com 55, ou null se vazio. Pressupõe campo válido. */
export function whatsappParaBanco(texto: string): string | null {
  const digitos = digitosDoWhatsApp(texto)
  return digitos === '' ? null : `55${digitos}`
}

/** Número que os botões do app usam: o das mentorias ou, se vazio, o do escritório (`config_publica()`). */
export function whatsappEfetivo(
  config: Pick<Configuracoes, 'whatsapp_mentorias' | 'whatsapp_escritorio'>,
): string {
  const mentorias = config.whatsapp_mentorias?.trim()
  return mentorias ? mentorias : config.whatsapp_escritorio
}

/* ------------------------------------ Zoom ------------------------------------ */

/** Erro do link do Zoom, ou undefined se vazio ou válido (https e domínio zoom.us). */
export function validarZoom(texto: string): string | undefined {
  const link = texto.trim()
  if (link === '') return undefined
  if (/\s/.test(link)) return 'O link do Zoom não pode ter espaços.'
  if (Array.from(link).length > ZOOM_TAMANHO_MAXIMO) {
    return `Use no máximo ${ZOOM_TAMANHO_MAXIMO} caracteres no link.`
  }
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return /^https?:\/\//i.test(link) ? MSG_ZOOM_DOMINIO : MSG_ZOOM_HTTPS
  }
  if (url.protocol !== 'https:') return MSG_ZOOM_HTTPS
  if (url.username || url.password || url.port) return MSG_ZOOM_DOMINIO
  const host = url.hostname.toLowerCase()
  if (host !== 'zoom.us' && !host.endsWith('.zoom.us')) return MSG_ZOOM_DOMINIO
  return undefined
}

/** Link guardado: sem espaços nas pontas; vazio vira null. Pressupõe campo válido. */
export const zoomParaBanco = (texto: string): string | null => texto.trim() || null

/* ----------------------------------- E-mail ----------------------------------- */

export function validarEmailDosAvisos(texto: string): string | undefined {
  const email = texto.trim()
  if (email === '') return 'Informe o e-mail que recebe os avisos.'
  if (email.length > EMAIL_TAMANHO_MAXIMO || !REGEX_EMAIL.test(email)) return MSG_EMAIL
  return undefined
}

/* ---------------------------------- Números ---------------------------------- */

/** Inteiro digitado (só dígitos); null se vazio ou inválido. */
export function lerInteiro(texto: string): number | null {
  const limpo = texto.trim()
  if (!/^\d{1,6}$/.test(limpo)) return null
  return Number(limpo)
}

type LimiteDoNumero = { min: number; max: number }

function validarNumero(
  texto: string,
  limite: LimiteDoNumero,
  unidade: string,
  multiploDe = 1,
): string | undefined {
  const n = lerInteiro(texto)
  if (n === null) return `Informe um número inteiro, de ${limite.min} a ${limite.max} ${unidade}.`
  if (n < limite.min || n > limite.max) {
    return `Use um valor de ${limite.min} a ${limite.max} ${unidade}.`
  }
  if (multiploDe > 1 && n % multiploDe !== 0) {
    return `Use valores de ${multiploDe} em ${multiploDe} ${unidade} (por exemplo ${multiploDe}, ${multiploDe * 2}, ${multiploDe * 3}).`
  }
  return undefined
}

/* ------------------------- Regras da agenda (Disponibilidade) ------------------------- */

export type CamposDasRegras = Record<keyof RegrasDeAgenda, string>
export type ErrosDasRegras = Partial<Record<keyof RegrasDeAgenda, string>>

export const camposDasRegras = (c: RegrasDeAgenda): CamposDasRegras => ({
  duracao_minutos: String(c.duracao_minutos),
  intervalo_minutos: String(c.intervalo_minutos),
  antecedencia_horas: String(c.antecedencia_horas),
  janela_dias: String(c.janela_dias),
})

export function validarRegras(campos: CamposDasRegras): ErrosDasRegras {
  const erros: ErrosDasRegras = {}
  const regras: Array<[keyof RegrasDeAgenda, string | undefined]> = [
    [
      'duracao_minutos',
      validarNumero(campos.duracao_minutos, LIMITES.duracao_minutos, 'minutos', 15),
    ],
    [
      'intervalo_minutos',
      validarNumero(campos.intervalo_minutos, LIMITES.intervalo_minutos, 'minutos', 15),
    ],
    [
      'antecedencia_horas',
      validarNumero(campos.antecedencia_horas, LIMITES.antecedencia_horas, 'horas'),
    ],
    ['janela_dias', validarNumero(campos.janela_dias, LIMITES.janela_dias, 'dias')],
  ]
  for (const [campo, erro] of regras) if (erro) erros[campo] = erro
  return erros
}

/** Regras válidas como números; null se algum campo tiver erro. */
export function regrasDosCampos(campos: CamposDasRegras): RegrasDeAgenda | null {
  if (Object.keys(validarRegras(campos)).length > 0) return null
  return {
    duracao_minutos: Number(campos.duracao_minutos),
    intervalo_minutos: Number(campos.intervalo_minutos),
    antecedencia_horas: Number(campos.antecedencia_horas),
    janela_dias: Number(campos.janela_dias),
  }
}

/* ------------------------------ Configurações gerais ------------------------------ */

export type CamposGerais = {
  whatsapp: string
  zoom: string
  email: string
  convite_validade_dias: string
  aviso_novo_lead: boolean
  aviso_novo_cadastro: boolean
}
export type ErrosGerais = Partial<
  Record<'whatsapp' | 'zoom' | 'email' | 'convite_validade_dias', string>
>

export const camposGerais = (c: Configuracoes): CamposGerais => ({
  whatsapp: whatsappParaCampo(c.whatsapp_mentorias),
  zoom: c.zoom_link_padrao ?? '',
  email: c.email_avisos,
  convite_validade_dias: String(c.convite_validade_dias),
  aviso_novo_lead: c.aviso_novo_lead,
  aviso_novo_cadastro: c.aviso_novo_cadastro,
})

export function validarGerais(campos: CamposGerais): ErrosGerais {
  const erros: ErrosGerais = {}
  const whatsapp = validarWhatsApp(campos.whatsapp)
  const zoom = validarZoom(campos.zoom)
  const email = validarEmailDosAvisos(campos.email)
  const validade = validarNumero(
    campos.convite_validade_dias,
    LIMITES.convite_validade_dias,
    'dias',
  )
  if (whatsapp) erros.whatsapp = whatsapp
  if (zoom) erros.zoom = zoom
  if (email) erros.email = email
  if (validade) erros.convite_validade_dias = validade
  return erros
}

/** Campos válidos convertidos para gravar; null se algum tiver erro. */
export function mudancasGerais(campos: CamposGerais): MudancasDasConfiguracoes | null {
  if (Object.keys(validarGerais(campos)).length > 0) return null
  return {
    whatsapp_mentorias: whatsappParaBanco(campos.whatsapp),
    zoom_link_padrao: zoomParaBanco(campos.zoom),
    email_avisos: campos.email.trim(),
    convite_validade_dias: Number(campos.convite_validade_dias),
    aviso_novo_lead: campos.aviso_novo_lead,
    aviso_novo_cadastro: campos.aviso_novo_cadastro,
  }
}

/** Os campos de um formulário são iguais aos do outro (para saber se há algo a salvar)? */
export function camposIguais<T extends Record<string, string | boolean>>(a: T, b: T): boolean {
  return (Object.keys(a) as Array<keyof T>).every((k) => a[k] === b[k])
}

/* ----------------------------- Valores dos formatos ----------------------------- */

/** Campo de valor de cada formato, por número de encontros, como a pessoa vê: "R$ 150,00". */
export type CamposDosFormatos = Record<number, string>

export const camposDosFormatos = (formatos: readonly FormatoDoCatalogo[]): CamposDosFormatos =>
  Object.fromEntries(formatos.map((f) => [f.encontros, formatarReais(f.valor_centavos)]))

/** Erro de cada formato com valor zerado (a máscara já limita o valor ao teto de R$ 10.000,00). */
export function validarFormatos(campos: CamposDosFormatos): Record<number, string> {
  const erros: Record<number, string> = {}
  for (const [encontros, texto] of Object.entries(campos)) {
    if (mascararValor(texto).centavos <= 0)
      erros[Number(encontros)] = 'Informe um valor maior que zero.'
  }
  return erros
}

/** Só os formatos cujo valor mudou em relação ao salvo; null se algum campo tiver erro. */
export function mudancasDosFormatos(
  salvos: readonly FormatoDoCatalogo[],
  campos: CamposDosFormatos,
): MudancaDeFormato[] | null {
  if (Object.keys(validarFormatos(campos)).length > 0) return null
  const mudancas: MudancaDeFormato[] = []
  for (const formato of salvos) {
    const texto = campos[formato.encontros]
    if (texto === undefined) continue
    const { centavos } = mascararValor(texto)
    if (centavos !== formato.valor_centavos) {
      mudancas.push({ encontros: formato.encontros, valor_centavos: centavos })
    }
  }
  return mudancas
}
