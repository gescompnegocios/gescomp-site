import { PainelDeDisponibilidade } from '@/features/painel/agenda/PainelDeDisponibilidade'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

export function PaginaPainelDisponibilidade() {
  useTituloDaPagina('Disponibilidade')
  return <PainelDeDisponibilidade />
}
