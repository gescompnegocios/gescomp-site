import { escolherVideoDoFunil } from '../../funil/video.ts'
import type { MudancasDasConfiguracoes } from './tipos.ts'

export type CamposDeVideos = { apresentacao: string; convencimento: string }

export function validarVideo(texto: string, origem: string): boolean {
  return !texto.trim() || Boolean(escolherVideoDoFunil(texto, null, origem))
}

export function mudancasDeVideos(
  campos: CamposDeVideos,
  origem: string,
): MudancasDasConfiguracoes | null {
  if (!validarVideo(campos.apresentacao, origem) || !validarVideo(campos.convencimento, origem))
    return null
  return {
    video_apresentacao_url: campos.apresentacao.trim() || null,
    video_convencimento_url: campos.convencimento.trim() || null,
  }
}
