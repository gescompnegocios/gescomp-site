/**
 * Link de cadastro (convite) no painel: regras puras do formulário, valores em centavos, mensagem do
 * WhatsApp e leitura do estado do convite. Sem React e sem alias `@/`, para rodar nos testes do Node.
 *
 * O servidor decide de verdade (`supabase/functions/convite-gerar`); esta cópia confere o formulário
 * antes de enviar, serve à simulação e aos testes. `supabase/functions/convite-gerar/convite-gerar.test.ts`
 * compara as duas (mensagem, limites e validações) e falha se divergirem.
 *
 * Pagamento: só REGISTRADO. A Gabriela recebe pela InfinitePay, fora do sistema; aqui entram apenas
 * valor, forma e data que ela informa. Sem checkout, webhook nem conferência.
 */
import {
  TEMAS,
  TEMA_OUTRO,
  TEMA_OUTRO_MAXIMO,
  TEMA_OUTRO_ROTULO,
  primeiroNome,
} from '../../../config/funil.ts'
import { FORMATOS } from '../../../config/pagina-inicial.ts'
import { linkWaMeSeguro } from '../../../lib/links.ts'
import { montarLinkWhatsApp } from '../../../lib/whatsapp.ts'
import type { Lead } from './tipos.ts'

// ----------------------------------------------------------------------------- formatos e limites

export type FormatoDoConvite = {
  encontros: number
  nome: string
  /** Valor padrão do formato (encarte), em centavos. A Gabriela pode editar. */
  valorCentavos: number
}

/** 1, 2 e 4 encontros com o valor do encarte (o mesmo da página inicial e da tabela `formatos`). */
export const FORMATOS_DO_CONVITE: readonly FormatoDoConvite[] = FORMATOS.map((f) => ({
  encontros: f.encontros,
  nome: f.nome,
  valorCentavos: Math.round(f.valor * 100),
}))

export const ENCONTROS_VALIDOS: readonly number[] = FORMATOS_DO_CONVITE.map((f) => f.encontros)
export const FORMA_DE_PAGAMENTO_PADRAO = 'InfinitePay'
/** Teto do valor (R$ 10.000,00): barra erro de digitação. Igual ao do servidor. */
export const VALOR_MAXIMO_EM_CENTAVOS = 1_000_000
export const LIMITES_DO_CONVITE = {
  temaOutro: TEMA_OUTRO_MAXIMO,
  formaDePagamento: 60,
  observacao: 500,
  /** O pagamento não pode ser mais antigo que isto. */
  diasParaTras: 366,
} as const

export function valorPadraoDoFormato(encontros: number): number {
  return FORMATOS_DO_CONVITE.find((f) => f.encontros === encontros)?.valorCentavos ?? 0
}

export function rotuloDoFormato(encontros: number): string {
  const f = FORMATOS_DO_CONVITE.find((x) => x.encontros === encontros)
  const qtd = encontros === 1 ? '1 encontro' : `${encontros} encontros`
  return f ? `${qtd} · ${f.nome}` : qtd
}

// ----------------------------------------------------------------------------- dinheiro em centavos

/** 15000 vira "R$ 150,00". Valor inválido vira "R$ 0,00". */
export function formatarReais(centavos: number): string {
  const seguro = Number.isFinite(centavos) ? Math.round(centavos) : 0
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
    .format(seguro / 100)
    .replace(/\s/g, ' ')
}

/**
 * Máscara de digitação: só os dígitos contam e entram pela direita, como no aplicativo do banco
 * ("1", "15", "150" viram R$ 0,01, R$ 0,15, R$ 1,50). Letras e símbolos somem. O que passar do teto
 * fica no teto.
 */
export function mascararValor(digitado: string): { centavos: number; texto: string } {
  const digitos = digitado.replace(/\D/g, '').replace(/^0+/, '')
  const bruto = digitos === '' ? 0 : Number(digitos.slice(0, 12))
  const centavos = Math.min(bruto, VALOR_MAXIMO_EM_CENTAVOS)
  return { centavos, texto: formatarReais(centavos) }
}

// ----------------------------------------------------------------------------- datas

/** Data civil de hoje em Brasília (`AAAA-MM-DD`). */
export function hojeEmBrasilia(agora: Date): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora)
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? ''
  return `${valor('year')}-${valor('month')}-${valor('day')}`
}

function dataCivilValida(texto: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto)
  if (!m) return false
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const d = new Date(Date.UTC(ano, mes - 1, dia))
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
}

/** "2026-11-25" vira "25/11/2026" (sem passar por fuso). */
export function dataCivilParaTela(valor: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : valor
}

// ----------------------------------------------------------------------------- formulário

