import { isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { BotaoWhatsAppDaGabriela } from '@/features/contato/BotaoWhatsAppDaGabriela'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

/** Tela de erro inesperado (falha ao desenhar uma página). */
export function ErroDeRota() {
  const erro = useRouteError()
  useTituloDaPagina('Algo deu errado')
  if (!isRouteErrorResponse(erro) && erro instanceof Error) {
    console.error(erro)
  }
  return (
    <main className="mx-auto max-w-pagina px-4 py-14 sm:px-6">
      <h1 className="text-h1">Algo deu errado</h1>
      <EmptyState
        className="mt-6"
        titulo="Não foi possível abrir esta tela."
        descricao="Tente de novo. Se continuar, fale com a Gabriela pelo WhatsApp das mentorias."
        acao={
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => window.location.reload()}>Tentar de novo</Button>
            <BotaoWhatsAppDaGabriela />
          </div>
        }
      />
    </main>
  )
}
