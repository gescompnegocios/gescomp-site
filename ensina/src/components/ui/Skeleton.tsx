import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

/** Bloco cinza pulsante para indicar carregamento. Decorativo para leitores de tela. */
export function Skeleton({ className, ...resto }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-botao bg-nuvem motion-reduce:animate-none', className)}
      {...resto}
    />
  )
}

/** Várias linhas de texto em carregamento, com anúncio único para leitores de tela. */
export function SkeletonTexto({ linhas = 3 }: { linhas?: number }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">Carregando...</span>
      {Array.from({ length: linhas }, (_, i) => (
        <Skeleton key={i} className={cn('h-4', i === linhas - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  )
}
