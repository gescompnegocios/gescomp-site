import { FUSO_HORARIO } from '../../lib/datas.ts'
import { CHAVE_DOS_ENCONTROS_SIMULADOS } from '../painel/agenda/encontros-simulados.ts'
import { CHAVE_DOS_ALUNOS_SIMULADOS } from '../painel/alunos/chave-simulada.ts'
import {
  obterAlunosSimulados,
  type ArmazenamentoDosAlunos,
} from '../painel/alunos/estado-simulado.ts'
import type { Aluno, Contratacao } from '../painel/alunos/tipos.ts'

export const CHAVE_REEMBOLSOS = 'gescomp-ensina-reembolsos-simulados-v1'
export type ReembolsoDeTeste = {
  pedido: string
  aluno: string
  solicitadoEm: string
  status: 'solicitado' | 'em_revisao' | 'devolvido'
  motivo?: string
  devolvidoEm?: string
}

const DIA = 86_400_000
const DATA_CIVIL = /^\d{4}-\d{2}-\d{2}$/
const calendario = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO_HORARIO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function diaCivil(valor: string | Date): number {
  const civil = typeof valor === 'string' && DATA_CIVIL.test(valor)
  const data =
    valor instanceof Date ? valor : civil ? new Date(valor + 'T00:00:00Z') : new Date(valor)
  if (!Number.isFinite(+data)) return NaN
  if (civil && data.toISOString().slice(0, 10) !== valor) return NaN
  return civil ? +data / DIA : Date.parse(calendario.format(data) + 'T00:00:00Z') / DIA
}

/** Prazo da solicitação pelo atalho; não limita quando o painel pode analisar um pedido já recebido. */
export function noPrazoParaSolicitar(
  pagoEm?: string | null,
  referencia: Date | string = new Date(),
) {
  if (!pagoEm) return false
  const dias = diaCivil(referencia) - diaCivil(pagoEm)
  return dias >= 0 && dias <= 7
}

export function lerReembolsos(armazenamento: Pick<Storage, 'getItem'>): ReembolsoDeTeste[] {
  try {
    const dados: unknown = JSON.parse(armazenamento.getItem(CHAVE_REEMBOLSOS) ?? '[]')
    if (!Array.isArray(dados)) return []
    return dados.filter(
      (item) =>
        (item?.status === 'solicitado' ||
          item?.status === 'em_revisao' ||
          item?.status === 'devolvido') &&
        typeof item.pedido === 'string' &&
        typeof item.aluno === 'string' &&
        typeof item.solicitadoEm === 'string' &&
        (item.motivo === undefined || typeof item.motivo === 'string') &&
        (item.devolvidoEm === undefined || typeof item.devolvidoEm === 'string'),
    )
  } catch {
    return []
  }
}

const acharCompra = (aluno: Aluno | undefined, pedido: string) =>
  aluno?.contratacoes.find((c) => c.id === pedido && c.forma_pagamento === 'teste')

const temUso = (status: string) => ['agendado', 'realizado', 'falta'].includes(status)

function alertaDaCompra(
  armazenamento: Pick<Storage, 'getItem'>,
  aluno: Aluno,
  compra: Contratacao,
) {
  if (
    compra.status === 'concluida' ||
    aluno.encontros.some((e) => e.contratacao_id === compra.id && temUso(e.status))
  ) {
    return 'Este pacote já tem encontro agendado ou usado.'
  }
  try {
    const agenda: unknown = JSON.parse(armazenamento.getItem(CHAVE_DOS_ENCONTROS_SIMULADOS) ?? '[]')
    if (!Array.isArray(agenda)) return 'Não foi possível conferir a agenda.'
    if (agenda.some((e) => e?.contratacao === compra.id && temUso(e.status))) {
      return 'Este pacote já tem encontro agendado ou usado.'
    }
  } catch {
    return 'Não foi possível conferir a agenda.'
  }
  if (compra.status === 'cancelada')
    return 'Esta compra já aparece cancelada. Confira seu histórico.'
  return null
}

function motivoParaRevisar(
  armazenamento: Pick<Storage, 'getItem'>,
  reembolso: ReembolsoDeTeste,
  aluno: Aluno | undefined,
  compra: Contratacao | undefined,
): string | null {
  if (!aluno || !compra) return 'Não foi possível localizar esta compra de teste na conta.'
  if (!noPrazoParaSolicitar(compra.pago_em, reembolso.solicitadoEm)) {
    return 'A solicitação não está no prazo do atalho. Confira o caso diretamente com o aluno.'
  }
  return alertaDaCompra(armazenamento, aluno, compra)
}

