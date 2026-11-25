import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import type { ApiAuth } from './api'
import { criarApiAuthPreguicosa } from './cliente'
import { ControladorDeSessao } from './controlador'
import { ContextoDaSessao } from './sessao-contexto'

/**
 * Guarda a sessão do app. Ao terminar uma sessão (sair ou expirar), esvazia o cache de consultas para que
 * nenhum dado da pessoa anterior continue na memória. `api` existe para testes e demonstrações.
 */
export function ProvedorDeSessao({ children, api }: { children: ReactNode; api?: ApiAuth }) {
  const clienteDeConsultas = useQueryClient()
  const [controlador] = useState(
    () =>
      new ControladorDeSessao(api ?? criarApiAuthPreguicosa(), {
        aoEncerrar: () => clienteDeConsultas.clear(),
      }),
  )
  useEffect(() => () => controlador.encerrar(), [controlador])
  return <ContextoDaSessao value={controlador}>{children}</ContextoDaSessao>
}
