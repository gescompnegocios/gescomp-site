import { COMO_FUNCIONA } from '@/config/pagina-inicial'
import { Secao } from './Secao'

/** 3. Como funciona, em quatro passos. */
export function ComoFunciona() {
  return (
    <Secao id="como-funciona" tom="chao">
      <h2 id="como-funciona-titulo" className="text-h2">
        {COMO_FUNCIONA.titulo}
      </h2>
      <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
        {COMO_FUNCIONA.passos.map((passo, i) => (
          <li key={passo.titulo} className="border-t-2 border-petroleo-escuro pt-5">
            <span
              aria-hidden="true"
              className="block font-titulo text-5xl leading-none font-extrabold text-petroleo-vibrante tabular-nums"
            >
              {String(i + 1).padStart(2, '0')}
            </span>
            <h3 className="mt-5 text-h3">{passo.titulo}</h3>
            <p className="mt-2 text-texto-2">{passo.texto}</p>
          </li>
        ))}
      </ol>
    </Secao>
  )
}
