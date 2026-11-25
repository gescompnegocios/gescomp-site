import { IDENTIFICACAO } from '@/config/pagina-inicial'
import { Secao } from './Secao'

/** 2. Você se identifica? As dúvidas de quem acabou de se formar. */
export function Identificacao() {
  return (
    <Secao id="identificacao" tom="superficie">
      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-12">
        <h2 id="identificacao-titulo" className="text-h2 lg:col-span-5">
          {IDENTIFICACAO.titulo}
        </h2>
        <div className="lg:col-span-7">
          <ul className="border-t-2 border-petroleo-escuro">
            {IDENTIFICACAO.perguntas.map((pergunta) => (
              <li
                key={pergunta}
                className="border-b border-linha py-5 font-titulo text-[1.375rem] leading-snug font-semibold text-petroleo-escuro sm:text-2xl"
              >
                {pergunta}
              </li>
            ))}
          </ul>
          <p className="mt-10 max-w-prose text-lg sm:text-xl">
            <strong className="text-petroleo-escuro">{IDENTIFICACAO.fechamento}</strong>{' '}
            {IDENTIFICACAO.fechamentoDetalhe}
          </p>
        </div>
      </div>
    </Secao>
  )
}
