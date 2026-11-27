import { escolherVideoDoFunil } from '../../funil/video.ts'

export function videoParaSalvar(texto: string, origem: string): string | null {
  if (!texto.trim()) return null
  const video = escolherVideoDoFunil(texto, null, origem)
  if (!video) throw new Error('Use uma URL HTTPS de vídeo MP4 ou WebM deste site.')
  return video
}
