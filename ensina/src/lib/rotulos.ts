/**
 * Rótulos e tons dos status do banco (check constraints da migração 20261127110350_gescomp_ensina.sql),
 * para nunca mostrar o código cru na tela. Valor desconhecido aparece como veio, em tom neutro.
 */
import type { TomDoSelo } from '@/components/ui/Badge'

type Selo = { rotulo: string; tom: TomDoSelo }

const ENCONTRO: Record<string, Selo> = {
  agendado: { rotulo: 'Agendado', tom: 'petroleo' },
  realizado: { rotulo: 'Realizado', tom: 'sucesso' },
  falta: { rotulo: 'Faltou', tom: 'erro' },
  cancelado: { rotulo: 'Cancelado', tom: 'neutro' },
}

const CONTRATACAO: Record<string, Selo> = {
  aguardando_agendamento: { rotulo: 'Aguardando agendamento', tom: 'ambar' },
  em_andamento: { rotulo: 'Em andamento', tom: 'petroleo' },
  concluida: { rotulo: 'Concluída', tom: 'sucesso' },
  cancelada: { rotulo: 'Cancelada', tom: 'neutro' },
}

const selo = (mapa: Record<string, Selo>, status: string): Selo =>
  Object.hasOwn(mapa, status) ? mapa[status]! : { rotulo: status, tom: 'neutro' }

export const seloDoEncontro = (status: string): Selo => selo(ENCONTRO, status)
export const seloDaContratacao = (status: string): Selo => selo(CONTRATACAO, status)

const PAGAMENTOS: Readonly<Record<string, string>> = {
  pix: 'Pix',
  infinitepay: 'InfinitePay',
  boleto: 'Boleto',
  dinheiro: 'Dinheiro',
  transferencia: 'Transferência',
  cartao: 'Cartão',
  cartao_de_credito: 'Cartão de crédito',
  cartao_de_debito: 'Cartão de débito',
  simulado: 'Pagamento simulado',
}

export function rotuloDaFormaDePagamento(valor: string | null | undefined): string {
  const original = valor?.trim()
  if (!original) return 'Não informado'
  const chave = original
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
  return Object.hasOwn(PAGAMENTOS, chave) ? PAGAMENTOS[chave]! : original
}
/** Nomes livres já revisados preservam maiúsculas e siglas. */
export function rotuloDoTema(c: { tema_outro?: string | null; tema_slug?: string | null }): string {
  const livre = c.tema_outro?.trim()
  if (livre) return livre[0]!.toLocaleUpperCase('pt-BR') + livre.slice(1)
  const slug = c.tema_slug?.replace(/[-_]+/g, ' ').trim()
  return slug ? slug[0]!.toLocaleUpperCase('pt-BR') + slug.slice(1) : 'Mentoria'
}
