export const OUTRO_ASSUNTO = '__outro_assunto__'
export const LIMITE_DO_ASSUNTO = 100
export const LIMITE_DA_DUVIDA = 500

export type CamposDoEncontro = { tema: string; outro: string; duvida: string }
export type ErrosDosCamposDoEncontro = Partial<Record<keyof CamposDoEncontro, string>>
type TemaDoCatalogo = { slug: string; titulo: string; ativo: boolean }

export type AssuntoDoEncontro = { tema: string; temaSlug: string | null; duvida: string | null }

export function validarAssuntoDoEncontro(
  campos: CamposDoEncontro,
  catalogo: readonly TemaDoCatalogo[],
): { ok: true; assunto: AssuntoDoEncontro } | { ok: false; erros: ErrosDosCamposDoEncontro } {
  const erros: ErrosDosCamposDoEncontro = {}
  const outro = campos.outro.trim().replace(/\s+/g, ' ')
  const duvida = campos.duvida.trim()
  const tema = catalogo.find((item) => item.ativo && item.slug === campos.tema)

  if (!campos.tema) {
    erros.tema = 'Escolha o tema do encontro.'
  } else if (campos.tema === OUTRO_ASSUNTO) {
    if (!outro) erros.outro = 'Escreva o assunto que quer conversar.'
    else if (Array.from(outro).length > LIMITE_DO_ASSUNTO)
      erros.outro = `Use até ${LIMITE_DO_ASSUNTO} caracteres no assunto.`
  } else if (!tema) {
    erros.tema = 'Esse tema não está mais disponível. Escolha outro.'
  }

  if (Array.from(duvida).length > LIMITE_DA_DUVIDA)
    erros.duvida = `Use até ${LIMITE_DA_DUVIDA} caracteres na dúvida.`
  if (erros.tema || erros.outro || erros.duvida) return { ok: false, erros }
  return {
    ok: true,
    assunto: { tema: tema?.titulo ?? outro, temaSlug: tema?.slug ?? null, duvida: duvida || null },
  }
}