export type FormularioDoConvite = {
  /** `slug` do tema ou `TEMA_OUTRO`. */
  temaId: string
  temaOutro: string
  encontros: number
  valorCentavos: number
  formaDePagamento: string
  /** `AAAA-MM-DD` */
  pagoEm: string
  observacao: string
}

export type ErrosDoConvite = Partial<Record<keyof FormularioDoConvite, string>>

/** Valores iniciais: tema do funil, 1 encontro com o valor do encarte, InfinitePay e hoje. */
export function formularioInicial(
  lead: Pick<Lead, 'tema_slug' | 'tema_outro'>,
  agora: Date,
): FormularioDoConvite {
  const doCatalogo = lead.tema_slug && TEMAS.some((t) => t.id === lead.tema_slug)
  const encontros = ENCONTROS_VALIDOS[0] ?? 1
  return {
    temaId: doCatalogo && lead.tema_slug ? lead.tema_slug : TEMA_OUTRO,
    temaOutro: doCatalogo ? '' : (lead.tema_outro ?? '').trim().slice(0, TEMA_OUTRO_MAXIMO),
    encontros,
    valorCentavos: valorPadraoDoFormato(encontros),
    formaDePagamento: FORMA_DE_PAGAMENTO_PADRAO,
    pagoEm: hojeEmBrasilia(agora),
    observacao: '',
  }
}

function semControle(valor: string): string {
  const trocados = valor.replace(
    // eslint-disable-next-line no-control-regex
    /[\x00-\x1f\x7f]+/g,
    ' ',
  )
  return trocados.replace(/ {2,}/g, ' ').trim()
}

/** Confere o formulário com as mesmas regras do servidor. Vazio = pode enviar. */
export function validarFormulario(f: FormularioDoConvite, hoje: string): ErrosDoConvite {
  const erros: ErrosDoConvite = {}
  if (f.temaId === TEMA_OUTRO) {
    const texto = semControle(f.temaOutro)
    if (!texto) erros.temaOutro = 'Descreva o assunto.'
    else if (Array.from(texto).length > LIMITES_DO_CONVITE.temaOutro) {
      erros.temaOutro = `Use no máximo ${LIMITES_DO_CONVITE.temaOutro} caracteres.`
    }
  } else if (!TEMAS.some((t) => t.id === f.temaId)) {
    erros.temaId = 'Escolha um tema da lista.'
  }
  if (!ENCONTROS_VALIDOS.includes(f.encontros)) erros.encontros = 'Escolha 1, 2 ou 4 encontros.'
  if (
    !Number.isSafeInteger(f.valorCentavos) ||
    f.valorCentavos < 0 ||
    f.valorCentavos > VALOR_MAXIMO_EM_CENTAVOS
  ) {
    erros.valorCentavos = 'Informe um valor entre R$ 0,00 e R$ 10.000,00.'
  }
  if (Array.from(semControle(f.formaDePagamento)).length > LIMITES_DO_CONVITE.formaDePagamento) {
    erros.formaDePagamento = `Use no máximo ${LIMITES_DO_CONVITE.formaDePagamento} caracteres.`
  }
  if (f.pagoEm !== '') {
    if (!dataCivilValida(f.pagoEm)) erros.pagoEm = 'Informe uma data de pagamento válida.'
    else if (f.pagoEm > hoje) erros.pagoEm = 'A data do pagamento não pode ser no futuro.'
    else if (
      (Date.parse(hoje) - Date.parse(f.pagoEm)) / 86_400_000 >
      LIMITES_DO_CONVITE.diasParaTras
    ) {
      erros.pagoEm = 'A data do pagamento está muito antiga. Confira o ano.'
    }
  }
  if (Array.from(f.observacao).length > LIMITES_DO_CONVITE.observacao) {
    erros.observacao = `Use no máximo ${LIMITES_DO_CONVITE.observacao} caracteres.`
  }
  return erros
}

// ----------------------------------------------------------------------------- pedido e resposta

/** Corpo enviado à função `convite-gerar` (nomes iguais aos do servidor). */
export type PedidoDeConvite = {
  acao: 'gerar'
  lead_id: string
  tema_id: string
  tema_outro: string | null
  encontros: number
  valor_centavos: number
  forma_pagamento: string
  pago_em: string
  observacao: string | null
}

export function montarPedidoDeConvite(leadId: string, f: FormularioDoConvite): PedidoDeConvite {
  const outro = f.temaId === TEMA_OUTRO
  return {
    acao: 'gerar',
    lead_id: leadId,
    tema_id: f.temaId,
    tema_outro: outro ? semControle(f.temaOutro) : null,
    encontros: f.encontros,
    valor_centavos: f.valorCentavos,
    forma_pagamento: semControle(f.formaDePagamento) || FORMA_DE_PAGAMENTO_PADRAO,
    pago_em: f.pagoEm,
    observacao: f.observacao.trim() === '' ? null : f.observacao.trim(),
  }
}

