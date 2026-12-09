/**
 * Endereço do vídeo de apresentação.
 * - `VITE_VIDEO_URL` (https://... ou um caminho do próprio site) vence quando existe.
 * - Sem ela, tenta `/video-apresentacao.mp4`. Esse arquivo NÃO vai para o repositório
 *   (ver `.gitignore`); a página confere se ele existe de verdade antes de mostrar o player.
 */
export const VIDEO_PADRAO = '/video-apresentacao.mp4'

export type FonteDoVideo = {
  url: string
  /** true: o endereço veio da configuração e não precisa ser conferido. */
  confirmado: boolean
}

export function enderecoDoVideo(configurado: string | undefined): FonteDoVideo {
  const valor = (configurado ?? '').trim()
  const valido = /^https:\/\/\S+$/.test(valor) || /^\/(?!\/)\S*$/.test(valor)
  return valido ? { url: valor, confirmado: true } : { url: VIDEO_PADRAO, confirmado: false }
}

/**
 * O fallback de SPA da hospedagem responde 200 com HTML para qualquer caminho que não existe,
 * então só o tipo "video/*" prova que o arquivo está lá.
 */
export function respostaEhVideo(status: number, tipo: string | null): boolean {
  return status >= 200 && status < 300 && (tipo ?? '').toLowerCase().startsWith('video/')
}

/** Aceita somente arquivos de vídeo HTTPS na mesma origem do site. */
export function videoPermitido(valor: unknown, origem: string): string | undefined {
  if (typeof valor !== 'string') return undefined
  try {
    const url = new URL(valor.trim())
    if (url.protocol !== 'https:' || url.origin !== origem || url.username || url.password)
      return undefined
    if (!/\.(mp4|webm)$/i.test(url.pathname)) return undefined
    return url.href
  } catch {
    return undefined
  }
}

/** Extrai a URL de apresentação ou deixa a página usar o fallback. */
export function lerVideoPublico(dados: unknown, origem: string): string | undefined {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return undefined
  return videoPermitido((dados as Record<string, unknown>).video_apresentacao_url, origem)
}

/**
 * Vídeo público da VSL. Aceita o arquivo direto do próprio site, sem credenciais
 * ou parâmetros temporários. A exceção HTTP é exclusiva da prévia offline no loopback.
 */
export function videoDaVslPermitido(
  valor: unknown,
  origem: string,
  previaLocal = false,
): string | undefined {
  if (typeof valor !== 'string') return undefined
  try {
    const url = new URL(valor.trim())
    if (url.origin !== origem || url.username || url.password || url.search || url.hash)
      return undefined
    if (
      previaLocal &&
      url.protocol === 'http:' &&
      ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) &&
      (/\.(mp4|webm)$/i.test(url.pathname) || url.pathname === '/compra/midia')
    )
      return url.href
    return videoPermitido(valor, origem)
  } catch {
    return undefined
  }
}

/** Extrai apenas a configuração pública do vídeo inicial, nunca a do questionário. */
export function lerVideoDaVslPublico(
  dados: unknown,
  origem: string,
  previaLocal = false,
): string | undefined {
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return undefined
  return videoDaVslPermitido(
    (dados as Record<string, unknown>).video_apresentacao_url,
    origem,
    previaLocal,
  )
}
