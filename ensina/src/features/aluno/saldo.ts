import { contratacoesDisponiveis, type Encontro } from './agendamento/api.ts'

type Contrato = Parameters<typeof contratacoesDisponiveis>[0][number]
type Registro = Encontro & { id: string }

export function saldoDeEncontros(contratos: Contrato[], registros: Registro[]) {
  const encontros = Array.from(new Map(registros.map((item) => [item.id, item])).values())
  const ativos = contratos.filter((c) => !['cancelada', 'concluida'].includes(c.status))
  const restantes = ativos.reduce(
    (total, c) =>
      total +
      Math.max(
        0,
        c.encontros_total -
          encontros.filter(
            (e) =>
              e.contratacao_id === c.id && ['agendado', 'realizado', 'falta'].includes(e.status),
          ).length,
      ),
    0,
  )
  const ids = new Set(contratos.filter((c) => c.status !== 'cancelada').map((c) => c.id))
  const agendados = encontros.filter(
    (e) => ids.has(e.contratacao_id) && e.status === 'agendado',
  ).length
  return {
    disponiveis: restantes,
    agendados,
    podeAgendar: contratacoesDisponiveis(ativos, encontros).length > 0,
  }
}
