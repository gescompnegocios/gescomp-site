import { Mail } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Badge, type TomDoSelo } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Select } from '@/components/ui/Select'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { formatarData } from '@/lib/datas'
import { rotuloDoTipo } from '@/features/titular/conteudo'
import { criarApiPedidos, type ApiPedidos, type ClienteDePedidos } from './api'
import {
  encerrado,
  ROTULO_DO_STATUS,
  situacaoDoPrazo,
  STATUS_DO_PEDIDO,
  textoDoPrazo,
  type PedidoDoTitular,
  type SituacaoDoPrazo,
  type StatusDoPedido,
} from './prazo'

const configurado = Boolean(
  (import.meta.env.VITE_SUPABASE_URL ?? '').trim() && (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
)
let api: Promise<ApiPedidos> | null = null
function obterApi(): Promise<ApiPedidos> {
  api ??= configurado
    ? import('@/lib/supabase').then(({ obterSupabase }) => criarApiPedidos(obterSupabase() as unknown as ClienteDePedidos))
    : Promise.reject(new Error('O painel ainda não está ligado ao banco de dados neste ambiente.'))
  return api
}

const TOM: Record<SituacaoDoPrazo, TomDoSelo> = { vencido: 'erro', vence_em_breve: 'ambar', no_prazo: 'neutro', encerrado: 'sucesso' }
const BORDA: Record<SituacaoDoPrazo, string> = {
  vencido: 'border-l-4 border-l-erro',
  vence_em_breve: 'border-l-4 border-l-ambar',
  no_prazo: '',
  encerrado: '',
}

export function PainelDePedidos() {
  useTituloDaPagina('Pedidos do titular')
  const [pedidos, setPedidos] = useState<PedidoDoTitular[]>()
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [mudando, setMudando] = useState('')
  const carregar = useCallback(
    () =>
      obterApi()
        .then((a) => a.listar())
        .then((lista) => {
          setErro('')
          setPedidos(lista)
        })
        .catch((e: unknown) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar os pedidos.')),
    [],
  )
  useEffect(() => {
    void carregar()
  }, [carregar])

  async function mudar(pedido: PedidoDoTitular, status: StatusDoPedido) {
    if (status === pedido.status || mudando) return
    setMudando(pedido.id)
    setAviso('')
    try {
      await (await obterApi()).mudarStatus(pedido.id, status)
      await carregar()
      setAviso(`Pedido ${pedido.protocolo}: status mudou para "${ROTULO_DO_STATUS[status]}".`)
    } catch (e) {
      setAviso(e instanceof Error ? e.message : 'Não foi possível mudar o status.')
    } finally {
      setMudando('')
    }
  }

  const agora = new Date()
  const pendentes = (pedidos ?? []).filter((p) => !encerrado(p.status))
  const vencidos = pendentes.filter((p) => situacaoDoPrazo(p.prazo_em, p.status, agora) === 'vencido').length
  return (
    <div className="min-w-0">
      <header>
        <h1 className="text-h2">Pedidos do titular</h1>
        <p aria-live="polite" className="mt-1 text-sm text-texto-2">
          {pedidos
            ? `${pendentes.length} pendente${pendentes.length === 1 ? '' : 's'}${vencidos ? `, ${vencidos} com prazo vencido` : ''} · prazo de resposta: 15 dias`
            : 'Pedidos feitos em /privacidade/seus-direitos'}
        </p>
      </header>
      {aviso && (
        <p role="status" className="mt-4 rounded-botao border-l-4 border-petroleo bg-agua px-4 py-3 text-petroleo-escuro">
          {aviso}
        </p>
      )}
      <section aria-label="Lista de pedidos" className="mt-6">
        {erro ? (
          <div className="rounded-botao border-l-4 border-erro bg-erro-fundo p-4 text-erro">
            <p role="alert" className="font-semibold">
              Não foi possível carregar os pedidos.
            </p>
            <p className="mt-1 text-sm">{erro}</p>
            <Button variante="contorno" className="mt-3" onClick={() => void carregar()}>
              Tentar novamente
            </Button>
          </div>
        ) : !pedidos ? (
          <SkeletonTexto linhas={5} />
        ) : pedidos.length === 0 ? (
          <EmptyState titulo="Nenhum pedido ainda" descricao="Os pedidos de titulares de dados aparecerão aqui." />
        ) : (
          <ul className="grid gap-3">
            {pedidos.map((p) => {
              const situacao = situacaoDoPrazo(p.prazo_em, p.status, agora)
              return (
                <li key={p.id} className={`min-w-0 rounded-card border border-linha bg-superficie p-4 ${BORDA[situacao]}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold break-words text-petroleo-escuro">{rotuloDoTipo(p.tipo)}</p>
                      <p className="mt-0.5 text-sm break-words">
                        {p.nome} · <span className="break-all">{p.email}</span>
                      </p>
                    </div>
                    <Badge tom={TOM[situacao]}>{situacao === 'encerrado' ? `${ROTULO_DO_STATUS[p.status]}` : textoDoPrazo(p.prazo_em, p.status, agora)}</Badge>
                  </div>
                  <p className="mt-2 text-sm text-texto-2">
                    Protocolo {p.protocolo} · recebido em {formatarData(p.criado_em)}
                    {p.respondido_em ? ` · encerrado em ${formatarData(p.respondido_em)}` : ''}
                  </p>
                  {p.descricao && <p className="mt-2 text-sm break-words whitespace-pre-line">{p.descricao}</p>}
                  <div className="mt-3 flex flex-wrap items-end gap-3 border-t border-linha pt-3">
                    <Select
                      rotulo="Status"
                      value={p.status}
                      disabled={mudando === p.id}
                      onChange={(e) => void mudar(p, e.target.value as StatusDoPedido)}
                      className="min-w-48"
                    >
                      {STATUS_DO_PEDIDO.map((s) => (
                        <option key={s} value={s}>
                          {ROTULO_DO_STATUS[s]}
                        </option>
                      ))}
                    </Select>
                    <a
                      href={`mailto:${encodeURIComponent(p.email)}?subject=${encodeURIComponent(`Seu pedido sobre dados pessoais (protocolo ${p.protocolo})`)}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-botao px-1 font-semibold text-petroleo underline-offset-4 hover:underline"
                    >
                      <Mail className="size-5 shrink-0" aria-hidden="true" /> Responder por e-mail
                    </a>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
