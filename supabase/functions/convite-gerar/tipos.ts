/**
 * Contrato de acesso a dados da função `convite-gerar`. A lógica só conhece esta interface: a
 * implementação real (Supabase, `repositorio.ts`) e a de testes (memória, `memoria.ts`) ficam atrás
 * dela. As colunas seguem `convites`, `leads`, `configuracoes` e `emails_log` de
 * `05-ensina/02-arquitetura/sql/0001_gescomp_ensina.sql`.
 */
import type { LinhaLog } from '../_shared/resend.ts'
import type { StatusDoLead } from '../funil-enviar/tipos.ts'

export type { StatusDoLead }

export interface LeadDoConvite {
  id: string
  nome: string
  /** Só dígitos, com DDI 55. */
  whatsapp: string
  email: string | null
  status: StatusDoLead
}

export interface ConfigDoConvite {
  /** `configuracoes.convite_validade_dias` (1 a 60; padrão 7). */
  convite_validade_dias: number
  /** Só dígitos com DDI: o das mentorias ou, se faltar, o do escritório. */
  whatsapp: string
}

/** O que vai para a linha de `convites`. O valor segue em centavos; o repositório converte para reais. */
export interface ConviteNovo {
  lead_id: string
  /** sha256(token) em hex. O token em si nunca chega ao repositório. */
  token_hash: string
  tema_slug: string | null
  tema_outro: string | null
  encontros_total: number
  valor_centavos: number
  forma_pagamento: string
  /** Data civil `AAAA-MM-DD` (coluna `date`). */
  pago_em: string
  observacao: string | null
  /** Instante ISO (timestamptz). */
  expira_em: string
  criado_por: string
}

export interface LembreteAgendado {
  /** `emails_log.id` */
  id: string
  resend_id: string
}

export interface RepositorioConvites {
  buscarLead(id: string): Promise<LeadDoConvite | null>
  buscarConfig(): Promise<ConfigDoConvite | null>
  /** Passa os convites `ativo` do lead para `cancelado` e devolve os ids afetados. */
  cancelarConvitesAtivos(leadId: string): Promise<string[]>
  criarConvite(convite: ConviteNovo): Promise<{ id: string }>
  /** Desfaz a criação (compensação): marca o convite como `cancelado`. */
  cancelarConvite(id: string): Promise<void>
  atualizarStatusDoLead(leadId: string, status: StatusDoLead): Promise<void>
  /** E4 ainda `agendado` em `emails_log` para estes convites. */
  buscarLembretesAgendados(conviteIds: readonly string[]): Promise<LembreteAgendado[]>
  /** Atualiza a linha do lembrete (cancelado no Resend ou erro ao cancelar). */
  atualizarLembrete(
    id: string,
    mudanca: { status: 'agendado' | 'cancelado'; erro: string | null },
  ): Promise<void>
  registrarLog(linha: LinhaLog): Promise<void>
}
