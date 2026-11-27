export function situacao(
  agendado: boolean,
  semMaterial: boolean,
  status: string,
): 'agendado' | 'material' | 'concluida' | 'agendar' {
  if (agendado) return 'agendado'
  if (semMaterial) return 'material'
  if (status === 'concluida') return 'concluida'
  return 'agendar'
}
export function zoomDisponivel(inicio: number, agora: number): boolean {
  return agora >= inicio - 15 * 60000 && agora <= inicio + 2 * 3600000
}
