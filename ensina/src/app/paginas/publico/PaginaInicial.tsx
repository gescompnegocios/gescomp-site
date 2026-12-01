import { lazy, Suspense } from 'react'
import { Abertura } from '@/components/inicio/Abertura'
import { AplicacaoPratica } from '@/components/inicio/AplicacaoPratica'
import { ChamadaFinal } from '@/components/inicio/ChamadaFinal'
import { ComoFunciona } from '@/components/inicio/ComoFunciona'
import { DadosEstruturados } from '@/components/inicio/DadosEstruturados'
import { Formatos } from '@/components/inicio/Formatos'
import { Identificacao } from '@/components/inicio/Identificacao'
import { MaterialDeApoio } from '@/components/inicio/MaterialDeApoio'
import { Modulos } from '@/components/inicio/Modulos'
import { OQueMuda } from '@/components/inicio/OQueMuda'
import { Perguntas } from '@/components/inicio/Perguntas'
import { SobreGabriela } from '@/components/inicio/SobreGabriela'
import { useFormatosPublicos, useTemasPublicos } from '@/features/catalogo/hooks'

/**
 * Página pública "/" (T-006): as seções do pacote, com os ajustes do Adendo 01.
 * Os textos ficam em config/pagina-inicial.ts e config/modulos.ts. O título da aba, a descrição, o
 * canonical e o ViewContent do Pixel vêm de config/seo.ts (aplicados pela RaizDoApp).
 */
const MentoriaPreview = import.meta.env.DEV && import.meta.env.VITE_CHECKOUT_LOCAL === 'true'
  ? lazy(() => import('@/components/inicio/MentoriaPreview').then(m => ({ default: m.MentoriaPreview })))
  : null

export function PaginaInicial() {
  const formatos = useFormatosPublicos()
  const { modulos, temasComplementares } = useTemasPublicos()

  if (MentoriaPreview) {
    return <Suspense fallback={null}><MentoriaPreview formatos={formatos} temas={[...modulos, ...temasComplementares].map(tema => tema.titulo)} /></Suspense>
  }
  return (
    <>
      <Abertura />
      <Identificacao />
      <ComoFunciona />
      <OQueMuda />
      <AplicacaoPratica />
      <Modulos modulos={modulos} temasComplementares={temasComplementares} />
      <MaterialDeApoio />
      <Formatos formatos={formatos} />
      <SobreGabriela />
      <Perguntas />
      <ChamadaFinal />
      <DadosEstruturados formatos={formatos} />
    </>
  )
}
