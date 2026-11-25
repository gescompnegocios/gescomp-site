import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

type PropsDoCheckbox = Omit<ComponentProps<'input'>, 'id' | 'type'> & {
  /** Texto ao lado da caixa. Pode conter links. */
  rotulo: ReactNode
  erro?: string
  id?: string
}

export function Checkbox({ rotulo, erro, id, className, ...resto }: PropsDoCheckbox) {
  const idGerado = useId()
  const idDoCampo = id ?? idGerado
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-3">
        <input
          id={idDoCampo}
          type="checkbox"
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${idDoCampo}-erro` : undefined}
          className={cn('size-6 shrink-0 cursor-pointer accent-petroleo', className)}
          {...resto}
        />
        <label
          htmlFor={idDoCampo}
          className="min-h-12 flex-1 cursor-pointer py-3 leading-snug text-texto"
        >
          {rotulo}
        </label>
      </div>
      {erro ? (
        <p id={`${idDoCampo}-erro`} role="alert" className="text-sm font-semibold text-erro">
          {erro}
        </p>
      ) : null}
    </div>
  )
}
