import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import {
  ContextoDeAvisosReact,
  type ContextoDeAvisos,
  type NovoAviso,
  type TipoDeAviso,
} from './toast-contexto'

type Aviso = NovoAviso & { id: number; tipo: TipoDeAviso }

const DURACAO_MS = 6000
const DURACAO_ERRO_MS = 10000

const estilos: Record<TipoDeAviso, string> = {
  info: 'border-petroleo',
  sucesso: 'border-sucesso',
  erro: 'border-erro',
}

const icones = {
  info: Info,
  sucesso: CheckCircle2,
  erro: AlertCircle,
} as const

const coresDoIcone: Record<TipoDeAviso, string> = {
  info: 'text-petroleo',
  sucesso: 'text-sucesso',
  erro: 'text-erro',
}

function ItemDeAviso({ aviso, onFechar }: { aviso: Aviso; onFechar: (id: number) => void }) {
  const Icone = icones[aviso.tipo]

  useEffect(() => {
    const tempo = window.setTimeout(
      () => onFechar(aviso.id),
      aviso.tipo === 'erro' ? DURACAO_ERRO_MS : DURACAO_MS,
    )
    return () => window.clearTimeout(tempo)
  }, [aviso.id, aviso.tipo, onFechar])

  return (
    <div
      role={aviso.tipo === 'erro' ? 'alert' : 'status'}
      className={cn(
        'pointer-events-auto flex items-start gap-3 rounded-botao border-l-4 bg-superficie p-4 shadow-elevada',
        estilos[aviso.tipo],
      )}
    >
      <Icone
        className={cn('mt-0.5 size-5 shrink-0', coresDoIcone[aviso.tipo])}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-texto">{aviso.titulo}</p>
        {aviso.descricao ? <p className="mt-0.5 text-sm text-texto-2">{aviso.descricao}</p> : null}
      </div>
      <button
        type="button"
        onClick={() => onFechar(aviso.id)}
        aria-label="Fechar aviso"
        className="-mt-2 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-botao text-texto-2 hover:bg-agua"
      >
        <X className="size-5" aria-hidden="true" />
      </button>
    </div>
  )
}

export function ProvedorDeAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([])

  const fechar = useCallback((id: number) => {
    setAvisos((atuais) => atuais.filter((a) => a.id !== id))
  }, [])

  const contexto = useMemo<ContextoDeAvisos>(
    () => ({
      mostrar: (novo) => {
        const id = Date.now() + Math.random()
        setAvisos((atuais) => [...atuais.slice(-3), { ...novo, id, tipo: novo.tipo ?? 'info' }])
      },
    }),
    [],
  )

  return (
    <ContextoDeAvisosReact value={contexto}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md flex-col gap-3 sm:right-4 sm:left-auto sm:mx-0"
        aria-label="Avisos"
      >
        {avisos.map((aviso) => (
          <ItemDeAviso key={aviso.id} aviso={aviso} onFechar={fechar} />
        ))}
      </div>
    </ContextoDeAvisosReact>
  )
}
