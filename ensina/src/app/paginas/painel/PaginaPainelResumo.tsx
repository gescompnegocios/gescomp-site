import { ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type Ref } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { cn } from '@/lib/cn'
import { formatarDataHora } from '@/lib/datas'
import { AUTH_SIMULADA, carregarResumoSimulado } from '@/features/auth/cliente'
import { filas, type Fila, type ItemResumo, type Resumo } from '@/features/painel/resumo/dados'

async function carregar(): Promise<Resumo> {
  if (AUTH_SIMULADA) return carregarResumoSimulado()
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

/** Tela completa de cada lista (só onde já existe); o Resumo mostra apenas os primeiros registros. */
function telaCompleta(fila: Fila): { para: string; rotulo: string } | null {
  if (fila === 'interessados')
    return { para: '/painel/interessados?novos=1', rotulo: 'Ver em Interessados' }
  if (fila === 'ultimos')
    return { para: '/painel/interessados', rotulo: 'Ver todos os interessados' }
  if (fila === 'aguardando') return { para: '/painel/alunos', rotulo: 'Ver em Alunos' }
  if (['hoje', 'semana', 'proximos'].includes(fila))
    return { para: '/painel/agenda', rotulo: 'Abrir a agenda' }
  return null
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
  const tela = telaCompleta(fila)
  return (
    <section className="min-w-0 rounded-card border border-linha bg-superficie p-4 sm:p-6">
      <h2 className="text-h3" ref={tituloRef} tabIndex={tituloRef ? -1 : undefined}>
        {titulo}
      </h2>
      {itens.length ? (
        <ul className="mt-2 divide-y divide-linha">
          {itens.map((item) => {
            const link = destino(fila, item)
            return (
              <li key={item.id} className="min-w-0 py-3 break-words">
                {link ? (
                  <Link
                    to={link}
                    className="-my-2.5 block w-fit py-2.5 font-semibold text-petroleo hover:underline"
                  >
                    {item.titulo}
                  </Link>
                ) : (
                  <strong>{item.titulo}</strong>
                )}
                <p className="break-words text-sm text-texto-2">{item.descricao}</p>
                <div className="flex flex-wrap items-baseline gap-x-3 text-sm text-texto-2">
                  <time dateTime={item.quando}>{formatarDataHora(item.quando)}</time>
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
      {tela && (
        <Link
          to={tela.para}
          className="mt-1 -ml-2 inline-flex min-h-11 items-center gap-1 rounded-botao px-2 text-sm font-semibold text-petroleo hover:bg-agua"
        >
          {tela.rotulo}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </section>
  )
}

export function PaginaPainelResumo() {
  useTituloDaPagina('Resumo')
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
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-h2">Resumo</h1>
          <p className="mt-1 text-sm text-texto-2">
            {AUTH_SIMULADA ? 'Simulação com dados fictícios.' : 'Encontros, alunos e interessados.'}
          </p>
        </div>
      </header>
      {falhou && (
        <div className="rounded-botao border-l-4 border-erro bg-erro-fundo p-4 text-erro">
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
      {!dados && !falhou && <SkeletonTexto linhas={5} />}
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
                <span
                  className={cn(
                    'text-3xl leading-none font-bold tabular-nums',
                    !dados[chave]?.total && 'text-texto-2',
                  )}
                >
                  {dados[chave]?.total ?? 0}
                </span>
                <span
                  aria-hidden="true"
                  className="my-2 block h-0.5 w-10 rounded-full bg-petroleo-vibrante group-odd:bg-laranja"
                />
                <span className="text-sm font-semibold">
                  {titulo}
                  {/* Espaço sem quebra: a seta nunca fica sozinha na linha de baixo. */}
                  {' '}
                  <ChevronRight
                    className="inline size-4 align-text-bottom text-petroleo"
                    aria-hidden="true"
                  />
                </span>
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
