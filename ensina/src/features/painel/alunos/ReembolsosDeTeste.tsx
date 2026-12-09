import { useEffect, useId, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import {
  CHAVE_REEMBOLSOS,
  confirmarDevolucaoFicticia,
  consultarReembolso,
  lerReembolsos,
} from '@/features/aluno/compras-de-teste'
import { CHAVE_DOS_ENCONTROS_SIMULADOS } from '@/features/painel/agenda/encontros-simulados'
import { CHAVE_DOS_ALUNOS_SIMULADOS } from '@/features/painel/alunos/chave-simulada'
import { formatarDataHora } from '@/lib/datas'

const chave = (pedido: { aluno: string; pedido: string }) =>
  JSON.stringify([pedido.aluno, pedido.pedido])

export function ReembolsosDeTeste({
  alunoId,
  aoAlterar,
}: { alunoId?: string; aoAlterar?: () => void | Promise<void> } = {}) {
  const tituloId = useId()
  const [pedidos, setPedidos] = useState(() => lerReembolsos(window.localStorage))
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    const atualizar = (evento: StorageEvent) => {
      if (
        evento.key === CHAVE_REEMBOLSOS ||
        evento.key === CHAVE_DOS_ENCONTROS_SIMULADOS ||
        evento.key === CHAVE_DOS_ALUNOS_SIMULADOS
      )
        setPedidos(lerReembolsos(window.localStorage))
      if (evento.key === CHAVE_DOS_ALUNOS_SIMULADOS) void aoAlterar?.()
    }
    window.addEventListener('storage', atualizar)
    return () => window.removeEventListener('storage', atualizar)
  }, [aoAlterar])
  const visiveis = alunoId === undefined ? pedidos : pedidos.filter((p) => p.aluno === alunoId)
  if (alunoId === undefined && !visiveis.length) return null
  const grupos = [
    { titulo: 'Em aberto', lista: visiveis.filter((p) => p.status !== 'devolvido') },
    {
      titulo: 'Histórico concluído',
      lista: visiveis
        .filter((p) => p.status === 'devolvido')
        .sort((a, b) =>
          (b.devolvidoEm ?? b.solicitadoEm).localeCompare(a.devolvidoEm ?? a.solicitadoEm),
        ),
    },
  ]
  return (
    <section
      aria-labelledby={tituloId}
      className="mt-6 min-w-0 rounded-card border border-linha p-5"
    >
      <h2 id={tituloId} className="text-h3">
        Solicitações de reembolso
      </h2>
      <p className="mt-1 text-sm text-texto-2">
        Área de teste. Nenhuma devolução de dinheiro é feita por aqui.
      </p>
      {!visiveis.length && (
        <p className="mt-4 text-sm text-texto-2">Nenhuma solicitação de reembolso nesta ficha.</p>
      )}
      {grupos.map(
        ({ titulo, lista }) =>
          lista.length > 0 && (
            <div key={titulo} className="mt-5">
              <h3 className="text-sm font-semibold text-petroleo-escuro">{titulo}</h3>
              <ul className="mt-1 divide-y divide-linha">
                {lista.map((pedido) => {
                  const { aluno, compra, motivo } = consultarReembolso(window.localStorage, pedido)
                  const total = compra?.encontros_total
                  const formato =
                    total === 1
                      ? '1 encontro'
                      : total != null
                        ? `${total} encontros`
                        : 'Compra não localizada'
                  const devolvido = pedido.status === 'devolvido'
                  const emRevisao = pedido.status === 'em_revisao' || Boolean(motivo)
                  return (
                    <li key={chave(pedido)} className="py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="break-words font-semibold">
                            {alunoId === undefined && `${aluno || 'Conta não localizada'} · `}
                            {formato}
                          </p>
                          <p className="mt-1 break-words text-sm text-texto-2">
                            Pedido {pedido.pedido.slice(0, 8)} · Solicitado em{' '}
                            {formatarDataHora(pedido.solicitadoEm)}
                          </p>
                        </div>
                        <Badge role="status" tom={devolvido ? 'sucesso' : 'ambar'}>
                          {devolvido
                            ? 'Devolução fictícia confirmada'
                            : emRevisao
                              ? 'Em revisão manual'
                              : 'Solicitado'}
                        </Badge>
                      </div>
                      {devolvido && pedido.devolvidoEm && (
                        <p className="mt-2 text-sm text-texto-2">
                          Só este pacote foi cancelado, em {formatarDataHora(pedido.devolvidoEm)}.
                        </p>
                      )}
                      {emRevisao && !devolvido && (
                        <p className="mt-2 text-sm text-texto-2">
                          {motivo || 'Confira este caso com o aluno.'} Nenhum saldo ou agendamento
                          foi alterado.
                        </p>
                      )}
                      {!devolvido &&
                        !emRevisao &&
                        (selecionado === chave(pedido) ? (
                          <div className="mt-3 rounded-botao bg-campo p-4">
                            <p className="text-sm">
                              Confirmar a devolução fictícia de {formato} deste pedido? Só este
                              pacote será cancelado. Nenhum dinheiro será movimentado.
                            </p>
                            <div className="mt-2 flex flex-wrap gap-2">
                              <Button
                                onClick={() => {
                                  setErro(false)
                                  try {
                                    setPedidos(
                                      confirmarDevolucaoFicticia(
                                        window.localStorage,
                                        pedido.aluno,
                                        pedido.pedido,
                                      ),
                                    )
                                    setSelecionado(null)
                                    void aoAlterar?.()
                                  } catch {
                                    setErro(true)
                                  }
                                }}
                              >
                                Confirmar devolução fictícia
                              </Button>
                              <Button variante="texto" onClick={() => setSelecionado(null)}>
                                Voltar
                              </Button>
                            </div>
                            {erro && (
                              <p role="alert" className="mt-2 text-erro">
                                Não foi possível confirmar agora. Confira o pedido e tente
                                novamente.
                              </p>
                            )}
                          </div>
                        ) : (
                          <Button
                            variante="contorno"
                            className="mt-3"
                            onClick={() => {
                              setErro(false)
                              setSelecionado(chave(pedido))
                            }}
                          >
                            Simular devolução
                          </Button>
                        ))}
                    </li>
                  )
                })}
              </ul>
            </div>
          ),
      )}
    </section>
  )
}
