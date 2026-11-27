import { Plus } from 'lucide-react'
import { MODULOS_TEXTOS } from '@/config/pagina-inicial'
import { AVISO_DOS_MODULOS, type Modulo, type TemaComplementar } from '@/config/modulos'
import { Secao } from './Secao'

/** 5. Módulos e temas: os seis módulos abrem a lista de conteúdos; os complementares ficam à vista. */
export function Modulos({
  modulos,
  temasComplementares,
}: {
  modulos: readonly Modulo[]
  temasComplementares: readonly TemaComplementar[]
}) {
  return (
    <Secao id="modulos" tom="superficie">
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-8">
            <h2 id="modulos-titulo" className="text-h2">
              {MODULOS_TEXTOS.titulo}
            </h2>
            <p className="mt-6 border-l-4 border-ambar pl-4 text-texto-2">{AVISO_DOS_MODULOS}</p>
          </div>
        </div>

        <div className="lg:col-span-8">
          {modulos.length + temasComplementares.length === 0 && (
            <p className="text-texto-2">Nenhum tema disponível no momento.</p>
          )}
          {modulos.length > 0 && (
            <ul className="border-t-2 border-petroleo-escuro">
              {modulos.map((modulo, i) => (
                <li key={modulo.slug ?? modulo.titulo} className="border-b border-linha">
                  <details className="group">
                    <summary className="flex min-h-11 cursor-pointer list-none gap-4 py-6 sm:gap-6 [&::-webkit-details-marker]:hidden">
                      <span
                        aria-hidden="true"
                        className="w-8 shrink-0 pt-0.5 font-titulo text-xl font-bold text-petroleo-vibrante tabular-nums"
                      >
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-titulo text-xl leading-snug font-bold text-petroleo-escuro sm:text-2xl">
                          {modulo.titulo}
                        </span>
                        <span className="mt-1 block text-texto-2">{modulo.resumo}</span>
                        <span className="mt-3 block text-[0.9375rem] font-semibold text-petroleo underline underline-offset-4">
                          <span className="group-open:hidden">{MODULOS_TEXTOS.verConteudos}</span>
                          <span className="hidden group-open:inline">
                            {MODULOS_TEXTOS.ocultarConteudos}
                          </span>
                        </span>
                      </span>
                      <Plus
                        className="mt-1 size-6 shrink-0 text-petroleo transition-transform duration-200 group-open:rotate-45"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="pr-2 pb-8 pl-12 sm:pl-14">
                      <ul className="list-disc space-y-2 pl-5 marker:text-petroleo-vibrante">
                        {modulo.conteudos.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                      {modulo.notas.map(({ rotulo, texto }) => (
                        <p key={rotulo} className="mt-5 text-texto-2">
                          <strong className="text-texto">{rotulo}:</strong> {texto}
                        </p>
                      ))}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
          {temasComplementares.length > 0 && (
            <div className={modulos.length > 0 ? 'mt-16' : undefined}>
              <h3 className="text-h3">{MODULOS_TEXTOS.tituloComplementares}</h3>
              <p className="mt-1 text-texto-2">{MODULOS_TEXTOS.introComplementares}</p>
              <dl className="mt-6 grid gap-x-12 sm:grid-cols-2">
                {temasComplementares.map((tema) => (
                  <div key={tema.slug ?? tema.titulo} className="border-t border-linha py-5">
                    <dt className="font-titulo text-lg font-bold text-petroleo-escuro">
                      {tema.titulo}
                    </dt>
                    <dd className="mt-1 text-texto-2">{tema.descricao}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>
    </Secao>
  )
}
