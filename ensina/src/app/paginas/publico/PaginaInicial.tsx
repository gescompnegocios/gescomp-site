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
export function PaginaInicial() {
  const formatos = useFormatosPublicos()
  const { modulos, temasComplementares } = useTemasPublicos()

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
