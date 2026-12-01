import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import type { ApiAuth } from './api'
import { criarApiAuthPreguicosa } from './cliente'
import { ControladorDeSessao } from './controlador'
import { vigiarLimiteDeSessao } from './limite-de-sessao'
import { ContextoDaSessao } from './sessao-contexto'

/**
 * Guarda a sessão do app. Ao terminar uma sessão (sair ou expirar), esvazia o cache de consultas para que
 * nenhum dado da pessoa anterior continue na memória. Também encerra a sessão após 30 min sem uso ou
 * 12 h do login, com aviso 1 min antes. `api` existe para testes e demonstrações.
 */
export function ProvedorDeSessao({ children, api }: { children: ReactNode; api?: ApiAuth }) {
  const clienteDeConsultas = useQueryClient()
  const [controlador] = useState(
    () =>
      new ControladorDeSessao(api ?? criarApiAuthPreguicosa(), {
        aoEncerrar: () => clienteDeConsultas.clear(),
      }),
  )
  const [aviso, setAviso] = useState(false)
  const vigia = useRef<ReturnType<typeof vigiarLimiteDeSessao> | null>(null)
  useEffect(() => () => controlador.encerrar(), [controlador])
  useEffect(() => {
    const v = vigiarLimiteDeSessao(controlador, {
      agora: () => Date.now(),
      armazenamento: window.localStorage,
      alvo: window,
      definirIntervalo: (fn, ms) => window.setInterval(fn, ms),
      limparIntervalo: (id) => window.clearInterval(id as number),
      aoAvisar: setAviso,
    })
    vigia.current = v
    return () => v.parar()
  }, [controlador])

  return (
    <ContextoDaSessao value={controlador}>
      {children}
      <Modal
        aberto={aviso}
        onFechar={() => vigia.current?.continuar()}
        titulo="Sua sessão vai encerrar"
      >
        <p className="text-texto-2">
          Por segurança, você sai da conta depois de 30 minutos sem uso. Falta menos de 1 minuto.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => vigia.current?.continuar()}>Continuar conectado</Button>
          <Button variante="texto" onClick={() => void controlador.sair()}>
            Sair agora
          </Button>
        </div>
      </Modal>
    </ContextoDaSessao>
  )
}
