import { Badge, type TomDoSelo } from '@/components/ui/Badge'
import { ROTULO_DO_STATUS } from './status'
import type { StatusDoLead } from './tipos'

const TOM: Record<StatusDoLead, TomDoSelo> = {
  novo: 'petroleo',
  em_conversa: 'ambar',
  nao_qualificado: 'neutro',
  convite_enviado: 'petroleo',
  cadastrado: 'sucesso',
  perdido: 'neutro',
}

/** Status do interessado em texto com cor de apoio, igual na lista e na ficha. */
export function SeloDeStatus({ status }: { status: StatusDoLead }) {
  return <Badge tom={TOM[status]}>{ROTULO_DO_STATUS[status]}</Badge>
}
