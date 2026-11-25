import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  bloqueioPodeSerRemovido,
  descreverPeriodo,
  hojeEmBrasilia,
  montarBloqueio,
  MOTIVO_MAXIMO,
  ordenarBloqueios,
  situacaoDoBloqueio,
  type CamposDoBloqueio,
  type ErrosDoBloqueio,
} from './bloqueios'
import { useAgora, useBloqueios, useCriarBloqueio, useRemoverBloqueio } from './hooks'
import type { Bloqueio } from './tipos'

const CAMPOS_VAZIOS: CamposDoBloqueio = {
  dataInicio: '',
  horaInicio: '',
  dataFim: '',
  horaFim: '',
  diaInteiro: false,
  motivo: '',
}

function LinhaDoBloqueio({
  bloqueio,
  agora,
  confirmando,
  removendo,
  aoPedirRemocao,
  aoCancelar,
  aoConfirmar,
}: {
  bloqueio: Bloqueio
  agora: Date
  confirmando: boolean
  removendo: boolean
  aoPedirRemocao: () => void
  aoCancelar: () => void
  aoConfirmar: () => void
}) {
  const situacao = situacaoDoBloqueio(bloqueio, agora)
  const periodo = descreverPeriodo(bloqueio)
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="min-w-0">
        <p className={situacao === 'passado' ? 'font-semibold text-texto-2' : 'font-semibold'}>
          {periodo}
          {situacao === 'em_andamento' ? (
            <Badge tom="petroleo" className="ml-2 align-middle">
              Em andamento
            </Badge>
          ) : null}
          {situacao === 'passado' ? <Badge className="ml-2 align-middle">Já passou</Badge> : null}
        </p>
        <p className="text-sm text-texto-2">{bloqueio.motivo ?? 'Sem motivo informado'}</p>
      </div>
      {bloqueioPodeSerRemovido(bloqueio, agora) ? (
        confirmando ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button variante="perigo" onClick={aoConfirmar} carregando={removendo}>
              Remover mesmo
            </Button>
            <Button variante="texto" onClick={aoCancelar} disabled={removendo}>
              Cancelar
            </Button>
          </div>
        ) : (
          <Button
            variante="contorno"
            onClick={aoPedirRemocao}
            aria-label={`Remover o bloqueio de ${periodo}`}
          >
            Remover
          </Button>
        )
      ) : null}
    </li>
  )
}

