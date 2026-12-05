import { useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useAvisos } from '@/components/ui/toast-contexto'
import { formatarDataHora } from '@/lib/datas'

export function CancelarEncontro({ id, inicio, aoCancelar, className }: {
  id: string; inicio: string; aoCancelar: () => void; className?: string
}) {
  const [aberto, setAberto] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState(false)
  const envio = useRef(false)
  const { mostrar } = useAvisos()
  function fechar() {
    if (!envio.current) {
      setAberto(false)
      setErro(false)
    }
  }
  async function confirmar() {
    if (envio.current) return
    envio.current = true
    setOcupado(true)
    setErro(false)
    try {
      const { obterSupabase } = await import('@/lib/supabase')
      const { data, error } = await obterSupabase().rpc('cancelar_encontro_aluno', { p_encontro: id })
      if (error || data !== true) {
        setErro(true)
        return
      }
      setAberto(false)
      aoCancelar()
      mostrar({ titulo: 'Encontro cancelado', descricao: 'O crédito voltou para o mesmo pacote.', tipo: 'sucesso' })
    } catch {
      setErro(true)
    } finally {
      envio.current = false
      setOcupado(false)
    }
  }
  return <>
    <Button variante="contorno" className={className} onClick={() => setAberto(true)}>Cancelar encontro</Button>
    <Modal aberto={aberto} onFechar={fechar} titulo="Cancelar encontro?">
      <div className="grid gap-4">
        <p className="text-sm text-texto-2">Ao cancelar o encontro de {formatarDataHora(inicio)}, o crédito voltará para este mesmo pacote. Isso não cancela a compra e não gera reembolso.</p>
        {erro && <p role="alert" className="text-sm text-erro">Não foi possível confirmar o cancelamento. Confira se o encontro ainda está agendado e não começou.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variante="contorno" onClick={fechar} disabled={ocupado}>Manter encontro</Button>
          <Button variante="perigo" onClick={() => void confirmar()} carregando={ocupado}>Confirmar cancelamento</Button>
        </div>
      </div>
    </Modal>
  </>
}
