import { PainelDeInteressados } from '@/features/painel/interessados/PainelDeInteressados'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

export function PaginaPainelInteressados() {
  useTituloDaPagina('Interessados')
  return <PainelDeInteressados />
}
