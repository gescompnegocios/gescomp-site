export type Contratacao = {
  id: string
  tema_outro: string | null
  tema_slug: string | null
  encontros_total: number
  status: string
}
export type Encontro = { contratacao_id: string; status: string }
export type Horario = { inicio: string; fim: string }
export function contratacoesDisponiveis(
  contratacoes: Contratacao[],
  encontros: Encontro[],
): Contratacao[] {
  return contratacoes.filter(
    (c) =>
      !['cancelada', 'concluida'].includes(c.status) &&
      !encontros.some((e) => e.contratacao_id === c.id && e.status === 'agendado') &&
      encontros.filter(
        (e) => e.contratacao_id === c.id && ['agendado', 'realizado', 'falta'].includes(e.status),
      ).length < c.encontros_total,
  )
}
export function mensagemErro(mensagem: string): string {
  if (/não está mais disponível|acabou de ser reservado/i.test(mensagem))
    return 'Esse horário acabou de ser reservado. Escolha outro.'
  const permitidas = [
    'Faça login para agendar.',
    'Seu acesso está desativado.',
    'Mentoria não encontrada.',
    'Esta mentoria não aceita novos agendamentos.',
    'Você já tem um encontro agendado.',
    'Todos os encontros desta mentoria já foram usados.',
    'Você pediu a exclusão da conta. Enquanto o pedido está em análise, não é possível marcar novos encontros.',
  ]
  return permitidas.includes(mensagem)
    ? mensagem
    : 'Não foi possível confirmar a resposta. Confira se o encontro foi marcado antes de tentar novamente.'
}
export async function confirmar(
  api: {
    agendar: (c: string, h: string) => Promise<string>
    notificar: (id: string) => Promise<boolean>
  },
  contratacao: string,
  horario: string,
) {
  const id = await api.agendar(contratacao, horario)
  let avisado = false
  try {
    avisado = await api.notificar(id)
  } catch {
    /* A reserva já foi feita. */
  }
  return { id, avisado }
}
