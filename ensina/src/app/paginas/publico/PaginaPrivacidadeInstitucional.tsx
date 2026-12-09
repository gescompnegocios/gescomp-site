import { PRIVACIDADE_INSTITUCIONAL } from '@/config/privacidade-institucional'
import { DocumentoPublicado } from '@/features/politicas/DocumentoPublicado'
export function PaginaPrivacidadeInstitucional() {
  return (
    <DocumentoPublicado slug="privacidade-institucional" fallback={PRIVACIDADE_INSTITUCIONAL} />
  )
}
