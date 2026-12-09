import { PRIVACIDADE } from '@/config/textos'
import { DocumentoPublicado } from '@/features/politicas/DocumentoPublicado'
export function PaginaPrivacidade() {
  return <DocumentoPublicado slug="privacidade" fallback={PRIVACIDADE} />
}
