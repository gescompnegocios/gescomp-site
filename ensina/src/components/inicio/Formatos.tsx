import {
  FORMATOS_TEXTOS,
  ABERTURA,
  descricaoDoFormato,
  type FormatoDeMentoria,
} from '@/config/pagina-inicial'
import { cn } from '@/lib/cn'
import { atribuicaoGuardada } from '@/lib/atribuicao'
import { BotaoDoFunil } from './BotaoDoFunil'
import { Secao } from './Secao'

const moeda = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

/** 7. Formatos e investimento: uma linha por formato, com o valor em destaque. */
export function Formatos({ formatos }: { formatos: readonly FormatoDeMentoria[] }) {
  const checkoutLocal = import.meta.env.DEV && import.meta.env.VITE_CHECKOUT_LOCAL === 'true'
  const origem = checkoutLocal && typeof window !== 'undefined'
    ? atribuicaoGuardada(window.sessionStorage)
    : {}
  return (
    <Secao id="formatos" tom="superficie">
      <h2 id="formatos-titulo" className="text-h2 max-w-3xl">
        {FORMATOS_TEXTOS.titulo}
      </h2>

      {formatos.length === 0 ? (
        <p className="mt-6 text-texto-2">Nenhum formato disponível no momento.</p>
      ) : (
        <ul className="mt-12 border-t-2 border-petroleo-escuro">
          {formatos.map((formato) => (
            <li
              key={formato.encontros}
              className={cn(
                'grid gap-x-8 gap-y-3 border-b border-linha py-8 sm:grid-cols-12 sm:items-baseline',
                formato.destaque &&
                  '-mx-4 border-l-4 border-l-laranja bg-agua px-[calc(1rem-4px)] sm:-mx-6 sm:px-[calc(1.5rem-4px)]',
              )}
            >
              <div className="sm:col-span-6">
                {formato.destaque ? (
                  <p className="mb-1 text-sm font-bold tracking-[0.08em] text-petroleo-escuro uppercase">
                    {formato.destaque}
                  </p>
                ) : null}
                <h3 className="font-titulo text-2xl font-bold text-petroleo-escuro">
                  {formato.nome}
                </h3>
                <p className="mt-1 text-lg text-texto-2">{descricaoDoFormato(formato)}</p>
              </div>
              <p className="text-texto-2 sm:col-span-3 sm:text-right">
                {moeda.format(formato.valor / formato.encontros)} por encontro
              </p>
              <p className="font-titulo text-5xl leading-none font-extrabold text-petroleo-escuro tabular-nums sm:col-span-3 sm:text-right">
                {moeda.format(formato.valor)}
              </p>
              {checkoutLocal && formato.valor > 0 && (
                <form action="/compra/iniciar" method="post" className="sm:col-span-12 sm:text-right">
                  <input type="hidden" name="formato" value={formato.encontros} />
                  {Object.entries(origem)
                    .filter(([chave]) => chave.startsWith('utm_'))
                    .map(([chave, valor]) => <input key={chave} type="hidden" name={chave} value={valor} />)}
                  <button
                    type="submit"
                    className="min-h-11 rounded-lg bg-petroleo-escuro px-4 py-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    Simular compra · {formato.nome}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 grid gap-x-16 gap-y-8 lg:grid-cols-12">
        <div className="max-w-prose space-y-2 text-texto-2 lg:col-span-7">
          <p>
            <strong className="text-texto">{FORMATOS_TEXTOS.cobranca}</strong>
          </p>
          <p>{FORMATOS_TEXTOS.escopo}</p>
          <p>{FORMATOS_TEXTOS.pagamento}</p>
        </div>
        <div className="lg:col-span-5 lg:text-right">
          <BotaoDoFunil>{ABERTURA.botao}</BotaoDoFunil>
        </div>
      </div>
    </Secao>
  )
}