export type SituacaoDoLembrete = 'agendado' | 'sem_email' | 'expira_antes' | 'falhou'

/** O que a função devolve ao gerar. O link só existe aqui: nunca é guardado em lugar nenhum. */
export type ConviteGerado = {
  url: string
  expira_em: string
  /** Abre a conversa com o aluno e a mensagem pronta; null se o número da ficha for inválido. */
  whatsapp_url: string | null
  convite_id: string
  lembrete: SituacaoDoLembrete
  avisos: string[]
}

/** O convite ativo de um interessado, como a ficha o mostra (sem token e sem hash). */
export type ConviteDoLead = {
  id: string
  status: 'ativo' | 'usado' | 'cancelado'
  expira_em: string
  criado_em: string
  tema_slug: string | null
  tema_outro: string | null
  encontros_total: number
  valor_centavos: number
  forma_pagamento: string
  /** `AAAA-MM-DD` */
  pago_em: string
}

/** Resposta da ação `cancelar` da função. */
export type ResultadoDoCancelamento = {
  cancelados: number
  avisos: string[]
}

const textoOuNulo = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const listaDeTextos = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x !== '') : []

/** Confere a resposta de `convite-gerar` (corpo desconhecido) e devolve null se vier incompleta. */
export function lerConviteGerado(bruto: unknown): ConviteGerado | null {
  if (!bruto || typeof bruto !== 'object') return null
  const r = bruto as Record<string, unknown>
  const url = textoOuNulo(r.url)
  const expira = textoOuNulo(r.expira_em)
  const id = textoOuNulo(r.convite_id)
  if (!url || !expira || !id || Number.isNaN(Date.parse(expira))) return null
  const lembrete: SituacaoDoLembrete =
    r.lembrete === 'agendado' || r.lembrete === 'expira_antes' || r.lembrete === 'falhou'
      ? r.lembrete
      : 'sem_email'
  return {
    url,
    expira_em: expira,
    whatsapp_url: linkWaMeSeguro(r.whatsapp_url),
    convite_id: id,
    lembrete,
    avisos: listaDeTextos(r.avisos),
  }
}

export function lerResultadoDoCancelamento(bruto: unknown): ResultadoDoCancelamento | null {
  if (!bruto || typeof bruto !== 'object') return null
  const r = bruto as Record<string, unknown>
  if (typeof r.cancelados !== 'number' || !Number.isInteger(r.cancelados) || r.cancelados < 0) {
    return null
  }
  return { cancelados: r.cancelados, avisos: listaDeTextos(r.avisos) }
}

/** Converte uma linha da tabela `convites` (valor em reais, `numeric`) em `ConviteDoLead`. */
export function lerConviteDoLead(bruto: unknown): ConviteDoLead | null {
  if (!bruto || typeof bruto !== 'object') return null
  const l = bruto as Record<string, unknown>
  const id = textoOuNulo(l.id)
  const expira = textoOuNulo(l.expira_em)
  const criado = textoOuNulo(l.criado_em)
  if (!id || !expira || !criado) return null
  const status = l.status === 'usado' || l.status === 'cancelado' ? l.status : 'ativo'
  // numeric(10,2) pode vir como número ou como texto ("270.50"), conforme o cliente.
  const valor = typeof l.valor === 'string' ? Number(l.valor) : l.valor
  return {
    id,
    status,
    expira_em: expira,
    criado_em: criado,
    tema_slug: textoOuNulo(l.tema_slug),
    tema_outro: textoOuNulo(l.tema_outro),
    encontros_total: typeof l.encontros_total === 'number' ? l.encontros_total : 0,
    valor_centavos:
      typeof valor === 'number' && Number.isFinite(valor) ? Math.round(valor * 100) : 0,
    forma_pagamento: textoOuNulo(l.forma_pagamento) ?? FORMA_DE_PAGAMENTO_PADRAO,
    pago_em: textoOuNulo(l.pago_em) ?? '',
  }
}

/**
 * Mensagem para a tela quando a função responde com erro. As frases do servidor (400, 404 e 409) já
 * vêm em português e sem dados sensíveis; qualquer outra coisa vira uma frase genérica.
 */
export function mensagemDoErroDaFuncao(
  status: number,
  corpo: unknown,
): { tipo: 'permissao' | 'recusado' | 'desconhecido'; mensagem: string | null } {
  if (status === 401 || status === 403) return { tipo: 'permissao', mensagem: null }
  if (status === 400 || status === 404 || status === 409) {
    const erro =
      corpo && typeof corpo === 'object'
        ? textoOuNulo((corpo as Record<string, unknown>).erro)
        : null
    if (erro && erro.length <= 300) return { tipo: 'recusado', mensagem: erro }
    return { tipo: 'recusado', mensagem: null }
  }
  return { tipo: 'desconhecido', mensagem: null }
}

