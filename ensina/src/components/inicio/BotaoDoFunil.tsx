import { ArrowRight } from 'lucide-react'
import { useSyncExternalStore, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { BotaoLink } from '@/components/ui/Button'
import { ROTAS } from '@/config/rotas'
import { consentimentoDoNavegador } from '@/lib/consentimento-cookies'
import { parametrosDeCampanha } from '@/lib/utm'

/**
 * Botão de ação da página: sempre leva ao funil e leva junto os parâmetros de campanha (UTMs;
 * o fbclid só com o aceite de cookies) da visita, para o funil saber de qual anúncio a pessoa veio.
 */
export function BotaoDoFunil({ children, className }: { children: ReactNode; className?: string }) {
  const { search } = useLocation()
  const escolha = useSyncExternalStore(
    consentimentoDoNavegador.assinar,
    consentimentoDoNavegador.escolha,
  )
  return (
    <BotaoLink
      to={{ pathname: ROTAS.funil, search: parametrosDeCampanha(search, escolha === 'aceito') }}
      tamanho="grande"
      className={className}
      data-acao="funil"
    >
      {children}
      <ArrowRight className="size-5" aria-hidden="true" />
    </BotaoLink>
  )
}
