import { O_QUE_MUDA } from '@/config/pagina-inicial'
import { Secao } from './Secao'

/** 4. O que muda aqui: não é videoaula nem PDF pronto. Faixa escura, só com texto. */
export function OQueMuda() {
  const [primeira, segunda] = O_QUE_MUDA.titulo
  return (
    <Secao id="o-que-muda" tom="escuro">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-12 lg:items-end">
        <h2
          id="o-que-muda-titulo"
          className="font-titulo text-[clamp(2.125rem,5.2vw,3.75rem)] leading-[1.2] font-extrabold tracking-tight text-white lg:col-span-7"
        >
          <span className="block">{primeira}</span>{' '}
          <span className="block text-ambar">{segunda}</span>
        </h2>
        <div className="space-y-5 text-lg text-nuvem sm:text-xl lg:col-span-5">
          {O_QUE_MUDA.texto.map((paragrafo) => (
            <p key={paragrafo}>{paragrafo}</p>
          ))}
        </div>
      </div>
    </Secao>
  )
}
