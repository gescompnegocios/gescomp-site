import { MATERIAL_TEXTOS } from '@/config/pagina-inicial'
import { MATERIAL_DE_APOIO, NOTA_DO_MATERIAL } from '@/config/modulos'
import { Secao } from './Secao'

/** 6. Material de apoio: o que a pessoa leva depois do encontro. */
export function MaterialDeApoio() {
  return (
    <Secao id="material" tom="chao">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-12">
        <h2 id="material-titulo" className="text-h2 lg:col-span-5">
          {MATERIAL_TEXTOS.titulo}
        </h2>
        <div className="lg:col-span-7">
          <ul className="border-t-2 border-petroleo-escuro">
            {MATERIAL_DE_APOIO.map((item) => (
              <li key={item} className="border-b border-linha py-4 text-lg sm:text-xl">
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-6 max-w-prose text-texto-2">{NOTA_DO_MATERIAL}</p>
        </div>
      </div>
    </Secao>
  )
}
