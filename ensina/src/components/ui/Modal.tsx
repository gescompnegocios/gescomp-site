import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type LadoDoPainel = 'centro' | 'direita' | 'direita-larga' | 'esquerda'

type PropsDoModal = {
  aberto: boolean
  onFechar: () => void
  titulo: string
  lado?: LadoDoPainel
  children: ReactNode
}

const posicoes: Record<LadoDoPainel, string> = {
  centro:
    'm-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] rounded-card shadow-elevada',
  direita: 'my-0 mr-0 ml-auto h-dvh max-h-none w-[min(26rem,100vw)] max-w-none rounded-none',
  'direita-larga':
    'my-0 mr-0 ml-auto h-dvh max-h-none w-[min(40rem,100vw)] max-w-none rounded-none',
  esquerda: 'my-0 mr-auto ml-0 h-dvh max-h-none w-[min(22rem,100vw)] max-w-none rounded-none',
}

/**
 * Janela sobre a página, feita com o elemento nativo <dialog>:
 * o navegador cuida do foco preso, da tecla Esc e de esconder o resto para leitores de tela.
 */
export function Modal({ aberto, onFechar, titulo, lado = 'centro', children }: PropsDoModal) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialogo = ref.current
    if (!dialogo) return
    if (aberto && !dialogo.open) dialogo.showModal()
    if (!aberto && dialogo.open) dialogo.close()
  }, [aberto])

  useEffect(() => {
    if (!aberto) return
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = anterior
    }
  }, [aberto])

  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onClose={(evento) => {
        // O React repassa `close` aos <dialog> de fora (janela dentro de janela): sem isto, fechar a
        // de dentro fecharia também a da ficha.
        evento.stopPropagation()
        onFechar()
      }}
      onClick={(evento) => {
        // Clique fora do conteúdo (no fundo escurecido) fecha a janela.
        if (evento.target === evento.currentTarget) onFechar()
      }}
      className={cn(
        'overflow-y-auto bg-superficie p-0 text-texto backdrop:bg-petroleo-escuro/55',
        posicoes[lado],
      )}
    >
      {aberto ? (
        <div className="flex min-h-full flex-col">
          <div className="flex items-center justify-between gap-4 border-b border-linha px-6 py-3">
            <h2 className="min-w-0 text-h3 break-words">{titulo}</h2>
            <button
              type="button"
              onClick={onFechar}
              aria-label="Fechar"
              className="-mr-3 inline-flex size-12 shrink-0 items-center justify-center rounded-botao text-petroleo hover:bg-agua"
            >
              <X className="size-6" aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 px-6 py-5">{children}</div>
        </div>
      ) : null}
    </dialog>
  )
}

/** Painel lateral (ficha, menu). Mesmo comportamento do Modal, encostado na borda da tela. */
export function Sheet({
  lado = 'direita',
  ...resto
}: Omit<PropsDoModal, 'lado'> & { lado?: Exclude<LadoDoPainel, 'centro'> }) {
  return <Modal lado={lado} {...resto} />
}
