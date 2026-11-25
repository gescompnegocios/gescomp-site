import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

/** Cartão do site: borda de 1 px, raio de 20 px e sombra leve. Use com moderação. */
export function Card({ className, ...resto }: ComponentProps<'div'>) {
  return (
    <div
      className={cn(
        'rounded-card border border-borda bg-superficie p-6 shadow-card sm:p-8',
        className,
      )}
      {...resto}
    />
  )
}
