import { useEffect, useSyncExternalStore } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { BannerCookies } from '@/components/BannerCookies'
import { NOME_DO_APP } from '@/config/ambiente'
import { seoDaRota } from '@/config/seo'
import { definirCanonical, definirMeta } from '@/lib/meta-tags'
import { consentimentoDoNavegador } from '@/lib/consentimento-cookies'
import { pixel } from '@/lib/pixel'

/**
 * Raiz de todas as rotas. Em cada mudança de página:
 * 1. ajusta as tags de SEO do <head> (título, descrição, robots, canonical e Open Graph);
 * 2. avisa o Meta Pixel (PageView e ViewContent), só nas páginas públicas, sem dados pessoais e com o aceite de cookies;
 * 3. mostra a faixa de cookies quando o Pixel está configurado e ainda não há escolha.
 */
export function RaizDoApp() {
  const { pathname } = useLocation()
  // Após o aceite, a página atual ainda não foi contada: o efeito abaixo roda de novo e conta.
  const escolhaDeCookies = useSyncExternalStore(
    consentimentoDoNavegador.assinar,
    consentimentoDoNavegador.escolha,
  )

  useEffect(() => {
    const seo = seoDaRota(pathname)
    if (seo.titulo) document.title = seo.titulo
    const titulo = seo.titulo ?? document.title
    definirMeta('name', 'description', seo.descricao)
    definirMeta('name', 'robots', seo.indexar ? null : 'noindex, nofollow')
    definirCanonical(seo.canonical)
    definirMeta('property', 'og:title', titulo)
    definirMeta('property', 'og:description', seo.descricao)
    definirMeta('property', 'og:url', seo.canonical)
    definirMeta('property', 'og:site_name', NOME_DO_APP)
    definirMeta('property', 'og:type', 'website')
    definirMeta('property', 'og:locale', 'pt_BR')
    definirMeta('name', 'twitter:card', 'summary')
  }, [pathname])

  useEffect(() => {
    const seo = seoDaRota(pathname)
    if (!seo.rastrear) return
    // pageView() devolve false se a página já foi contada (StrictMode roda o efeito duas vezes).
    if (pixel.pageView(pathname) && seo.viewContent) pixel.viewContent(seo.viewContent)
  }, [pathname, escolhaDeCookies])

  return (
    <>
      {/* Antes do conteúdo no DOM: quem navega por teclado ou leitor de tela encontra a escolha primeiro. */}
      <BannerCookies />
      <Outlet />
    </>
  )
}
