import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import type { ModoDaExclusao } from './api'
import { obterApiAlunos } from './cliente'
import { COLUNAS_DA_FILA, descreverPedido, hojeEmBrasilia, reembolsoPendente, type PedidoDaFila as Pedido } from './pedido-de-exclusao'

const TEXTOS: Record<ModoDaExclusao, { titulo: string; explicacao: string; botao: string; pronto: string }> = {
  excluir: {
    titulo: 'Excluir',
    explicacao:
      'Apaga a conta, a ficha e os dados deste aluno. Só é possível quando não há pagamento, encontro ou arquivo a guardar.',
    botao: 'Excluir conta',
    pronto: 'Conta excluída.',
  },
  anonimizar: {
    titulo: 'Anonimizar',
    explicacao:
      'Tira nome, e-mail, WhatsApp, nascimento e cidade, bloqueia o acesso e guarda só o histórico de pagamento e de encontros, sem dado pessoal.',
    botao: 'Anonimizar aluno',
    pronto: 'Aluno anonimizado.',
  },
}

export function PedidosDeExclusao() {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null)
  const [erro, setErro] = useState(false)
  const [escolha, setEscolha] = useState<{ id: string; modo: ModoDaExclusao } | null>(null)
  const [confirmacao, setConfirmacao] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<{ texto: string; falha: boolean } | null>(null)
  const [reembolso, setReembolso] = useState<{ id: string; data: string } | null>(null)
  useEffect(() => {
    let ativa = true
    void import('@/lib/supabase').then(async ({ obterSupabase }) => {
      const { data, error } = await obterSupabase()
        .from('exclusoes_conta_pendentes')
        .select(COLUNAS_DA_FILA)
        .is('concluida_em', null)
        .order('solicitada_em', { ascending: true })
        .limit(50)
        .returns<Pedido[]>()
      if (error) throw error
      if (ativa) setPedidos(data)
    }).catch(() => { if (ativa) setErro(true) })
    return () => { ativa = false }
  }, [])

  async function marcarReembolso() {
    if (!reembolso || !reembolso.data) return
    setOcupado(true)
    try {
      await (await obterApiAlunos()).marcarReembolso(reembolso.id, reembolso.data)
      setPedidos((lista) => lista?.map((p) => (p.aluno_id === reembolso.id ? { ...p, reembolso_feito_em: reembolso.data } : p)) ?? null)
      setAviso({ texto: 'Reembolso marcado como feito. Agora é possível concluir a exclusão.', falha: false })
      setReembolso(null)
    } catch (e) {
      setAviso({ texto: e instanceof Error ? e.message : 'Não foi possível marcar agora. Tente novamente.', falha: true })
    } finally {
      setOcupado(false)
    }
  }

  async function concluir() {
    if (!escolha || confirmacao !== 'EXCLUIR') return
    setOcupado(true)
    try {
      await (await obterApiAlunos()).concluirExclusao(escolha.id, escolha.modo)
      setPedidos((lista) => lista?.filter((p) => p.aluno_id !== escolha.id) ?? null)
      setAviso({ texto: TEXTOS[escolha.modo].pronto, falha: false })
      setEscolha(null)
    } catch (e) {
      setAviso({ texto: e instanceof Error ? e.message : 'Não foi possível concluir agora. Tente novamente.', falha: true })
    } finally {
      setOcupado(false)
      setConfirmacao('')
    }
  }

  if (!pedidos?.length && !erro && !aviso) return null
  return (
    <section className="mt-6 rounded-card border border-linha bg-superficie p-4 sm:p-6" aria-labelledby="fila-exclusao">
      <h2 id="fila-exclusao" className="text-h3">Pedidos de exclusão de conta</h2>
      {erro ? <p role="status" className="mt-2 text-sm text-erro">Não foi possível consultar os pedidos de exclusão.</p> :
        <>
          <p className="mt-2 text-sm text-texto-2">Confira a compra, os encontros e os arquivos antes de tratar o pedido. A solicitação não cancela nem reembolsa automaticamente.</p>
          {aviso && <p role={aviso.falha ? 'alert' : 'status'} className={`mt-2 text-sm ${aviso.falha ? 'text-erro' : 'text-texto-2'}`}>{aviso.texto}</p>}
          <ul className="mt-3 space-y-3">
            {pedidos?.map(pedido => <li key={pedido.aluno_id}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Link className="font-semibold text-petroleo underline" to={`/painel/alunos/${encodeURIComponent(pedido.aluno_id)}`}>{pedido.alunos?.nome ?? 'Aluno'}</Link>
                <time className="text-sm text-texto-2" dateTime={pedido.solicitada_em}>{new Date(pedido.solicitada_em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</time>
                {(['excluir', 'anonimizar'] as const).map(modo =>
                  <Button key={modo} variante={modo === 'excluir' ? 'perigo' : 'contorno'} disabled={ocupado || reembolsoPendente(pedido)}
                    aria-describedby={reembolsoPendente(pedido) ? `reembolso-${pedido.aluno_id}` : undefined}
                    onClick={() => { setEscolha({ id: pedido.aluno_id, modo }); setConfirmacao(''); setAviso(null) }}>{TEXTOS[modo].titulo}</Button>)}
              </div>
              {descreverPedido(pedido) && <p className="mt-1 text-sm text-texto-2">{descreverPedido(pedido)}</p>}
              {reembolsoPendente(pedido) && (
                <div className="mt-2" id={`reembolso-${pedido.aluno_id}`}>
                  <p className="text-sm text-texto-2">Para concluir, devolva o valor pela InfinitePay e marque "Reembolso feito".</p>
                  {reembolso?.id === pedido.aluno_id ? (
                    <div className="mt-2 max-w-sm" role="group" aria-label="Marcar reembolso feito">
                      <Input rotulo="Data da devolução" type="date" max={hojeEmBrasilia()} value={reembolso.data}
                        onChange={(e) => setReembolso({ id: pedido.aluno_id, data: e.target.value })} />
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button disabled={ocupado || !reembolso.data} onClick={() => void marcarReembolso()}>Confirmar reembolso feito</Button>
                        <Button variante="contorno" disabled={ocupado} onClick={() => setReembolso(null)}>Cancelar</Button>
                      </div>
                    </div>
                  ) : (
                    <Button className="mt-2" variante="contorno" disabled={ocupado}
                      onClick={() => { setReembolso({ id: pedido.aluno_id, data: hojeEmBrasilia() }); setAviso(null) }}>Reembolso feito</Button>
                  )}
                </div>
              )}
              {escolha?.id === pedido.aluno_id && (
                <div className="mt-3 max-w-lg rounded-card border-2 border-erro p-4" role="group" aria-label={`Confirmar: ${TEXTOS[escolha.modo].titulo}`}>
                  <p className="text-sm text-texto-2">{TEXTOS[escolha.modo].explicacao} Esta ação não pode ser desfeita. Digite EXCLUIR para confirmar.</p>
                  <Input rotulo="Confirmação" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} autoComplete="off" />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variante="perigo" disabled={ocupado || confirmacao !== 'EXCLUIR'} onClick={() => void concluir()}>{TEXTOS[escolha.modo].botao}</Button>
                    <Button variante="contorno" disabled={ocupado} onClick={() => { setEscolha(null); setConfirmacao('') }}>Cancelar</Button>
                  </div>
                </div>
              )}
            </li>)}
          </ul>
        </>
      }
    </section>
  )
}
