/** Pedido da fila de exclusão de conta (T-043/T-070), como a tela do painel o recebe de `exclusoes_conta_pendentes`. */
export interface PedidoDaFila {
  aluno_id: string
  solicitada_em: string
  modalidade: 'sem_credito' | 'arrependimento' | 'renuncia'
  creditos_reembolso: number
  valor_reembolso: number
  creditos_renunciados: number
  reembolso_feito_em: string | null
  alunos: { nome: string } | null
}

export const COLUNAS_DA_FILA =
  'aluno_id,solicitada_em,modalidade,creditos_reembolso,valor_reembolso,creditos_renunciados,reembolso_feito_em,alunos(nome)'

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const creditos = (n: number) => `${n} ${n === 1 ? 'crédito' : 'créditos'}`
const dia = (aaaammdd: string) => aaaammdd.split('-').reverse().join('/')

/** Só um pedido de desistência trava a conclusão: antes de concluir é preciso marcar "Reembolso feito". */
export const reembolsoPendente = (p: PedidoDaFila) => p.modalidade === 'arrependimento' && !p.reembolso_feito_em

/** Frase que a administradora lê: o que o aluno pediu, quantos créditos e quanto devolver. */
export function descreverPedido(p: PedidoDaFila): string | null {
  if (p.modalidade === 'renuncia')
    return `Renúncia a ${creditos(p.creditos_renunciados)}, sem reembolso.`
  if (p.modalidade !== 'arrependimento') return null
  const devolver = `Desistência da compra (até 7 dias): devolver ${reais(p.valor_reembolso)} (${creditos(p.creditos_reembolso)} não usados) pela InfinitePay, fora do sistema.`
  const renuncia = p.creditos_renunciados > 0 ? ` Renúncia a ${creditos(p.creditos_renunciados)} de compras mais antigas, sem reembolso.` : ''
  const feito = p.reembolso_feito_em ? ` Reembolso feito em ${dia(p.reembolso_feito_em)}.` : ' Reembolso ainda não feito.'
  return devolver + renuncia + feito
}

/** Hoje, no calendário de Brasília (AAAA-MM-DD), para o campo de data do reembolso. */
export const hojeEmBrasilia = (agora = new Date()) => agora.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
