import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

export type TomDoSelo = 'neutro' | 'petroleo' | 'ambar' | 'sucesso' | 'erro'

const tons: Record<TomDoSelo, string> = {
  neutro: 'bg-nuvem text-texto',
  petroleo: 'bg-agua text-petroleo-escuro',
  ambar: 'bg-ambar/35 text-petroleo-escuro',
  sucesso: 'bg-sucesso-fundo text-sucesso',
  erro: 'bg-erro-fundo text-erro',
}

/** Marca de status em texto (nunca só a cor). Cantos pequenos, sem formato de pílula. */
export function Badge({
  tom = 'neutro',
  className,
  ...resto
}: ComponentProps<'span'> & { tom?: TomDoSelo }) {
  return (
    <span
      className={cn(
        'inline-block rounded-md px-2 py-0.5 text-sm leading-snug font-semibold',
        tons[tom],
        className,
      )}
      {...resto}
    />
  )
}
