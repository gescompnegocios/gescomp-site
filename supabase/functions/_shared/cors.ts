/**
 * CORS das Edge Functions do app: só a origem de `PUBLIC_SITE_URL` é aceita.
 * Chamadas sem cabeçalho `Origin` (servidor para servidor, como o Cron) não são navegador e
 * não dependem de CORS; a proteção delas é o JWT ou o segredo próprio da função.
 */

export const CABECALHOS_PERMITIDOS = 'authorization, x-client-info, apikey, content-type'

/** Devolve a origem normalizada de `PUBLIC_SITE_URL` (ou null se estiver ausente ou inválida). */
export function origemDoSite(publicSiteUrl: string | undefined): string | null {
  if (!publicSiteUrl) return null
  try {
    const url = new URL(publicSiteUrl)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return url.origin
  } catch {
    return null
  }
}

/** A origem da requisição é a do site? Comparação exata, sem curinga. */
export function origemPermitida(origem: string | null, publicSiteUrl: string | undefined): boolean {
  const permitida = origemDoSite(publicSiteUrl)
  return permitida !== null && origem !== null && origem === permitida
}

/** Cabeçalhos de CORS da resposta. Origem não permitida não recebe `Access-Control-Allow-Origin`. */
export function cabecalhosCors(
  req: Request,
  publicSiteUrl: string | undefined,
): Record<string, string> {
  const cabecalhos: Record<string, string> = {
    Vary: 'Origin',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  }
  const origem = req.headers.get('Origin')
  if (origemPermitida(origem, publicSiteUrl) && origem) {
    cabecalhos['Access-Control-Allow-Origin'] = origem
    cabecalhos['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
    cabecalhos['Access-Control-Allow-Headers'] = CABECALHOS_PERMITIDOS
    cabecalhos['Access-Control-Max-Age'] = '600'
  }
  return cabecalhos
}

/** Resposta JSON com os cabeçalhos de CORS. */
export function respostaJson(
  corpo: unknown,
  status: number,
  cabecalhos: Record<string, string>,
): Response {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...cabecalhos, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

/** Resposta ao preflight (OPTIONS). Origem de fora do site: 403. */
export function responderOpcoes(req: Request, publicSiteUrl: string | undefined): Response {
  const cabecalhos = cabecalhosCors(req, publicSiteUrl)
  if (!('Access-Control-Allow-Origin' in cabecalhos)) {
    return respostaJson({ erro: 'Origem não permitida.' }, 403, cabecalhos)
  }
  return new Response(null, { status: 204, headers: cabecalhos })
}
