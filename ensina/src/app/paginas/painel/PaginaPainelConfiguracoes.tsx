import { PainelDeConfiguracoes } from '@/features/painel/agenda/PainelDeConfiguracoes'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

export function PaginaPainelConfiguracoes() {
  useTituloDaPagina('Configurações')
  return <PainelDeConfiguracoes />
}
