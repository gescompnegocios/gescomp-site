import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

type PropsDoCampo = {
  /** Mesmo id do controle (input, select, textarea). */
  id: string
  rotulo: string
  ajuda?: string
  erro?: string
  obrigatorio?: boolean
  className?: string
  children: ReactNode
}

/** Rótulo, ajuda e mensagem de erro de um campo de formulário. */
export function Campo({ id, rotulo, ajuda, erro, obrigatorio, className, children }: PropsDoCampo) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="font-semibold text-texto">
        {rotulo}
        {obrigatorio ? (
          <span className="text-erro" aria-hidden="true">
            {' '}
            *
          </span>
        ) : null}
      </label>
      {ajuda ? (
        <p id={`${id}-ajuda`} className="text-sm text-texto-2">
          {ajuda}
        </p>
      ) : null}
      {children}
      {erro ? (
        <p id={`${id}-erro`} role="alert" className="text-sm font-semibold text-erro">
          {erro}
        </p>
      ) : null}
    </div>
  )
}