/** Lista de bloqueios (folga, feriado, compromisso) e o formulário para criar novos. */
export function BloqueiosDaAgenda() {
  const consulta = useBloqueios()
  const criar = useCriarBloqueio()
  const remover = useRemoverBloqueio()
  const agora = useAgora()

  const [formularioAberto, setFormularioAberto] = useState(false)
  const [campos, setCampos] = useState<CamposDoBloqueio>(CAMPOS_VAZIOS)
  const [erros, setErros] = useState<ErrosDoBloqueio>({})
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null)

  const ordenados = useMemo(
    () => (consulta.data ? ordenarBloqueios(consulta.data, agora) : []),
    [consulta.data, agora],
  )
  const vigentes = ordenados.filter((b) => situacaoDoBloqueio(b, agora) !== 'passado')
  const passados = ordenados.filter((b) => situacaoDoBloqueio(b, agora) === 'passado')

  function mudar(parcial: Partial<CamposDoBloqueio>) {
    setCampos((atual) => ({ ...atual, ...parcial }))
  }

  function mudarDataInicio(valor: string) {
    // Ajuda: o fim acompanha o início enquanto não houver um fim depois dele.
    setCampos((atual) => ({
      ...atual,
      dataInicio: valor,
      dataFim: atual.dataFim === '' || atual.dataFim < valor ? valor : atual.dataFim,
    }))
  }

  function fecharFormulario() {
    setFormularioAberto(false)
    setCampos(CAMPOS_VAZIOS)
    setErros({})
  }

  function enviar() {
    const resultado = montarBloqueio(campos, new Date())
    if (!resultado.ok) {
      setErros(resultado.erros)
      return
    }
    setErros({})
    criar.mutate(resultado.valor, { onSuccess: fecharFormulario })
  }

  const hoje = hojeEmBrasilia(agora)

  return (
    <div>
      {!formularioAberto ? (
        <Button variante="contorno" onClick={() => setFormularioAberto(true)}>
          <Plus className="size-5" aria-hidden="true" />
          Adicionar bloqueio
        </Button>
      ) : (
        <form
          noValidate
          aria-label="Novo bloqueio"
          onSubmit={(ev) => {
            ev.preventDefault()
            enviar()
          }}
          className="max-w-xl border-l-4 border-petroleo-vibrante bg-superficie py-1 pl-4"
        >
          <h3 className="font-titulo text-lg font-bold text-petroleo-escuro">Novo bloqueio</h3>
          <div className="mt-4 flex flex-col gap-4">
            <div className="grid grid-cols-1 items-start min-[26rem]:grid-cols-[minmax(0,1fr)_9rem] gap-x-3 gap-y-4">
              <Input
                type="date"
                rotulo="Data de início"
                min={hoje}
                value={campos.dataInicio}
                erro={erros.dataInicio}
                onChange={(ev) => mudarDataInicio(ev.target.value)}
              />
              {!campos.diaInteiro ? (
                <Input
                  type="time"
                  rotulo="Hora de início"
                  value={campos.horaInicio}
                  erro={erros.horaInicio}
                  onChange={(ev) => mudar({ horaInicio: ev.target.value })}
                />
              ) : null}
              <Input
                type="date"
                rotulo="Data de fim"
                min={campos.dataInicio || hoje}
                value={campos.dataFim}
                erro={erros.dataFim}
                onChange={(ev) => mudar({ dataFim: ev.target.value })}
              />
              {!campos.diaInteiro ? (
                <Input
                  type="time"
                  rotulo="Hora de fim"
                  value={campos.horaFim}
                  erro={erros.horaFim}
                  onChange={(ev) => mudar({ horaFim: ev.target.value })}
                />
              ) : null}
            </div>
            <Checkbox
              rotulo="Dia inteiro (da meia-noite à meia-noite)"
              checked={campos.diaInteiro}
              onChange={(ev) => mudar({ diaInteiro: ev.target.checked })}
            />
            <Input
              rotulo="Motivo (opcional)"
              ajuda="Folga, feriado, compromisso... Só você vê."
              maxLength={MOTIVO_MAXIMO + 20}
              autoComplete="off"
              value={campos.motivo}
              erro={erros.motivo}
              onChange={(ev) => mudar({ motivo: ev.target.value })}
            />
            {erros.geral ? (
              <p role="alert" className="text-sm font-semibold text-erro">
                {erros.geral}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" carregando={criar.isPending}>
                Adicionar bloqueio
              </Button>
              <Button variante="texto" onClick={fecharFormulario} disabled={criar.isPending}>
                Cancelar
              </Button>
            </div>
          </div>
        </form>
      )}

      <div className="mt-6">
        {consulta.isPending ? (
          <div role="status" aria-live="polite" className="space-y-3">
            <span className="sr-only">Carregando os bloqueios...</span>
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : consulta.isError ? (
          <EmptyState
            titulo="Não foi possível carregar os bloqueios"
            descricao={consulta.error.message}
            acao={
              <Button variante="contorno" onClick={() => void consulta.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        ) : vigentes.length === 0 && passados.length === 0 ? (
          <p className="max-w-prose text-texto-2">
            Nenhum bloqueio. Use o botão acima para tirar folgas, feriados e compromissos da agenda.
          </p>
        ) : (
          <>
            {vigentes.length === 0 ? (
              <p className="max-w-prose text-texto-2">Nenhum bloqueio ativo ou futuro.</p>
            ) : (
              <ul className="divide-y divide-linha border-y border-linha">
                {vigentes.map((b) => (
                  <LinhaDoBloqueio
                    key={b.id}
                    bloqueio={b}
                    agora={agora}
                    confirmando={confirmandoId === b.id}
                    removendo={remover.isPending && remover.variables === b.id}
                    aoPedirRemocao={() => setConfirmandoId(b.id)}
                    aoCancelar={() => setConfirmandoId(null)}
                    aoConfirmar={() =>
                      remover.mutate(b.id, { onSettled: () => setConfirmandoId(null) })
                    }
                  />
                ))}
              </ul>
            )}
            {passados.length > 0 ? (
              <details className="mt-4">
                <summary className="min-h-12 cursor-pointer py-3 font-semibold text-petroleo">
                  Bloqueios que já passaram ({passados.length})
                </summary>
                <p className="mb-1 text-sm text-texto-2">
                  Ficam só para consulta: bloqueios passados não podem ser alterados.
                </p>
                <ul className="divide-y divide-linha border-y border-linha">
                  {passados.map((b) => (
                    <LinhaDoBloqueio
                      key={b.id}
                      bloqueio={b}
                      agora={agora}
                      confirmando={false}
                      removendo={false}
                      aoPedirRemocao={() => undefined}
                      aoCancelar={() => undefined}
                      aoConfirmar={() => undefined}
                    />
                  ))}
                </ul>
              </details>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
