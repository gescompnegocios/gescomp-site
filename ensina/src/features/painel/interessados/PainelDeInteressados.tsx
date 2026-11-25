import { Download, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Sheet } from '@/components/ui/Modal'
import { Skeleton } from '@/components/ui/Skeleton'
import { PAINEL_SIMULADO } from './cliente'
import { baixarArquivoDeTexto } from './baixar'
import { gerarCsv, nomeDoArquivoCsv } from './csv'
import { FichaDoInteressado } from './FichaDoInteressado'
import { FiltrosDosInteressados } from './FiltrosDosInteressados'
import {
  FILTROS_PADRAO,
  consultarLeads,
  contarNaoVistos,
  temFiltroAtivo,
  type Filtros,
} from './filtros'
import { ListaDeInteressados } from './ListaDeInteressados'
import type { Lead } from './tipos'
import { useInteressados } from './useInteressados'

const PARAMETRO_DA_FICHA = 'ficha'

function EsqueletoDaLista() {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">Carregando os interessados...</span>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  )
}

function textoDoResumo(
  total: number,
  naLista: number,
  naoVistos: number,
  achadoPorCodigo: Lead | null,
) {
  if (achadoPorCodigo) {
    return `Mostrando só o código ${achadoPorCodigo.codigo}. Os filtros foram ignorados nesta busca.`
  }
  const partes = [`${naLista} ${naLista === 1 ? 'interessado na lista' : 'interessados na lista'}`]
  partes.push(naoVistos === 1 ? '1 ainda não visto' : `${naoVistos} ainda não vistos`)
  partes.push(`${total} no total`)
  return partes.join(' · ')
}

export function PainelDeInteressados() {
  const consulta = useInteressados()
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_PADRAO)
  const [params, setParams] = useSearchParams()

  const todos = consulta.data
  // Os dias do período contam a partir do momento da última atualização da lista.
  const agora = useMemo(() => new Date(consulta.dataUpdatedAt), [consulta.dataUpdatedAt])
  const resultado = useMemo(
    () => (todos ? consultarLeads(todos, filtros, agora) : null),
    [todos, filtros, agora],
  )

  const codigoDaFicha = params.get(PARAMETRO_DA_FICHA)
  const fichaAberta = useMemo(
    () => todos?.find((l) => l.codigo === codigoDaFicha) ?? null,
    [todos, codigoDaFicha],
  )

  function abrirFicha(lead: Lead) {
    setParams((atual) => {
      const novo = new URLSearchParams(atual)
      novo.set(PARAMETRO_DA_FICHA, lead.codigo)
      return novo
    })
  }

  function fecharFicha() {
    if (!params.has(PARAMETRO_DA_FICHA)) return
    setParams(
      (atual) => {
        const novo = new URLSearchParams(atual)
        novo.delete(PARAMETRO_DA_FICHA)
        return novo
      },
      { replace: true },
    )
  }

  function exportar() {
    if (!resultado || resultado.itens.length === 0) return
    baixarArquivoDeTexto(
      nomeDoArquivoCsv(new Date()),
      gerarCsv(resultado.itens),
      'text/csv;charset=utf-8',
    )
  }

  const mudarFiltros = (parcial: Partial<Filtros>) => setFiltros((f) => ({ ...f, ...parcial }))

  return (
    <div>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-h2">Interessados</h1>
          <p aria-live="polite" className="mt-1 text-sm text-texto-2">
            {todos && resultado
              ? textoDoResumo(
                  todos.length,
                  resultado.itens.length,
                  contarNaoVistos(todos),
                  resultado.achadoPorCodigo,
                )
              : 'Quem respondeu o funil de perguntas.'}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <Button
            variante="texto"
            onClick={() => void consulta.refetch()}
            carregando={consulta.isFetching && !consulta.isPending}
            disabled={consulta.isPending}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Atualizar</span>
          </Button>
          <Button
            variante="contorno"
            onClick={exportar}
            className="flex-1 sm:flex-none"
            disabled={!resultado || resultado.itens.length === 0}
          >
            <Download className="size-5" aria-hidden="true" />
            Exportar planilha{resultado ? ` (${resultado.itens.length})` : ''}
          </Button>
        </div>
      </header>

      {PAINEL_SIMULADO ? (
        <p className="mt-4 border-l-4 border-borda-campo pl-3 text-sm text-texto-2">
          <strong className="text-texto">Modo de demonstração:</strong> fichas fictícias, em
          memória. Nada é lido nem gravado no banco.
        </p>
      ) : null}

      <div className="mt-6">
        <FiltrosDosInteressados
          filtros={filtros}
          aoMudar={mudarFiltros}
          aoConfirmarBusca={() => {
            const unico = resultado?.itens.length === 1 ? resultado.itens[0] : undefined
            if (unico) abrirFicha(unico)
          }}
        />
      </div>

      <div className="mt-6">
        {consulta.isPending ? (
          <EsqueletoDaLista />
        ) : consulta.isError ? (
          <EmptyState
            titulo="Não foi possível carregar os interessados"
            descricao={consulta.error.message}
            acao={
              <Button variante="contorno" onClick={() => void consulta.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        ) : todos && todos.length === 0 ? (
          <EmptyState
            titulo="Ainda não há interessados"
            descricao="Quando alguém responder o funil de perguntas, a ficha aparece aqui."
          />
        ) : resultado && resultado.itens.length === 0 ? (
          <EmptyState
            titulo="Nenhum interessado com esses filtros"
            descricao={
              filtros.busca.trim()
                ? 'Confira o nome, o WhatsApp, o e-mail ou o código, ou tire os filtros para ampliar a busca.'
                : 'Mude os filtros para ver outras fichas.'
            }
            acao={
              temFiltroAtivo(filtros) ? (
                <Button
                  variante="contorno"
                  onClick={() => setFiltros({ ...FILTROS_PADRAO, ordem: filtros.ordem })}
                >
                  Limpar filtros
                </Button>
              ) : undefined
            }
          />
        ) : resultado ? (
          <ListaDeInteressados
            itens={resultado.itens}
            ordem={filtros.ordem}
            aoMudarOrdem={(ordem) => mudarFiltros({ ordem })}
            aoAbrir={abrirFicha}
          />
        ) : null}
      </div>

      <Sheet
        aberto={fichaAberta !== null}
        onFechar={fecharFicha}
        titulo={fichaAberta?.nome ?? 'Ficha'}
        lado="direita-larga"
      >
        {fichaAberta ? <FichaDoInteressado key={fichaAberta.id} lead={fichaAberta} /> : null}
      </Sheet>
    </div>
  )
}
