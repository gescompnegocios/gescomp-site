import { SOBRE } from '@/config/pagina-inicial'
import { Secao } from './Secao'

/**
 * 8. Quem está à frente. Ainda não há foto da Gabriela aprovada para esta página, então a seção usa
 * só tipografia. Quando a cliente enviar a foto, ela entra ao lado do texto.
 */
export function SobreGabriela() {
  return (
    <Secao id="sobre" tom="chao">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 id="sobre-titulo" className="text-h2">
            {SOBRE.titulo}
          </h2>
          <p className="mt-6 font-titulo text-xl font-bold text-petroleo-escuro">
            {SOBRE.nome}
            <span className="block font-texto text-base font-normal text-texto-2">
              {SOBRE.cargo}
            </span>
          </p>
        </div>

        <div className="lg:col-span-7">
          <div className="max-w-prose space-y-5 text-lg sm:text-xl">
            {SOBRE.texto.map((paragrafo) => (
              <p key={paragrafo}>{paragrafo}</p>
            ))}
          </div>
          <dl className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2">
            <div className="border-t-2 border-petroleo-escuro pt-4">
              <dt className="text-sm font-semibold tracking-[0.08em] text-texto-2 uppercase">
                Na área contábil
              </dt>
              <dd className="mt-2 font-titulo text-3xl leading-tight font-extrabold text-petroleo-escuro">
                Mais de {SOBRE.anosDeAtuacao} anos
              </dd>
            </div>
            <div className="border-t-2 border-petroleo-escuro pt-4">
              <dt className="text-sm font-semibold tracking-[0.08em] text-texto-2 uppercase">
                Registro profissional
              </dt>
              <dd className="mt-2 font-titulo text-3xl leading-tight font-extrabold text-petroleo-escuro">
                {SOBRE.registro}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </Secao>
  )
}
