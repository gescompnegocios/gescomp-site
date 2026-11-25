import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Largura e margens laterais do conteúdo, iguais às do cabeçalho e do rodapé. */
export function Conteiner({ className, ...resto }: ComponentProps<'div'>) {
  return <div className={cn('mx-auto w-full max-w-pagina px-4 sm:px-6', className)} {...resto} />
}

type Tom = 'chao' | 'superficie' | 'escuro'

const FUNDOS: Record<Tom, string> = {
  chao: 'bg-chao',
  superficie: 'bg-superficie',
  escuro: 'bg-petroleo-escuro text-white',
}

/**
 * Faixa da página, de ponta a ponta, com respiro grande entre uma e outra.
 * O título da seção (h2) deve ter o id `${id}-titulo`.
 */
export function Secao({
  id,
  tom = 'chao',
  children,
}: {
  id: string
  tom?: Tom
  children: ReactNode
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-titulo`}
      className={cn(FUNDOS[tom], 'scroll-mt-4 py-16 sm:py-24 lg:py-28')}
    >
      <Conteiner>{children}</Conteiner>
    </section>
  )
}
