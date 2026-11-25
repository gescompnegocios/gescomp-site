import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { ProvedorDeAvisos } from '@/components/ui/Toast'
import { ProvedorDeSessao } from '@/features/auth/ProvedorDeSessao'

export function Provedores({ children }: { children: ReactNode }) {
  const [clienteDeConsultas] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false },
        },
      }),
  )
  return (
    <QueryClientProvider client={clienteDeConsultas}>
      <ProvedorDeSessao>
        <ProvedorDeAvisos>{children}</ProvedorDeAvisos>
      </ProvedorDeSessao>
    </QueryClientProvider>
  )
}
