import { Eye, EyeOff } from 'lucide-react'
import { useId, useState, type ComponentProps } from 'react'
import { Campo } from '@/components/ui/Campo'
import { classesDoControle, descreverCampo } from '@/components/ui/campo-classes'
import { cn } from '@/lib/cn'

type Props = Omit<ComponentProps<'input'>, 'id' | 'type'> & {
  rotulo: string
  ajuda?: string
  erro?: string
  id?: string
}

/** Campo de senha com botão de mostrar e ocultar (alvo de 48 px, rótulo para leitor de tela). */
export function CampoDeSenha({ rotulo, ajuda, erro, id, className, required, ...resto }: Props) {
  const idGerado = useId()
  const idDoCampo = id ?? idGerado
  const [visivel, setVisivel] = useState(false)
  return (
    <Campo id={idDoCampo} rotulo={rotulo} ajuda={ajuda} erro={erro} obrigatorio={required}>
      <div className="relative">
        <input
          id={idDoCampo}
          type={visivel ? 'text' : 'password'}
          required={required}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descreverCampo(idDoCampo, ajuda, erro)}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={cn(classesDoControle, 'pr-14', className)}
          {...resto}
        />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
          aria-pressed={visivel}
          className="absolute top-1/2 right-0 inline-flex size-12 -translate-y-1/2 items-center justify-center rounded-botao bg-transparent text-petroleo focus-visible:outline-2 focus-visible:outline-offset-[-4px]"
        >
          {visivel ? (
            <EyeOff className="size-5" aria-hidden="true" />
          ) : (
            <Eye className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>
    </Campo>
  )
}
