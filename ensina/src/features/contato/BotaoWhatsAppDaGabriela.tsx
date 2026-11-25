import { BotaoLinkExterno } from '@/components/ui/Button'
import { useWhatsAppDasMentorias } from './useWhatsAppDasMentorias'

type Props = {
  texto?: string
  children?: string
  variante?: 'primario' | 'contorno'
}

/** Botão "Falar pelo WhatsApp" com o número configurado no painel; some se não houver número. */
export function BotaoWhatsAppDaGabriela({
  texto,
  children = 'Falar pelo WhatsApp',
  variante = 'contorno',
}: Props) {
  const { link } = useWhatsAppDasMentorias()
  const endereco = link(texto)
  if (!endereco) return null
  return (
    <BotaoLinkExterno href={endereco} target="_blank" rel="noopener noreferrer" variante={variante}>
      {children}
    </BotaoLinkExterno>
  )
}