export type SituacaoDoConvite = 'ativo' | 'expirado'

/** Convite "ativo" no banco, mas com a validade vencida, aparece como expirado. */
export function situacaoDoConvite(
  convite: Pick<ConviteDoLead, 'expira_em'>,
  agora: Date,
): SituacaoDoConvite {
  const expira = Date.parse(convite.expira_em)
  return Number.isNaN(expira) || expira <= agora.getTime() ? 'expirado' : 'ativo'
}

export function temaDoConvite(convite: Pick<ConviteDoLead, 'tema_slug' | 'tema_outro'>): string {
  if (convite.tema_slug) {
    return TEMAS.find((t) => t.id === convite.tema_slug)?.rotulo ?? convite.tema_slug
  }
  const outro = convite.tema_outro?.trim()
  return outro ? `${TEMA_OUTRO_ROTULO}: ${outro}` : TEMA_OUTRO_ROTULO
}

// ----------------------------------------------------------------------------- WhatsApp

/**
 * Mensagem pronta para a Gabriela mandar ao aluno (fluxo-completo.md, passo 5). O link vai em linha
 * própria: um ponto colado ao fim do endereço poderia entrar no link em alguns aplicativos e quebrá-lo.
 */
export function mensagemDoLinkDeCadastro(nomeCompleto: string, url: string): string {
  return (
    `Oi, ${primeiroNome(nomeCompleto)}! Pagamento confirmado, obrigada! ` +
    `Agora é só fazer o seu cadastro na área do aluno da GESCOMP Ensina por este link:\n` +
    `${url}\n\n` +
    `Leva 2 minutinhos. Assim que terminar, você recebe um e-mail com tudo explicado.`
  )
}

/** Link `wa.me` com a mensagem pronta (usado pela simulação; o servidor monta o dele). */
export function linkDoWhatsAppDoConvite(
  lead: Pick<Lead, 'nome' | 'whatsapp'>,
  url: string,
): string | null {
  return montarLinkWhatsApp(lead.whatsapp, mensagemDoLinkDeCadastro(lead.nome, url))
}

// ----------------------------------------------------------------------------- comportamento do formulário

/**
 * Troca o formato. O valor acompanha o formato enquanto a Gabriela não o tiver editado à mão (isto é,
 * enquanto for igual ao valor padrão do formato anterior); depois de editado, é respeitado.
 */
export function trocarFormato(f: FormularioDoConvite, encontros: number): FormularioDoConvite {
  const acompanha = f.valorCentavos === valorPadraoDoFormato(f.encontros)
  return {
    ...f,
    encontros,
    valorCentavos: acompanha ? valorPadraoDoFormato(encontros) : f.valorCentavos,
  }
}

/** Ao gerar um novo link com um ativo, o formulário já vem com o que foi combinado antes. */
export function formularioAPartirDoConvite(
  convite: ConviteDoLead,
  lead: Pick<Lead, 'tema_slug' | 'tema_outro'>,
  agora: Date,
): FormularioDoConvite {
  const base = formularioInicial(lead, agora)
  const doCatalogo = convite.tema_slug && TEMAS.some((t) => t.id === convite.tema_slug)
  return {
    ...base,
    temaId: doCatalogo && convite.tema_slug ? convite.tema_slug : TEMA_OUTRO,
    temaOutro: doCatalogo ? '' : (convite.tema_outro ?? '').trim().slice(0, TEMA_OUTRO_MAXIMO),
    encontros: ENCONTROS_VALIDOS.includes(convite.encontros_total)
      ? convite.encontros_total
      : base.encontros,
    valorCentavos: convite.valor_centavos,
    formaDePagamento: convite.forma_pagamento,
    pagoEm: convite.pago_em && convite.pago_em <= base.pagoEm ? convite.pago_em : base.pagoEm,
  }
}

/** O que dizer sobre o e-mail de lembrete (E4, 48 horas depois) no aviso de sucesso. */
export function textoDoLembrete(situacao: SituacaoDoLembrete): string {
  switch (situacao) {
    case 'agendado':
      return 'Um lembrete por e-mail foi agendado para daqui a 48 horas.'
    case 'sem_email':
      return 'Esta ficha não tem e-mail, então não há lembrete automático. Se quiser, lembre a pessoa pelo WhatsApp.'
    case 'expira_antes':
      return 'Como o link vale por menos de 48 horas, não há lembrete automático por e-mail.'
    case 'falhou':
      return 'O lembrete por e-mail não pôde ser agendado. Se quiser, lembre a pessoa pelo WhatsApp.'
  }
}
