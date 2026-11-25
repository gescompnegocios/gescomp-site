import type { ReactNode } from 'react'
import { ROTAS } from '@/config/rotas'
import { cn } from '@/lib/cn'

/** Link para um texto legal que abre em outra aba (quem está no meio de um formulário não perde o que digitou). */
export function LinkLegal({ para, children }: { para: string; children: ReactNode }) {
  return (
    <a
      href={para}
      target="_blank"
      rel="noopener noreferrer"
      className="font-semibold underline underline-offset-4"
    >
      {children}
      <span className="sr-only"> (abre em uma nova aba)</span>
    </a>
  )
}

type Props = {
  /** Onde o aviso aparece: no funil só a privacidade; no cadastro, regras e privacidade. */
  contexto: 'funil' | 'cadastro'
  className?: string
}

/**
 * Frase com os links para /regras e /privacidade, visível nas telas do funil e do cadastro.
 * O aceite explícito (caixa de seleção) fica no formulário de cada tela; este aviso garante
 * que o texto possa ser lido antes de aceitar. Dentro do rótulo do aceite, use <LinkLegal />.
 */
export function AvisoLegal({ contexto, className }: Props) {
  return (
    <p className={cn('text-base text-texto-2', className)}>
      {contexto === 'funil' ? (
        <>
          Antes de enviar, leia a{' '}
          <LinkLegal para={ROTAS.privacidade}>Política de privacidade</LinkLegal>.
        </>
      ) : (
        <>
          Antes de concluir, leia as <LinkLegal para={ROTAS.regras}>Regras da mentoria</LinkLegal> e
          a <LinkLegal para={ROTAS.privacidade}>Política de privacidade</LinkLegal>.
        </>
      )}
    </p>
  )
}
