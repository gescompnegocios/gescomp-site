import { useId, type ComponentProps } from 'react'
import { cn } from '@/lib/cn'
import { Campo } from './Campo'
import { classesDoControle, descreverCampo } from './campo-classes'

type PropsDoInput = Omit<ComponentProps<'input'>, 'id'> & {
  rotulo: string
  ajuda?: string
  erro?: string
  id?: string
}

export function Input({ rotulo, ajuda, erro, id, className, required, ...resto }: PropsDoInput) {
  const idGerado = useId()
  const idDoCampo = id ?? idGerado
  return (
    <Campo id={idDoCampo} rotulo={rotulo} ajuda={ajuda} erro={erro} obrigatorio={required}>
      <input
        id={idDoCampo}
        required={required}
        aria-invalid={erro ? true : undefined}
        aria-describedby={descreverCampo(idDoCampo, ajuda, erro)}
        className={cn(classesDoControle, className)}
        {...resto}
      />
    </Campo>
  )
}
