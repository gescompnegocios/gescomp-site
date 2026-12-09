import { REGRAS } from '@/config/textos'
import { DocumentoPublicado } from '@/features/politicas/DocumentoPublicado'
export function PaginaRegras() {
  return <DocumentoPublicado slug="regras" fallback={REGRAS} />
}
