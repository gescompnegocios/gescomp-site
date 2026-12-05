import { useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { CampoDeSenha } from '@/features/auth/CampoDeSenha'
import { Link, useNavigate } from 'react-router-dom'
import { AUTH_SIMULADA } from '@/features/auth/cliente'
import { useSessao } from '@/features/auth/sessao-contexto'
import { useAvisos } from '@/components/ui/toast-contexto'

const titulo = 'Apagar conta e excluir dados'
const erros: Record<string, string> = {
  senha: 'A senha atual está incorreta.',
  creditos: 'Ainda há créditos de aulas disponíveis ou encontros agendados. Use os créditos e conclua os encontros antes de excluir sua conta.',
  limite: 'Muitas tentativas. Aguarde 15 minutos para tentar novamente.',
  acesso: 'Seu acesso mudou. Entre novamente para continuar.',
  sessao: 'Sua sessão expirou. Entre novamente.',
}

export function ExcluirConta() {
  const { sair } = useSessao()
  const navegar = useNavigate()
  const { mostrar } = useAvisos()
  const envio = useRef(false)
  const [aberto, abrir] = useState(false)
  const [senha, setSenha] = useState('')
  const [confirmado, confirmar] = useState(false)
  const [ocupado, ocupar] = useState(false)
  const [erro, setErro] = useState('')
  const [pendente, setPendente] = useState(false)

  function fechar() {
    if (envio.current) return
    abrir(false)
    confirmar(false)
    setSenha('')
    setErro('')
  }
  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (envio.current || !confirmado || !senha) return
    envio.current = true
    ocupar(true)
    setErro('')
    try {
      if (AUTH_SIMULADA) throw new Error('Conta simulada')
      const { obterSupabase } = await import('@/lib/supabase')
      const { data, error } = await obterSupabase().functions.invoke('aluno-excluir-conta', {
        body: { confirmar: true, senha },
        signal: AbortSignal.timeout(20_000),
      })
      const detalhe = error?.context instanceof Response ? await error.context.json().catch(() => null) : null
      const estado = data?.estado ?? detalhe?.estado
      if (estado === 'excluida') {
        setSenha('')
        mostrar({ titulo: 'Conta excluída', descricao: 'Seu acesso e os dados elegíveis foram apagados.', tipo: 'sucesso' })
        await sair().catch(() => undefined)
        navegar('/entrar', { replace: true })
      } else if (estado === 'em_analise') {
        setPendente(true)
        abrir(false)
      } else {
        setErro(erros[estado] ?? 'Não foi possível confirmar a exclusão. Entre novamente ou fale com a GESCOMP.')
      }
    } catch {
      setErro('Não foi possível confirmar a exclusão. Entre novamente ou fale com a GESCOMP.')
    } finally {
      setSenha('')
      envio.current = false
      ocupar(false)
    }
  }
  return (
    <section className="mt-6 rounded-card border border-linha bg-superficie p-4 sm:p-6" aria-labelledby="encerrar-conta">
      <h2 id="encerrar-conta" className="text-h3">Excluir conta</h2>
      {pendente ? (
        <p role="status" className="mt-2 text-sm text-texto-2">Pedido de exclusão recebido. A GESCOMP vai revisar os registros vinculados. Sua conta continua ativa durante a análise.</p>
      ) : (
        <>
          <p className="mt-2 mb-4 text-sm text-texto-2">Encerre seu acesso e apague os dados elegíveis da sua conta.</p>
          <Button variante="perigo" onClick={() => abrir(true)}>{titulo}</Button>
        </>
      )}
      <Modal aberto={aberto} onFechar={fechar} titulo={titulo}>
        <form className="grid gap-4" onSubmit={enviar} aria-label="Confirmar exclusão da conta">
          <p className="text-sm text-texto-2">
            Contas com créditos de aulas ou encontros agendados não podem ser excluídas. A exclusão não pode ser desfeita. Se houver compras, encontros, arquivos ou registros que precisem ser preservados, o pedido irá para análise. Esta ação não cancela compras nem solicita reembolso.
          </p>
          <CampoDeSenha rotulo="Senha atual" autoComplete="current-password" maxLength={256} required value={senha} disabled={ocupado} onChange={(evento) => setSenha(evento.target.value)} />
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" required checked={confirmado} disabled={ocupado} onChange={(evento) => confirmar(evento.target.checked)} />
            <span>Confirmo que quero excluir minha conta.</span>
          </label>
          {erro && <p className="text-sm text-erro" role="alert">{erro}</p>}
          <p className="text-sm text-texto-2">Veja seus créditos e encontros no <Link className="font-semibold underline" to="/aluno">início do painel</Link>. Cancelar um encontro devolve o crédito, mas não libera a exclusão enquanto houver saldo. Use os créditos restantes ou fale com a GESCOMP para orientação.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variante="contorno" onClick={fechar} disabled={ocupado}>Voltar</Button>
            <Button variante="perigo" type="submit" disabled={!confirmado || !senha} carregando={ocupado}>Confirmar exclusão</Button>
          </div>
        </form>
      </Modal>
    </section>
  )
}
