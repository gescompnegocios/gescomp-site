/**
 * Validação do pedido de `convite-gerar` no SERVIDOR (sem dependências). O formulário do painel já
 * confere, mas nada que vem do navegador é confiado: tipos, listas, tamanhos e datas são conferidos
 * aqui. Mensagens em português, prontas para a tela. Campos desconhecidos são descartados.
 */
import { limparBloco, limparLinha } from '../_shared/texto.ts'
import { TEMAS, TEMA_OUTRO } from '../funil-enviar/regras.ts'
import {
  FORMATOS_DE_ENCONTROS,
  FORMA_DE_PAGAMENTO_PADRAO,
  VALOR_MAXIMO_EM_CENTAVOS,
} from './regras.ts'

export const LIMITES = {
  temaOutro: 100,
  formaDePagamento: 60,
  observacao: 500,
  corpoEmBytes: 4_000,
  /** O pagamento não pode ser mais antigo que isto. */
  diasParaTras: 366,
} as const

const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const REGEX_DATA = /^(\d{4})-(\d{2})-(\d{2})$/

export interface PedidoDeGerar {
  acao: 'gerar'
  lead_id: string
  tema_slug: string | null
  tema_outro: string | null
  encontros: number
  valor_centavos: number
  forma_pagamento: string
  /** `AAAA-MM-DD` */
  pago_em: string
  observacao: string | null
}

export interface PedidoDeCancelar {
  acao: 'cancelar'
  lead_id: string
}

export type PedidoDeConvite = PedidoDeGerar | PedidoDeCancelar

export type ResultadoValidacao =
  { ok: true; pedido: PedidoDeConvite } | { ok: false; erros: Record<string, string> }

type Corpo = Record<string, unknown>

/** A data existe no calendário (31/02 não existe)? */
function dataCivilValida(texto: string): boolean {
  const m = REGEX_DATA.exec(texto)
  if (!m) return false
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const d = new Date(Date.UTC(ano, mes - 1, dia))
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
}

function diasEntre(maisAntiga: string, maisNova: string): number {
  return Math.round((Date.parse(maisNova) - Date.parse(maisAntiga)) / 86_400_000)
}

/** `hoje` é a data civil de Brasília (`AAAA-MM-DD`). */
export function validarPedido(corpo: unknown, hoje: string): ResultadoValidacao {
  if (!corpo || typeof corpo !== 'object' || Array.isArray(corpo)) {
    return { ok: false, erros: { corpo: 'Pedido inválido.' } }
  }
  const c = corpo as Corpo
  const erros: Record<string, string> = {}

  const acao = c.acao === undefined ? 'gerar' : c.acao
  if (acao !== 'gerar' && acao !== 'cancelar') {
    return { ok: false, erros: { acao: 'Ação não reconhecida.' } }
  }

  const leadId = typeof c.lead_id === 'string' ? c.lead_id.trim() : ''
  if (!REGEX_UUID.test(leadId)) erros.lead_id = 'Interessado inválido.'
  if (acao === 'cancelar') {
    return Object.keys(erros).length > 0
      ? { ok: false, erros }
      : { ok: true, pedido: { acao: 'cancelar', lead_id: leadId } }
  }

  // --- tema
  let temaSlug: string | null = null
  let temaOutro: string | null = null
  const temaId = typeof c.tema_id === 'string' ? c.tema_id : ''
  if (temaId === TEMA_OUTRO) {
    const texto = typeof c.tema_outro === 'string' ? limparLinha(c.tema_outro) : ''
    if (!texto) erros.tema_outro = 'Descreva o assunto.'
    else if (Array.from(texto).length > LIMITES.temaOutro) {
      erros.tema_outro = `Use no máximo ${LIMITES.temaOutro} caracteres no assunto.`
    } else temaOutro = texto
  } else if (TEMAS.some((t) => t.id === temaId)) {
    temaSlug = temaId
  } else {
    erros.tema_id = 'Escolha um tema da lista.'
  }

  // --- formato e valor
  const encontros = c.encontros
  if (typeof encontros !== 'number' || !FORMATOS_DE_ENCONTROS.includes(encontros)) {
    erros.encontros = 'Escolha 1, 2 ou 4 encontros.'
  }
  const valor = c.valor_centavos
  if (
    typeof valor !== 'number' ||
    !Number.isSafeInteger(valor) ||
    valor < 0 ||
    valor > VALOR_MAXIMO_EM_CENTAVOS
  ) {
    erros.valor_centavos = 'Informe um valor entre R$ 0,00 e R$ 10.000,00.'
  }

  // --- pagamento
  let forma = FORMA_DE_PAGAMENTO_PADRAO
  if (c.forma_pagamento !== undefined && c.forma_pagamento !== null) {
    if (typeof c.forma_pagamento !== 'string') erros.forma_pagamento = 'Forma de pagamento inválida.'
    else {
      const texto = limparLinha(c.forma_pagamento)
      if (texto) {
        if (Array.from(texto).length > LIMITES.formaDePagamento) {
          erros.forma_pagamento = `Use no máximo ${LIMITES.formaDePagamento} caracteres.`
        } else forma = texto
      }
    }
  }

  let pagoEm = hoje
  if (c.pago_em !== undefined && c.pago_em !== null && c.pago_em !== '') {
    if (typeof c.pago_em !== 'string' || !dataCivilValida(c.pago_em)) {
      erros.pago_em = 'Informe uma data de pagamento válida.'
    } else if (c.pago_em > hoje) {
      erros.pago_em = 'A data do pagamento não pode ser no futuro.'
    } else if (diasEntre(c.pago_em, hoje) > LIMITES.diasParaTras) {
      erros.pago_em = 'A data do pagamento está muito antiga. Confira o ano.'
    } else pagoEm = c.pago_em
  }

  // --- observação
  let observacao: string | null = null
  if (c.observacao !== undefined && c.observacao !== null) {
    if (typeof c.observacao !== 'string') erros.observacao = 'Observação inválida.'
    else {
      const texto = limparBloco(c.observacao)
      if (Array.from(texto).length > LIMITES.observacao) {
        erros.observacao = `Use no máximo ${LIMITES.observacao} caracteres na observação.`
      } else observacao = texto || null
    }
  }

  if (Object.keys(erros).length > 0) return { ok: false, erros }
  return {
    ok: true,
    pedido: {
      acao: 'gerar',
      lead_id: leadId,
      tema_slug: temaSlug,
      tema_outro: temaOutro,
      encontros: encontros as number,
      valor_centavos: valor as number,
      forma_pagamento: forma,
      pago_em: pagoEm,
      observacao,
    },
  }
}
