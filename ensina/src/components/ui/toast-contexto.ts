import { createContext, useContext } from 'react'

export type TipoDeAviso = 'info' | 'sucesso' | 'erro'

export type NovoAviso = {
  titulo: string
  descricao?: string
  tipo?: TipoDeAviso
}

export type ContextoDeAvisos = {
  mostrar: (aviso: NovoAviso) => void
}

export const ContextoDeAvisosReact = createContext<ContextoDeAvisos | null>(null)

/** Mostra avisos rápidos (toasts). Precisa estar dentro de <ProvedorDeAvisos>. */
export function useAvisos(): ContextoDeAvisos {
  const contexto = useContext(ContextoDeAvisosReact)
  if (!contexto) throw new Error('useAvisos precisa estar dentro de <ProvedorDeAvisos>.')
  return contexto
}
