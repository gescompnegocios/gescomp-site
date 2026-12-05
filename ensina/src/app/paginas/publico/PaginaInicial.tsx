import { lazy, Suspense } from 'react'
import { PREVIA_LOCAL_DA_MENTORIA } from '@/config/ambiente'
import { useFormatosPublicos, useTemasPublicos } from '@/features/catalogo/hooks'

const MentoriaPreview = lazy(() =>
  import('@/components/inicio/MentoriaPreview').then(m => ({ default: m.MentoriaPreview })),
)

export function PaginaInicial() {
  const formatos = useFormatosPublicos(PREVIA_LOCAL_DA_MENTORIA)
  const { modulos } = useTemasPublicos()
  return <Suspense fallback={null}><MentoriaPreview formatos={formatos} modulos={modulos} /></Suspense>
}
