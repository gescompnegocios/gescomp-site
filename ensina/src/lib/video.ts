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
