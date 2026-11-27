export const filas = [
  ['interessados', 'Novos interessados'],
  ['aguardando', 'Aguardando agendamento'],
  ['hoje', 'Encontros hoje'],
  ['semana', 'Encontros na semana'],
  ['materiais', 'Materiais pendentes'],
  ['falhas', 'E-mails com falha'],
] as const

export type Fila = (typeof filas)[number][0] | 'proximos' | 'ultimos'

export type ItemResumo = {
  id: string
  alunoId: string | null
  titulo: string
  descricao: string
  quando: string
  alerta: boolean
}

export type Resumo = Partial<Record<Fila, { total: number; itens: ItemResumo[] }>>
