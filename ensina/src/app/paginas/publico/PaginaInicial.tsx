import { Abertura } from '@/components/inicio/Abertura'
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

/**
 * Página pública "/" (T-006): as 10 seções, na ordem de 01-produto/telas.md.
 * Os textos ficam em config/pagina-inicial.ts e config/modulos.ts. O título da aba, a descrição, o
 * canonical e o ViewContent do Pixel vêm de config/seo.ts (aplicados pela RaizDoApp).
 */
export function PaginaInicial() {
  return (
    <>
      <Abertura />
      <Identificacao />
      <ComoFunciona />
      <OQueMuda />
      <Modulos />
      <MaterialDeApoio />
      <Formatos />
      <SobreGabriela />
      <Perguntas />
      <ChamadaFinal />
      <DadosEstruturados />
    </>
  )
}