export function consultarReembolso(
  armazenamento: ArmazenamentoDosAlunos,
  reembolso: ReembolsoDeTeste,
) {
  const aluno = obterAlunosSimulados(armazenamento).find((a) => a.id === reembolso.aluno)
  const compra = acharCompra(aluno, reembolso.pedido)
  const motivo =
    reembolso.status === 'devolvido'
      ? null
      : reembolso.motivo || motivoParaRevisar(armazenamento, reembolso, aluno, compra)
  return { aluno: aluno?.nome, compra, motivo }
}

const salvarPedidos = (armazenamento: Pick<Storage, 'setItem'>, pedidos: ReembolsoDeTeste[]) =>
  armazenamento.setItem(CHAVE_REEMBOLSOS, JSON.stringify(pedidos))

export function solicitarReembolso(
  armazenamento: ArmazenamentoDosAlunos,
  aluno: string,
  pedido: string,
  agora = new Date(),
): ReembolsoDeTeste[] {
  const pedidos = lerReembolsos(armazenamento)
  if (pedidos.some((p) => p.pedido === pedido && p.aluno === aluno)) return pedidos
  const titular = obterAlunosSimulados(armazenamento).find((a) => a.id === aluno && a.ativo)
  const compra = acharCompra(titular, pedido)
  if (!titular || !compra) throw new Error('Não localizamos esta compra na sua conta.')
  if (compra.status === 'cancelada') throw new Error('Esta compra já está cancelada.')
  if (!noPrazoParaSolicitar(compra.pago_em, agora)) {
    throw new Error('Este pedido precisa ser tratado com a GESCOMP. Fale com a equipe.')
  }
  const motivo = alertaDaCompra(armazenamento, titular, compra)
  const novos: ReembolsoDeTeste[] = [
    ...pedidos,
    {
      pedido,
      aluno,
      solicitadoEm: agora.toISOString(),
      status: motivo ? 'em_revisao' : 'solicitado',
      ...(motivo ? { motivo } : {}),
    },
  ]
  salvarPedidos(armazenamento, novos)
  return novos
}

export function confirmarDevolucaoFicticia(
  armazenamento: ArmazenamentoDosAlunos,
  aluno: string,
  pedido: string,
  agora = new Date(),
): ReembolsoDeTeste[] {
  const pedidos = lerReembolsos(armazenamento)
  const atual = pedidos.find((p) => p.pedido === pedido && p.aluno === aluno)
  if (!atual) throw new Error('Solicitação não encontrada.')
  if (atual.status !== 'solicitado') return pedidos

  const alunos = obterAlunosSimulados(armazenamento)
  const titular = alunos.find((a) => a.id === aluno)
  const compra = acharCompra(titular, pedido)
  const motivo = motivoParaRevisar(armazenamento, atual, titular, compra)
  if (motivo || !titular || !compra) {
    const atualizados = pedidos.map((p): ReembolsoDeTeste =>
      p === atual
        ? {
            ...p,
            status: 'em_revisao',
            motivo: motivo ?? 'Confira esta compra.',
          }
        : p,
    )
    salvarPedidos(armazenamento, atualizados)
    return atualizados
  }

  const anteriores = armazenamento.getItem(CHAVE_DOS_ALUNOS_SIMULADOS)
  const novos = alunos.map((a) =>
    a === titular
      ? {
          ...a,
          contratacoes: a.contratacoes.map((c) =>
            c === compra ? { ...c, status: 'cancelada' } : c,
          ),
        }
      : a,
  )
  const atualizados = pedidos.map((p): ReembolsoDeTeste =>
    p === atual
      ? {
          ...p,
          status: 'devolvido',
          devolvidoEm: agora.toISOString(),
        }
      : p,
  )

  armazenamento.setItem(CHAVE_DOS_ALUNOS_SIMULADOS, JSON.stringify(novos))
  try {
    salvarPedidos(armazenamento, atualizados)
  } catch (erro) {
    // A simulação não deve deixar saldo cancelado se o registro da devolução falhar.
    if (anteriores === null) armazenamento.removeItem(CHAVE_DOS_ALUNOS_SIMULADOS)
    else armazenamento.setItem(CHAVE_DOS_ALUNOS_SIMULADOS, anteriores)
    throw erro
  }
  return atualizados
}
