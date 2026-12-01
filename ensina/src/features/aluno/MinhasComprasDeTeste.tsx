import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { BotaoWhatsAppDaGabriela } from '@/features/contato/BotaoWhatsAppDaGabriela'
import { formatarData } from '@/lib/datas'
import {
  CHAVE_REEMBOLSOS,
  lerReembolsos,
  noPrazoParaSolicitar,
  solicitarReembolso,
} from './compras-de-teste'

export type Compra = {
  id: string
  encontros_total: number
  pago_em?: string | null
  valor?: number
  status?: string
}
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dataPaga = (data: string) =>
  formatarData(/^\d{4}-\d{2}-\d{2}$/.test(data) ? data + 'T12:00:00-03:00' : data)

export function MinhasComprasDeTeste({ aluno, compras }: { aluno: string; compras: Compra[] }) {
  const [pedidos, setPedidos] = useState(() => lerReembolsos(window.localStorage))
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    function sincronizar(e: StorageEvent) {
      if (e.key === CHAVE_REEMBOLSOS) setPedidos(lerReembolsos(window.localStorage))
    }
    window.addEventListener('storage', sincronizar)
    return () => window.removeEventListener('storage', sincronizar)
  }, [])
  if (!compras.length) return null

  return (
    <section aria-labelledby="minhas-compras" className="rounded-card border border-linha p-5">
      <h2 id="minhas-compras" className="text-h3">
        Minhas compras
      </h2>
      <div className="mt-3 divide-y divide-linha">
        {compras.map((compra) => {
          const pedido = pedidos.find((p) => p.aluno === aluno && p.pedido === compra.id)
          const cancelada = compra.status === 'cancelada'
          const podeSolicitar = !pedido && !cancelada && noPrazoParaSolicitar(compra.pago_em)
          const data = compra.pago_em ? dataPaga(compra.pago_em) : ''
          return (
            <article key={compra.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {compra.encontros_total}{' '}
                    {compra.encontros_total === 1 ? 'encontro' : 'encontros'}
                    {compra.valor != null && ' · ' + moeda.format(compra.valor)}
                  </p>
                  <p className="mt-1 break-words text-sm text-texto-2">
                    Pedido {compra.id.slice(0, 8)}
                    {data && ' · ' + data}
                  </p>
                </div>
                {pedido?.status === 'devolvido' ? (
                  <Badge tom="sucesso">Devolução fictícia confirmada</Badge>
                ) : pedido?.status === 'em_revisao' ? (
                  <Badge tom="ambar">Solicitação em revisão manual</Badge>
                ) : pedido ? (
                  <Badge tom="ambar">Reembolso solicitado</Badge>
                ) : cancelada ? (
                  <Badge tom="neutro">Compra cancelada</Badge>
                ) : podeSolicitar ? (
                  <Button
                    type="button"
                    variante="contorno"
                    onClick={() => {
                      setErro(false)
                      setSelecionado(compra.id)
                    }}
                  >
                    Solicitar reembolso
                  </Button>
                ) : null}
              </div>
              {selecionado === compra.id && podeSolicitar && (
                <div className="mt-3 rounded-botao bg-campo p-4">
                  <p>
                    Solicitar reembolso por arrependimento só desta compra? Seu saldo não muda
                    enquanto a solicitação estiver em análise.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      onClick={() => {
                        try {
                          setPedidos(solicitarReembolso(window.localStorage, aluno, compra.id))
                          setSelecionado(null)
                        } catch {
                          setErro(true)
                        }
                      }}
                    >
                      Confirmar pedido
                    </Button>
                    <Button type="button" variante="texto" onClick={() => setSelecionado(null)}>
                      Voltar
                    </Button>
                  </div>
                  {erro && (
                    <p role="alert" className="mt-2 text-erro">
                      Não foi possível registrar. Confira sua compra e tente de novo ou fale com a
                      GESCOMP.
                    </p>
                  )}
                </div>
              )}
              {pedido ? (
                <p role="status" className="mt-2 text-sm text-texto-2">
                  {pedido.status === 'devolvido'
                    ? 'O saldo deste pacote foi retirado na simulação. Não houve devolução de dinheiro.'
                    : pedido.status === 'em_revisao'
                      ? 'A equipe precisa revisar esta compra. Nenhum encontro ou saldo foi alterado.'
                      : `Solicitação recebida em ${formatarData(pedido.solicitadoEm)}. Seus encontros não foram alterados.`}
                </p>
              ) : (
                !podeSolicitar &&
                !cancelada && (
                  <p className="mt-2 text-sm text-texto-2">
                    O atalho por arrependimento fica disponível por 7 dias. Para outros casos, fale
                    com a GESCOMP.
                  </p>
                )
              )}
            </article>
          )
        })}
      </div>
      {compras.some(
        (compra) => !noPrazoParaSolicitar(compra.pago_em) && compra.status !== 'cancelada',
      ) && <BotaoWhatsAppDaGabriela className="mt-2">Falar com a GESCOMP</BotaoWhatsAppDaGabriela>}
    </section>
  )
}
