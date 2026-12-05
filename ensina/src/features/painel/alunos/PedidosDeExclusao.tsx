import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

type Pedido = { aluno_id: string; solicitada_em: string; alunos: { nome: string } | null }
export function PedidosDeExclusao() {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    let ativa = true
    void import('@/lib/supabase').then(async ({ obterSupabase }) => {
      const { data, error } = await obterSupabase()
        .from('exclusoes_conta_pendentes')
        .select('aluno_id,solicitada_em,alunos(nome)')
        .order('solicitada_em', { ascending: true })
        .limit(50)
        .returns<Pedido[]>()
      if (error) throw error
      if (ativa) setPedidos(data)
    }).catch(() => { if (ativa) setErro(true) })
    return () => { ativa = false }
  }, [])
  if (!pedidos?.length && !erro) return null
  return (
    <section className="mt-6 rounded-card border border-linha bg-superficie p-4 sm:p-6" aria-labelledby="fila-exclusao">
      <h2 id="fila-exclusao" className="text-h3">Pedidos de exclusão de conta</h2>
      {erro ? <p role="status" className="mt-2 text-sm text-erro">Não foi possível consultar os pedidos de exclusão.</p> :
        <>
          <p className="mt-2 text-sm text-texto-2">Confira a compra, os encontros e os arquivos antes de tratar o pedido. A solicitação não cancela nem reembolsa automaticamente.</p>
          <ul className="mt-3 space-y-2">
            {pedidos?.map(pedido => <li key={pedido.aluno_id} className="flex flex-wrap gap-x-3">
              <Link className="font-semibold text-petroleo underline" to={`/painel/alunos/${encodeURIComponent(pedido.aluno_id)}`}>{pedido.alunos?.nome ?? 'Aluno'}</Link>
              <time className="text-sm text-texto-2" dateTime={pedido.solicitada_em}>{new Date(pedido.solicitada_em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</time>
            </li>)}
          </ul>
        </>
      }
    </section>
  )
}
