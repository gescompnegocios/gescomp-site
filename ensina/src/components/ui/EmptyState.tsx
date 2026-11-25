import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type PropsDoEstadoVazio = {
  titulo: string
  descricao?: string
  /** Botão ou link da ação sugerida. */
  acao?: ReactNode
  className?: string
}

/** Estado vazio (ou de erro) sem moldura: só texto e, se houver, a próxima ação. */
export function EmptyState({ titulo, descricao, acao, className }: PropsDoEstadoVazio) {
  return (
    <div className={cn('max-w-prose border-t border-linha pt-6', className)}>
      <h2 className="text-h3">{titulo}</h2>
      {descricao ? <p className="mt-2 text-texto-2">{descricao}</p> : null}
      {acao ? <div className="mt-5">{acao}</div> : null}
    </div>
  )
}
