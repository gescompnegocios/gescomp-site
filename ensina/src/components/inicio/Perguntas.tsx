import { Plus } from 'lucide-react'
import { PERGUNTAS, PERGUNTAS_TEXTOS } from '@/config/pagina-inicial'
import { TextoInline } from '@/components/TextoInline'
import { Secao } from './Secao'

/** 9. Perguntas frequentes, curtas, só com o que o pacote sustenta. */
export function Perguntas() {
  return (
    <Secao id="perguntas" tom="superficie">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-12">
        <h2 id="perguntas-titulo" className="text-h2 lg:col-span-4">
          {PERGUNTAS_TEXTOS.titulo}
        </h2>
        <ul className="border-t-2 border-petroleo-escuro lg:col-span-8">
          {PERGUNTAS.map((item) => (
            <li key={item.pergunta} className="border-b border-linha">
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-6 py-5 [&::-webkit-details-marker]:hidden">
                  <span className="font-titulo text-xl leading-snug font-bold text-petroleo-escuro">
                    {item.pergunta}
                  </span>
                  <Plus
                    className="mt-0.5 size-6 shrink-0 text-petroleo transition-transform duration-200 group-open:rotate-45"
                    aria-hidden="true"
                  />
                </summary>
                <p className="max-w-prose pr-10 pb-6 text-lg text-texto-2">
                  <TextoInline texto={item.resposta} />
                </p>
              </details>
            </li>
          ))}
        </ul>
      </div>
    </Secao>
  )
}
