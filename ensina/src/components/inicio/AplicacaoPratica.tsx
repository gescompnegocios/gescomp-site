import { APLICACAO_PRATICA } from '@/config/pagina-inicial'
import { Secao } from './Secao'

export function AplicacaoPratica() {
  return (
    <Secao id="aplicacao-pratica">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-12">
        <h2 id="aplicacao-pratica-titulo" className="text-h2 lg:col-span-4">
          {APLICACAO_PRATICA.titulo}
        </h2>
        <ul className="list-disc space-y-4 pl-5 text-lg text-texto-2 marker:text-petroleo-vibrante sm:text-xl lg:col-span-8">
          {APLICACAO_PRATICA.itens.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </Secao>
  )
}
