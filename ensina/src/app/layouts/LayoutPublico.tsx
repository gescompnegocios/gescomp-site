import { Link, Outlet, useLocation } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { BotaoLink } from '@/components/ui/Button'
import { BotaoPreferenciasDeCookies } from '@/components/BannerCookies'
import { Marca } from '@/components/Marca'
import { RodapeDaMentoria } from '@/components/inicio/RodapeDaMentoria'
import { NOME_DO_APP, SITE_PRINCIPAL_URL } from '@/config/ambiente'
import { ROTAS } from '@/config/rotas'
import { useConfiguracaoPublica } from '@/features/contato/useWhatsAppDasMentorias'
import { lerIdentidadePublica } from '@/features/contato/identidade-publica'

export function LayoutPublico() {
  // A página inicial monta as próprias faixas de ponta a ponta; as demais usam a coluna centralizada.
  const identidade = lerIdentidadePublica(useConfiguracaoPublica().data)
  const caminho = useLocation().pathname
  const ehPaginaInicial = caminho === ROTAS.inicio
  const ehLogin = caminho === ROTAS.entrar
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-botao focus:bg-superficie focus:px-4 focus:py-3 focus:font-semibold"
      >
        Ir para o conteúdo
      </a>
      <header className="border-b border-linha bg-superficie">
        <div className="mx-auto flex min-h-[68px] w-full max-w-pagina items-center justify-between gap-4 px-4 sm:px-6">
          <Marca />
          {!ehPaginaInicial && !ehLogin && (
            <BotaoLink
              to={ROTAS.entrar}
              reloadDocument
              variante="contorno"
              className="shrink-0 px-4 text-base whitespace-nowrap"
            >
              Área do aluno
            </BotaoLink>
          )}
        </div>
      </header>

      <main
        id="conteudo"
        tabIndex={-1}
        className={cn(
          'flex-1 outline-none',
          !ehPaginaInicial && 'mx-auto w-full max-w-pagina px-4 py-10 sm:px-6 sm:py-14',
        )}
      >
        <Outlet />
      </main>

      {ehLogin ? (
        <RodapeDaMentoria />
      ) : (
        !ehPaginaInicial && (
          <footer className="border-t border-linha bg-superficie">
            <nav
              aria-label="Rodapé"
              className="mx-auto flex w-full max-w-pagina flex-wrap gap-x-6 gap-y-1 px-4 py-6 sm:px-6"
            >
              <Link to={ROTAS.regras} className="inline-flex min-h-12 items-center">
                Regras da mentoria
              </Link>
              <Link to={ROTAS.privacidade} className="inline-flex min-h-12 items-center">
                Privacidade
              </Link>
              <Link to={ROTAS.cookies} className="inline-flex min-h-12 items-center">
                Cookies
              </Link>
              <Link to={ROTAS.seusDireitos} className="inline-flex min-h-12 items-center">
                Seus direitos (LGPD)
              </Link>
              <BotaoPreferenciasDeCookies className="inline-flex min-h-12 items-center text-petroleo underline" />
              <a href={SITE_PRINCIPAL_URL} className="inline-flex min-h-12 items-center">
                Site da GESCOMP
              </a>
            </nav>
            <p className="mx-auto w-full max-w-pagina px-4 pb-6 text-sm text-texto-2 sm:px-6">
              {identidade ? (
                <>
                  {identidade.nome} · {identidade.razaoSocial} · CNPJ {identidade.cnpj}
                </>
              ) : (
                NOME_DO_APP
              )}
            </p>
          </footer>
        )
      )}
    </div>
  )
}
