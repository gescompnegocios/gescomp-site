import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { ROTAS } from '@/config/rotas'
import { seoDaRota } from '@/config/seo'
import {
  consentimentoDoNavegador as consentimento,
  deveMostrarBanner,
} from '@/lib/consentimento-cookies'
import { pixel } from '@/lib/pixel'

/**
 * Faixa de cookies (opt-in, T-051). Só aparece se o Meta Pixel está configurado e a pessoa ainda não
 * escolheu (ou pediu para rever pelo rodapé). Não bloqueia a página: é uma região fixa no rodapé da tela,
 * e "Aceitar" e "Recusar" têm o mesmo peso visual.
 */
export function BannerCookies() {
  const { pathname } = useLocation()
  const escolha = useSyncExternalStore(consentimento.assinar, consentimento.escolha)
  const reaberto = useSyncExternalStore(consentimento.assinar, consentimento.reaberto)
  const mostrar = deveMostrarBanner({
    pixelAtivo: pixel.ativo,
    escolha,
    reaberto,
    rotaPublica: seoDaRota(pathname).rastrear,
  })
  const regiao = useRef<HTMLElement>(null)

  // Reaberto pelo rodapé: leva o foco para a faixa, para quem usa teclado ou leitor de tela.
  useEffect(() => {
    if (reaberto) regiao.current?.focus()
  }, [reaberto])

  // A faixa é fixa e cobriria o fim da página (rodapé e botões): reserva o espaço dela enquanto aparece.
  useLayoutEffect(() => {
    const el = regiao.current
    if (!mostrar || !el) return
    const reservar = () => {
      document.body.style.paddingBottom = `${el.offsetHeight}px`
    }
    reservar()
    window.addEventListener('resize', reservar)
    return () => {
      window.removeEventListener('resize', reservar)
      document.body.style.paddingBottom = ''
    }
  }, [mostrar])

  if (!mostrar) return null
  return (
    <section
      ref={regiao}
      tabIndex={-1}
      aria-labelledby="titulo-cookies"
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-petroleo bg-superficie shadow-elevada outline-none"
    >
      <div className="mx-auto flex w-full max-w-pagina flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
        <div className="max-w-prose">
          <h2 id="titulo-cookies" className="text-base font-semibold">
            Cookies e privacidade
          </h2>
          <p className="mt-1 text-base text-texto-2">
            Usamos o Meta Pixel (Facebook e Instagram) para medir os anúncios da mentoria, mas só se
            você aceitar. Recusando, nada é enviado à Meta e o site funciona do mesmo jeito.{' '}
            <Link to={ROTAS.cookies} className="font-semibold underline">
              Saiba mais
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <Button
            variante="contorno"
            className="flex-1 sm:min-w-32 sm:flex-none"
            onClick={() => consentimento.definir('recusado')}
          >
            Recusar
          </Button>
          <Button
            variante="contorno"
            className="flex-1 sm:min-w-32 sm:flex-none"
            onClick={() => consentimento.definir('aceito')}
          >
            Aceitar
          </Button>
        </div>
      </div>
    </section>
  )
}

/** Botão de texto do rodapé que reabre a faixa ("Preferências de cookies"). Some se não há Pixel. */
export function BotaoPreferenciasDeCookies({ className }: { className?: string }) {
  if (!pixel.ativo) return null
  return (
    <button type="button" className={className} onClick={() => consentimento.reabrir()}>
      Preferências de cookies
    </button>
  )
}
