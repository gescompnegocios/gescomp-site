/** Estado exclusivamente fictício, compartilhado pelas telas simuladas no mesmo navegador. */
export type EncontroSimulado = {
  id: string
  contratacao: string
  aluno: string
  tema: string
  temaSlug?: string | null
  duvida?: string | null
  inicio: string
  fim: string
  status: 'agendado' | 'realizado' | 'falta' | 'cancelado'
  remarcacoes: number
  link: string
}
export const CHAVE_DOS_ENCONTROS_SIMULADOS = 'gescomp-ensina-encontros-simulados-v1'
export function lerEncontros(): EncontroSimulado[] {
  try {
    return JSON.parse(
      localStorage.getItem(CHAVE_DOS_ENCONTROS_SIMULADOS) ?? '[]',
    ) as EncontroSimulado[]
  } catch {
    return []
  }
}
export function salvarEncontros(encontros: EncontroSimulado[]): void {
  localStorage.setItem(CHAVE_DOS_ENCONTROS_SIMULADOS, JSON.stringify(encontros))
}
function validar(encontros: EncontroSimulado[], inicio: string, fim: string, id = ''): void {
  const a = Date.parse(inicio),
    b = Date.parse(fim)
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a)
    throw new Error('Informe um horário válido.')
  if (
    encontros.some(
      (e) =>
        e.id !== id && e.status === 'agendado' && a < Date.parse(e.fim) && b > Date.parse(e.inicio),
    )
  )
    throw new Error('Este horário está ocupado.')
}
export function criarEncontro(
  encontros: EncontroSimulado[],
  contratacao: string,
  inicio: string,
): EncontroSimulado {
  const fim = new Date(Date.parse(inicio) + 90 * 60000).toISOString()
  validar(encontros, inicio, fim)
  return {
    id: `sim-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    contratacao,
    aluno: contratacao === 'simulado' ? 'Aluno de exemplo' : 'Bruno Martins',
    tema: contratacao === 'simulado' ? 'Mentoria de exemplo' : 'EFD-Reinf',
    inicio,
    fim,
    status: 'agendado',
    remarcacoes: 0,
    link: '',
  }
}
export function moverEncontro(
  encontros: EncontroSimulado[],
  id: string,
  inicio: string,
  fim?: string,
): EncontroSimulado[] {
  const encontro = encontros.find((e) => e.id === id)
  if (!encontro) throw new Error('Encontro não encontrado.')
  const novoFim =
    fim ??
    new Date(
      Date.parse(inicio) + Date.parse(encontro.fim) - Date.parse(encontro.inicio),
    ).toISOString()
  validar(encontros, inicio, novoFim, id)
  return encontros.map((e) =>
    e.id === id ? { ...e, inicio, fim: novoFim, remarcacoes: e.remarcacoes + 1 } : e,
  )
}
