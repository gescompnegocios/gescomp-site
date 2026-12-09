import { Plus, Trash2, TriangleAlert, Undo2 } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/Button'
import { classesDoControle } from '@/components/ui/campo-classes'
import { cn } from '@/lib/cn'
import {
  avisoDeDuracao,
  idDeFaixaNova,
  ordenarFaixas,
  sugestaoDeNovaFaixa,
  type ErrosDaFaixa,
} from './disponibilidade'
import { DIAS_DA_SEMANA, type FaixaDeDisponibilidade } from './tipos'

type Props = {
  faixas: FaixaDeDisponibilidade[]
  erros: Map<string, ErrosDaFaixa>
  mostrarErros: boolean
  duracaoMinutos: number
  alterada: boolean
  salvando: boolean
  aoMudar: (faixas: FaixaDeDisponibilidade[]) => void
  aoSalvar: () => void
  aoDesfazer: () => void
}

/** Horários de atendimento de cada dia da semana: uma ou mais faixas, com início e fim. */
export function FaixasDaSemana({
  faixas,
  erros,
  mostrarErros,
  duracaoMinutos,
  alterada,
  salvando,
  aoMudar,
  aoSalvar,
  aoDesfazer,
}: Props) {
  const sequencia = useRef(0)
  // Quem tem o foco some da tela ao adicionar ou remover: o foco vai para o próximo ponto útil.
  const focoPendente = useRef<string | null>(null)
  useEffect(() => {
    if (!focoPendente.current) return
    document.getElementById(focoPendente.current)?.focus()
    focoPendente.current = null
  }, [faixas])

  function adicionar(dia: number) {
    sequencia.current += 1
    const sugestao = sugestaoDeNovaFaixa(faixas.filter((f) => f.dia_semana === dia))
    const id = idDeFaixaNova(sequencia.current)
    focoPendente.current = `${id}-ini`
    aoMudar(ordenarFaixas([...faixas, { id, dia_semana: dia, ...sugestao }]))
  }

  function remover(id: string, dia: number) {
    focoPendente.current = `adicionar-faixa-${dia}`
    aoMudar(faixas.filter((f) => f.id !== id))
  }

  const alterar = (id: string, campo: 'hora_inicio' | 'hora_fim', valor: string) =>
    aoMudar(faixas.map((f) => (f.id === id ? { ...f, [campo]: valor } : f)))

  return (
    <div>
      <div className="border-y border-linha">
        {DIAS_DA_SEMANA.map((dia) => {
          const doDia = ordenarFaixas(faixas.filter((f) => f.dia_semana === dia.numero))
          const tituloId = `dia-${dia.numero}`
          return (
            <section
              key={dia.numero}
              aria-labelledby={tituloId}
              className="grid gap-3 border-b border-linha py-4 last:border-b-0 md:grid-cols-[11rem_1fr] md:gap-6"
            >
              <h3
                id={tituloId}
                className="font-titulo text-lg font-bold text-petroleo-escuro md:pt-3"
              >
                {dia.nome}
              </h3>
              <div className="min-w-0">
                {doDia.length === 0 ? (
                  <p className="text-texto-2 md:pt-3">Sem atendimento neste dia.</p>
                ) : (
                  <ul className="flex flex-col gap-4">
                    {doDia.map((faixa, i) => {
                      const e = mostrarErros ? erros.get(faixa.id) : undefined
                      const aviso = avisoDeDuracao(faixa, duracaoMinutos)
                      const nome = `faixa ${i + 1} de ${dia.nome.toLowerCase()}`
                      return (
                        <li
                          key={faixa.id}
                          className="grid grid-cols-[1fr_1fr_auto] items-end gap-x-2 gap-y-1.5"
                        >
                          <div>
                            <label
                              htmlFor={`${faixa.id}-ini`}
                              className="mb-1 block text-sm font-semibold text-texto-2"
                            >
                              <span aria-hidden="true">Início</span>
                              <span className="sr-only">Início da {nome}</span>
                            </label>
                            <input
                              id={`${faixa.id}-ini`}
                              type="time"
                              step={900}
                              value={faixa.hora_inicio}
                              onChange={(ev) => alterar(faixa.id, 'hora_inicio', ev.target.value)}
                              aria-invalid={e?.inicio || e?.geral ? true : undefined}
                              aria-describedby={e ? `${faixa.id}-erro` : undefined}
                              className={classesDoControle}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`${faixa.id}-fim`}
                              className="mb-1 block text-sm font-semibold text-texto-2"
                            >
                              <span aria-hidden="true">Fim</span>
                              <span className="sr-only">Fim da {nome}</span>
                            </label>
                            <input
                              id={`${faixa.id}-fim`}
                              type="time"
                              step={900}
                              value={faixa.hora_fim}
                              onChange={(ev) => alterar(faixa.id, 'hora_fim', ev.target.value)}
                              aria-invalid={e?.fim || e?.geral ? true : undefined}
                              aria-describedby={e ? `${faixa.id}-erro` : undefined}
                              className={classesDoControle}
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => remover(faixa.id, dia.numero)}
                            aria-label={`Remover ${nome}`}
                            className="inline-flex size-12 items-center justify-center rounded-botao text-texto-2 hover:bg-erro-fundo hover:text-erro"
                          >
                            <Trash2 className="size-5" aria-hidden="true" />
                          </button>
                          {e ? (
                            <p
                              id={`${faixa.id}-erro`}
                              role="alert"
                              className="col-span-3 text-sm font-semibold text-erro"
                            >
                              {[e.inicio, e.fim, e.geral].filter(Boolean).join(' ')}
                            </p>
                          ) : aviso ? (
                            <p className="col-span-3 flex items-start gap-2 text-sm text-texto-2">
                              <TriangleAlert
                                className="mt-0.5 size-4 shrink-0 text-petroleo"
                                aria-hidden="true"
                              />
                              {aviso}
                            </p>
                          ) : null}
                        </li>
                      )
                    })}
                  </ul>
                )}
                <Button
                  id={`adicionar-faixa-${dia.numero}`}
                  variante="texto"
                  className={cn('-ml-3 mt-1', doDia.length === 0 && 'md:-mt-0.5')}
                  onClick={() => adicionar(dia.numero)}
                  aria-label={`${doDia.length === 0 ? 'Adicionar horário' : 'Adicionar outra faixa'} na ${dia.nome.toLowerCase()}`}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  {doDia.length === 0 ? 'Adicionar horário' : 'Adicionar outra faixa'}
                </Button>
              </div>
            </section>
          )
        })}
      </div>

      {/* Com alterações pendentes, a barra acompanha a rolagem: salvar não exige voltar ao fim da lista. */}
      <div
        className={cn(
          'mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 py-3 sm:gap-x-3',
          alterada && 'sticky bottom-0 z-10 border-t border-linha bg-superficie',
        )}
      >
        <Button onClick={aoSalvar} carregando={salvando} disabled={!alterada}>
          Salvar horários
        </Button>
        {alterada ? (
          <Button variante="texto" onClick={aoDesfazer} disabled={salvando}>
            <Undo2 className="size-4" aria-hidden="true" />
            Desfazer alterações
          </Button>
        ) : null}
        {alterada && (
          <p role="status" className="text-sm text-texto-2 max-sm:sr-only">
            Há alterações que ainda não foram salvas.
          </p>
        )}
      </div>
    </div>
  )
}
