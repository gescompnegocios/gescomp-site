/** Prazo de resposta dos pedidos do titular (LGPD, art. 19: até 15 dias). Regras puras, sem rede. */
import { formatarData } from '../../../lib/datas.ts'

export const STATUS_DO_PEDIDO = ['aberto', 'em_andamento', 'respondido', 'recusado'] as const
export type StatusDoPedido = (typeof STATUS_DO_PEDIDO)[number]

export const ROTULO_DO_STATUS: Record<StatusDoPedido, string> = {
  aberto: 'Aberto',
  em_andamento: 'Em andamento',
  respondido: 'Respondido',
  recusado: 'Recusado',
}

export const encerrado = (status: StatusDoPedido): boolean => status === 'respondido' || status === 'recusado'

export const DIAS_DE_AVISO = 3
const DIA_MS = 24 * 60 * 60 * 1000

export type SituacaoDoPrazo = 'encerrado' | 'vencido' | 'vence_em_breve' | 'no_prazo'

export function situacaoDoPrazo(prazoEm: string, status: StatusDoPedido, agora: Date = new Date()): SituacaoDoPrazo {
  if (encerrado(status)) return 'encerrado'
  const falta = Date.parse(prazoEm) - agora.getTime()
  if (Number.isNaN(falta)) return 'no_prazo'
  if (falta < 0) return 'vencido'
  return falta <= DIAS_DE_AVISO * DIA_MS ? 'vence_em_breve' : 'no_prazo'
}

/** "Venceu em 22/12/2026", "Vence em 22/12/2026 (hoje)", "Prazo: 22/12/2026". */
export function textoDoPrazo(prazoEm: string, status: StatusDoPedido, agora: Date = new Date()): string {
  const data = formatarData(prazoEm)
  const situacao = situacaoDoPrazo(prazoEm, status, agora)
  if (situacao === 'vencido') return `Venceu em ${data}`
  if (situacao === 'vence_em_breve') {
    const dias = Math.ceil((Date.parse(prazoEm) - agora.getTime()) / DIA_MS)
    return `Vence em ${data} (${dias <= 1 ? 'em menos de 1 dia' : `em ${dias} dias`})`
  }
  return `Prazo: ${data}`
}

export interface PedidoDoTitular {
  id: string
  protocolo: string
  nome: string
  email: string
  tipo: string
  descricao: string | null
  status: StatusDoPedido
  criado_em: string
  prazo_em: string
  respondido_em: string | null
}

/** Pendentes primeiro, pelo prazo mais próximo; os encerrados no fim, do mais recente ao mais antigo. */
export function ordenarPedidos(pedidos: readonly PedidoDoTitular[]): PedidoDoTitular[] {
  return [...pedidos].sort((a, b) => {
    const ea = encerrado(a.status)
    const eb = encerrado(b.status)
    if (ea !== eb) return ea ? 1 : -1
    return ea ? Date.parse(b.criado_em) - Date.parse(a.criado_em) : Date.parse(a.prazo_em) - Date.parse(b.prazo_em)
  })
}
