import { useEffect, useRef, useState, type Ref } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { AUTH_SIMULADA } from '@/features/auth/cliente'
import { filas, type Fila, type ItemResumo, type Resumo } from '@/features/painel/resumo/dados'

const dataHora = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  dateStyle: 'short',
  timeStyle: 'short',
})

async function carregar(): Promise<Resumo> {
  if (AUTH_SIMULADA) return (await import('@/features/painel/resumo/simulado')).resumoSimulado()
  const { obterSupabase } = await import('@/lib/supabase')
  const { data, error } = await obterSupabase().rpc('resumo_painel')
  if (error || !data || typeof data !== 'object' || Array.isArray(data)) throw new Error()
  return data as Resumo
}

function destino(fila: Fila, item: ItemResumo): string | null {
  if (fila === 'interessados' || fila === 'ultimos')
    return '/painel/interessados?ficha=' + encodeURIComponent(item.id)
  if (item.alunoId) return '/painel/alunos/' + encodeURIComponent(item.alunoId)
  return ['hoje', 'semana', 'proximos'].includes(fila) ? '/painel/agenda' : null
}

function Lista({
  fila,
  titulo,
  itens,
  total,
  tituloRef,
}: {
  fila: Fila
  titulo: string
  itens: ItemResumo[]
  total: number
  tituloRef?: Ref<HTMLHeadingElement>
}) {
  return (
    <section className="rounded-card border border-linha bg-superficie p-4 sm:p-6">
      <h2 className="text-h3" ref={tituloRef} tabIndex={tituloRef ? -1 : undefined}>
        {titulo}
      </h2>
      {itens.length ? (
        <ul className="mt-2 divide-y divide-linha">
          {itens.map((item) => {
            const link = destino(fila, item)
            return (
              <li key={item.id} className="py-3">
                {link ? (
                  <Link to={link} className="font-semibold text-petroleo hover:underline">
                    {item.titulo}
                  </Link>
                ) : (
                  <strong>{item.titulo}</strong>
                )}
                <p className="break-words text-sm text-texto-2">{item.descricao}</p>
                <div className="flex flex-wrap items-baseline gap-x-3 text-sm text-texto-2">
                  <time dateTime={item.quando}>{dataHora.format(new Date(item.quando))}</time>
                  {item.alerta && (
                    <span className="font-semibold text-erro">Aguardando há mais de 5 dias</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-texto-2">Nenhum registro nesta lista.</p>
      )}
      {total > itens.length && (
        <p className="mt-3 text-sm text-texto-2">
          Mostrando {itens.length} de {total} registros.
        </p>
      )}
    </section>
  )
}

export function PaginaPainelResumo() {
  const [params] = useSearchParams()
  const tituloRef = useRef<HTMLHeadingElement>(null)
  const selecionada = filas.find(([chave]) => chave === params.get('fila'))
  const [dados, setDados] = useState<Resumo>()
  const [falhou, setFalhou] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativa = true
    carregar().then(
      (resumo) => {
        if (ativa) setDados(resumo)
      },
      () => {
        if (ativa) setFalhou(true)
      },
    )
    return () => {
      ativa = false
    }
  }, [tentativa])

  useEffect(() => {
    if (selecionada && dados) tituloRef.current?.focus()
  }, [selecionada, dados])

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-h1">Resumo</h1>
        <div aria-hidden="true" className="mt-3 h-1 w-12 rounded-full bg-laranja" />
        {AUTH_SIMULADA && (
          <p className="mt-1 text-sm text-texto-2">Simulação com dados fictícios.</p>
        )}
      </header>
      {falhou && (
        <div className="rounded-card border border-linha bg-superficie p-4">
          <p role="alert">Não foi possível carregar o resumo.</p>
          <Button
            variante="contorno"
            className="mt-3"
            onClick={() => {
              setFalhou(false)
              setTentativa((n) => n + 1)
            }}
          >
            Tentar novamente
          </Button>
        </div>
      )}
      {!dados && !falhou && <p role="status">Carregando resumo…</p>}
      {dados && (
        <>
          <nav
            aria-label="Filtros do resumo"
            className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2 border-y border-linha py-3 sm:gap-x-6 xl:grid-cols-3"
          >
            {filas.map(([chave, titulo]) => (
              <Link
                key={chave}
                to={'?fila=' + chave}
                aria-current={selecionada?.[0] === chave ? 'page' : undefined}
                className="group flex min-h-[5.5rem] min-w-0 flex-col justify-start rounded-sm px-2 py-3 text-petroleo-escuro hover:bg-agua aria-[current=page]:bg-agua sm:px-3"
              >
                <span className="text-3xl leading-none font-bold tabular-nums">
                  {dados[chave]?.total ?? 0}
                </span>
                <span
                  aria-hidden="true"
                  className="my-2 block h-0.5 w-10 rounded-full bg-petroleo-vibrante group-odd:bg-laranja"
                />
                <span className="text-sm font-semibold">{titulo}</span>
                {chave === 'aguardando' && dados.aguardando?.itens.some((item) => item.alerta) && (
                  <span className="text-sm text-erro">Há alunos aguardando há mais de 5 dias</span>
                )}
              </Link>
            ))}
          </nav>
          {selecionada ? (
            <div className="space-y-3">
              <Link
                to="/painel"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-petroleo underline"
              >
                Voltar à visão geral
              </Link>
              <Lista
                tituloRef={tituloRef}
                fila={selecionada[0]}
                titulo={selecionada[1]}
                itens={dados[selecionada[0]]?.itens ?? []}
                total={dados[selecionada[0]]?.total ?? 0}
              />
            </div>
          ) : (
            <div className="grid items-start gap-4 rounded-card bg-agua p-3 sm:p-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <Lista
                fila="proximos"
                titulo="Próximos encontros"
                itens={dados.proximos?.itens.slice(0, 7) ?? []}
                total={dados.proximos?.total ?? 0}
              />
              <Lista
                fila="ultimos"
                titulo="Últimos interessados"
                itens={dados.ultimos?.itens.slice(0, 7) ?? []}
                total={dados.ultimos?.total ?? 0}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
