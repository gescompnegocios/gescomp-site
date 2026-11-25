import { AGENDA_SIMULADA } from './cliente'

/** Faixa discreta que lembra que os dados são fictícios (só aparece com a simulação ligada). */
export function AvisoDeDemonstracao() {
  if (!AGENDA_SIMULADA) return null
  return (
    <p className="mt-4 border-l-4 border-borda-campo pl-3 text-sm text-texto-2">
      <strong className="text-texto">Modo de demonstração:</strong> dados fictícios, em memória.
      Nada é lido nem gravado no banco.
    </p>
  )
}
