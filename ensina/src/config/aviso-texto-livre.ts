/**
 * Aviso dos campos de texto livre do aluno (política de privacidade, seção 5.2; LGPD art. 11 e art. 6º, III).
 * Cada campo de texto livre mostra este aviso e o liga ao campo com `aria-describedby`.
 * Os componentes `Input` e `Textarea` já ligam a `ajuda` ao campo: use `comAvisoDeTextoLivre`.
 */
export const AVISO_TEXTO_LIVRE =
  'Não escreva dados sensíveis (saúde, religião, etc.) nem dados de outras pessoas.'

/** Junta a ajuda própria do campo (se houver) ao aviso. */
export const comAvisoDeTextoLivre = (ajuda?: string): string =>
  ajuda ? `${ajuda} ${AVISO_TEXTO_LIVRE}` : AVISO_TEXTO_LIVRE

/** `id` do aviso do campo "dificuldade" do funil (textarea própria, fora do `Textarea` comum). */
export const ID_AVISO_DIFICULDADE = 'aviso-dificuldade'
