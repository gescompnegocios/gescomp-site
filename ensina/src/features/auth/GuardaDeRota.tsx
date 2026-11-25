import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { Marca } from '@/components/Marca'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { BotaoWhatsAppDaGabriela } from '@/features/contato/BotaoWhatsAppDaGabriela'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { decidirAcesso, type AreaProtegida } from './guardas'
import { useSessao } from './sessao-contexto'

/** Esqueleto enquanto a sessão carrega: nenhum menu, nome ou dado protegido aparece. */
function EsqueletoDaArea() {
  return (
    <div className="min-h-dvh" role="status" aria-live="polite">
      <span className="sr-only">Carregando...</span>
      <div className="flex min-h-[68px] items-center border-b border-linha bg-superficie px-4 sm:px-6">
        <Skeleton className="h-6 w-40" />
      </div>
      <div className="mx-auto flex w-full max-w-pagina flex-col gap-4 px-4 py-10 sm:px-6 sm:py-14">
        <Skeleton className="h-10 w-2/3 max-w-md" />
        <Skeleton className="h-4 w-full max-w-prose" />
        <Skeleton className="h-4 w-5/6 max-w-prose" />
        <Skeleton className="mt-4 h-32 w-full max-w-prose" />
      </div>
    </div>
  )
}

function TelaDeAviso({
  titulo,
  texto,
  children,
}: {
  titulo: string
  texto: string
  children: ReactNode
}) {
  useTituloDaPagina(titulo)
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-linha bg-superficie">
        <div className="mx-auto flex min-h-[68px] w-full max-w-pagina items-center px-4 sm:px-6">
          <Marca />
        </div>
      </header>
      <main
        id="conteudo"
        className="mx-auto w-full max-w-pagina flex-1 px-4 py-14 sm:px-6 sm:py-20"
      >
        <div className="max-w-xl border-l-4 border-laranja pl-5 sm:pl-7">
          <h1 className="text-h2">{titulo}</h1>
          <p className="mt-3 text-lg text-texto-2">{texto}</p>
          <div className="mt-8 flex flex-wrap gap-3">{children}</div>
        </div>
      </main>
    </div>
  )
}

/**
 * Protege uma área inteira. Só renderiza `children` (menu, páginas, consultas) quando o acesso é
 * permitido: nos demais casos mostra esqueleto, redireciona ou explica. Isto é conforto de navegação;
 * quem barra o dado de verdade é a RLS do banco.
 */
export function GuardaDeRota({ area, children }: { area: AreaProtegida; children: ReactNode }) {
  const { estado, sair, recarregarPerfil } = useSessao()
  const { pathname, search } = useLocation()
  const decisao = decidirAcesso(estado, area, `${pathname}${search}`)

  switch (decisao.tipo) {
    case 'carregando':
      return <EsqueletoDaArea />
    case 'redirecionar':
      return <Navigate to={decisao.para} replace />
    case 'desativado':
      return (
        <TelaDeAviso titulo="Seu acesso está desativado." texto="Fale com a GESCOMP.">
          <BotaoWhatsAppDaGabriela variante="primario">Falar com a GESCOMP</BotaoWhatsAppDaGabriela>
          <Button variante="contorno" onClick={() => void sair()}>
            Sair
          </Button>
        </TelaDeAviso>
      )
    case 'erro-de-perfil':
      return (
        <TelaDeAviso
          titulo="Não foi possível abrir sua área."
          texto="Entramos na sua conta, mas não conseguimos ler o seu perfil agora. Tente de novo em instantes."
        >
          <Button onClick={() => void recarregarPerfil()}>Tentar de novo</Button>
          <Button variante="contorno" onClick={() => void sair()}>
            Sair
          </Button>
        </TelaDeAviso>
      )
    case 'permitir':
      return <>{children}</>
  }
}
