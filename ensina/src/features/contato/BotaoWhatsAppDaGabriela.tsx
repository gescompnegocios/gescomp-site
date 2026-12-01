import type { ReactNode } from 'react'
import { BotaoLinkExterno } from '@/components/ui/Button'
import { useWhatsAppDasMentorias } from './useWhatsAppDasMentorias'

type Props = {
  fallback?: ReactNode
  texto?: string
  children?: string
  className?: string
  variante?: 'primario' | 'contorno'
}

/** Botão "Falar pelo WhatsApp" com o número configurado no painel; some se não houver número. */
export function BotaoWhatsAppDaGabriela({
  fallback = null,
  texto,
  className,
  children = 'Falar pelo WhatsApp',
  variante = 'contorno',
}: Props) {
  const { link } = useWhatsAppDasMentorias()
  const endereco = link(texto)
  if (!endereco) return fallback
  return (
    <BotaoLinkExterno
      href={endereco}
      target="_blank"
      rel="noopener noreferrer"
      variante={variante}
      className={className}
    >
      {children}
    </BotaoLinkExterno>
  )
}
