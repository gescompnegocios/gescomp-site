import { ChevronDown } from 'lucide-react'
import { useId, type ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { Campo } from './Campo'
import { classesDoControle, descreverCampo } from './campo-classes'

type PropsDoSelect = Omit<ComponentProps<'select'>, 'id'> & {
  rotulo: string
  ajuda?: string
  erro?: string
  id?: string
}

export function Select({
  rotulo,
  ajuda,
  erro,
  id,
  className,
  required,
  children,
  ...resto
}: PropsDoSelect) {
  const idGerado = useId()
  const idDoCampo = id ?? idGerado
  return (
    <Campo id={idDoCampo} rotulo={rotulo} ajuda={ajuda} erro={erro} obrigatorio={required}>
      <div className="relative">
        <select
          id={idDoCampo}
          required={required}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descreverCampo(idDoCampo, ajuda, erro)}
          className={cn(classesDoControle, 'appearance-none pr-11', className)}
          {...resto}
        >
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-texto-2"
          aria-hidden="true"
        />
      </div>
    </Campo>
  )
}
