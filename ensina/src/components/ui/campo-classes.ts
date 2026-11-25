/** Valor de aria-describedby conforme haja ajuda e/ou erro. */
export function descreverCampo(id: string, ajuda?: string, erro?: string): string | undefined {
  const ids = [ajuda ? `${id}-ajuda` : null, erro ? `${id}-erro` : null].filter(Boolean)
  return ids.length > 0 ? ids.join(' ') : undefined
}

/** Classes comuns dos controles de texto. */
export const classesDoControle =
  'min-h-12 w-full rounded-botao border border-borda-campo bg-superficie px-4 text-base text-texto ' +
  'placeholder:text-texto-2/70 disabled:cursor-not-allowed disabled:bg-campo disabled:opacity-70 ' +
  'aria-[invalid=true]:border-2 aria-[invalid=true]:border-erro'
