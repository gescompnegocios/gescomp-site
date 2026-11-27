import { videoPermitido } from '../../lib/video.ts'

/** Um video especifico do tema tem prioridade sobre o video geral. */
export function escolherVideoDoFunil(tema: unknown, geral: unknown, origem: string): string | undefined {
  return videoPermitido(tema, origem) ?? videoPermitido(geral, origem)
}
