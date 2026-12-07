/** Depois de um envio com erro, leva o foco ao primeiro campo marcado como inválido (espera o React pintar o erro). */
export function focarPrimeiroErro(formulario: HTMLElement | null): void {
  requestAnimationFrame(() =>
    formulario?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
  )
}
