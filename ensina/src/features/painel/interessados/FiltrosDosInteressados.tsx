import { ChevronDown } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { TEMAS } from '@/config/funil'
import { cn } from '@/lib/cn'
import {
  FILTROS_PADRAO,
  FILTRO_DE_TEMA_OUTRO,
  temFiltroAtivo,
  type FiltroDePeriodo,
  type FiltroDeQualificado,
  type FiltroDeStatus,
  type Filtros,
  type Ordem,
} from './filtros'
import { ROTULO_DO_STATUS } from './status'

type Props = {
  filtros: Filtros
  aoMudar: (parcial: Partial<Filtros>) => void
  /** Enter na busca (abre a ficha se a lista tiver um só resultado). */
  aoConfirmarBusca: () => void
}

const STATUS: ReadonlyArray<{ valor: FiltroDeStatus; rotulo: string }> = [
  { valor: 'ativos', rotulo: 'Novos e em conversa' },
  { valor: 'todos', rotulo: 'Todos os status' },
  { valor: 'novo', rotulo: ROTULO_DO_STATUS.novo },
  { valor: 'em_conversa', rotulo: ROTULO_DO_STATUS.em_conversa },
  { valor: 'nao_qualificado', rotulo: ROTULO_DO_STATUS.nao_qualificado },
  { valor: 'convite_enviado', rotulo: ROTULO_DO_STATUS.convite_enviado },
  { valor: 'cadastrado', rotulo: ROTULO_DO_STATUS.cadastrado },
  { valor: 'perdido', rotulo: ROTULO_DO_STATUS.perdido },
]

const PERIODOS: ReadonlyArray<{ valor: FiltroDePeriodo; rotulo: string }> = [
  { valor: 'todos', rotulo: 'Todo o período' },
  { valor: 'hoje', rotulo: 'Hoje' },
  { valor: '7dias', rotulo: 'Últimos 7 dias' },
  { valor: '30dias', rotulo: 'Últimos 30 dias' },
]

const ORDENS: ReadonlyArray<{ valor: Ordem; rotulo: string }> = [
  { valor: 'recentes', rotulo: 'Mais recentes' },
  { valor: 'antigos', rotulo: 'Mais antigas' },
  { valor: 'pontos_desc', rotulo: 'Maior pontuação' },
  { valor: 'pontos_asc', rotulo: 'Menor pontuação' },
]

/** Resumo curto dos filtros ativos, mostrado no botão que abre o painel no celular. */
function resumoDosFiltros(f: Filtros): string {
  const partes: string[] = []
  partes.push(STATUS.find((s) => s.valor === f.status)?.rotulo ?? 'Status')
  if (f.qualificado !== 'todos')
    partes.push(f.qualificado === 'sim' ? 'qualificados' : 'não qualificados')
  if (f.tema !== 'todos') {
    partes.push(
      f.tema === FILTRO_DE_TEMA_OUTRO
        ? 'Outro assunto'
        : (TEMAS.find((t) => t.id === f.tema)?.rotulo ?? 'tema'),
    )
  }
  if (f.periodo !== 'todos') partes.push(PERIODOS.find((p) => p.valor === f.periodo)?.rotulo ?? '')
  if (f.soNaoVistos) partes.push('só não vistos')
  return partes.join(' · ')
}

export function FiltrosDosInteressados({ filtros, aoMudar, aoConfirmarBusca }: Props) {
  const idDoPainel = useId()
  const [abertoNoCelular, setAbertoNoCelular] = useState(false)

  function aoDigitar(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault()
      aoConfirmarBusca()
    }
  }

  return (
    <form role="search" aria-label="Filtrar interessados" onSubmit={(e) => e.preventDefault()}>
      <Input
        rotulo="Buscar"
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        ajuda="Pelo nome, WhatsApp, e-mail ou código (GE-4F7K, ge 4f7k ou só 4f7k)."
        placeholder="Ex.: Maria ou GE-4F7K"
        value={filtros.busca}
        onChange={(e) => aoMudar({ busca: e.target.value })}
        onKeyDown={aoDigitar}
      />

      <button
        type="button"
        onClick={() => setAbertoNoCelular((v) => !v)}
        aria-expanded={abertoNoCelular}
        aria-controls={idDoPainel}
        className="mt-3 flex min-h-12 w-full items-center justify-between gap-3 rounded-botao border border-borda-campo bg-superficie px-4 text-left md:hidden"
      >
        <span className="min-w-0">
          <span className="block font-semibold">Filtros e ordem</span>
          <span className="block truncate text-sm text-texto-2">{resumoDosFiltros(filtros)}</span>
        </span>
        <ChevronDown
          className={cn('size-5 shrink-0 transition-transform', abertoNoCelular && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      <div
        id={idDoPainel}
        className={cn(
          'mt-4 grid-cols-1 gap-4 sm:grid-cols-2 md:grid md:grid-cols-3 xl:grid-cols-[1.4fr_1fr_1.3fr_1fr_1.4fr]',
          abertoNoCelular ? 'grid' : 'hidden',
        )}
      >
        <Select
          rotulo="Status"
          value={filtros.status}
          onChange={(e) => aoMudar({ status: e.target.value as FiltroDeStatus })}
        >
          {STATUS.map((s) => (
            <option key={s.valor} value={s.valor}>
              {s.rotulo}
            </option>
          ))}
        </Select>
        <Select
          rotulo="Qualificado"
          value={filtros.qualificado}
          onChange={(e) => aoMudar({ qualificado: e.target.value as FiltroDeQualificado })}
        >
          <option value="todos">Todos</option>
          <option value="sim">Sim</option>
          <option value="nao">Não</option>
        </Select>
        <Select
          rotulo="Tema"
          value={filtros.tema}
          onChange={(e) => aoMudar({ tema: e.target.value })}
        >
          <option value="todos">Todos os temas</option>
          {TEMAS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.rotulo}
            </option>
          ))}
          <option value={FILTRO_DE_TEMA_OUTRO}>Outro assunto</option>
        </Select>
        <Select
          rotulo="Período"
          value={filtros.periodo}
          onChange={(e) => aoMudar({ periodo: e.target.value as FiltroDePeriodo })}
        >
          {PERIODOS.map((p) => (
            <option key={p.valor} value={p.valor}>
              {p.rotulo}
            </option>
          ))}
        </Select>
        <Select
          rotulo="Ordenar por"
          value={filtros.ordem}
          onChange={(e) => aoMudar({ ordem: e.target.value as Ordem })}
        >
          {ORDENS.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.rotulo}
            </option>
          ))}
        </Select>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 sm:col-span-2 md:col-span-3 xl:col-span-5">
          <Checkbox
            rotulo="Mostrar só os que ainda não vi"
            checked={filtros.soNaoVistos}
            onChange={(e) => aoMudar({ soNaoVistos: e.target.checked })}
          />
          {temFiltroAtivo(filtros) ? (
            <Button
              variante="texto"
              onClick={() => aoMudar({ ...FILTROS_PADRAO, ordem: filtros.ordem })}
            >
              Limpar filtros
            </Button>
          ) : null}
        </div>
      </div>
    </form>
  )
}
