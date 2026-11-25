import { useId, type ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { Campo } from './Campo'
import { classesDoControle, descreverCampo } from './campo-classes'

type PropsDoTextarea = Omit<ComponentProps<'textarea'>, 'id'> & {
  rotulo: string
  ajuda?: string
  erro?: string
  id?: string
}

export function Textarea({
  rotulo,
  ajuda,
  erro,
  id,
  className,
  required,
  rows = 4,
  ...resto
}: PropsDoTextarea) {
  const idGerado = useId()
  const idDoCampo = id ?? idGerado
  return (
    <Campo id={idDoCampo} rotulo={rotulo} ajuda={ajuda} erro={erro} obrigatorio={required}>
      <textarea
        id={idDoCampo}
        rows={rows}
        required={required}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descreverCampo(idDoCampo, ajuda, erro)}
        className={cn(classesDoControle, 'min-h-28 resize-y py-3', className)}
        {...resto}
      />
    </Campo>
  )
}
