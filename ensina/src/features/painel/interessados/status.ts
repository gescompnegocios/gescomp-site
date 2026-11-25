/**
 * Status do interessado (regras-de-negocio.md): quem muda cada um e para onde pode ir.
 * A Gabriela só escolhe Novo, Em conversa e Perdido; os demais são do sistema e só aparecem.
 */
import type { Lead, StatusDoLead } from './tipos.ts'

export const ROTULO_DO_STATUS: Record<StatusDoLead, string> = {
  novo: 'Novo',
  nao_qualificado: 'Não qualificado',
  em_conversa: 'Em conversa',
  convite_enviado: 'Convite enviado',
  cadastrado: 'Cadastrado',
  perdido: 'Perdido',
}

/** Status que a Gabriela escolhe na ficha, na ordem em que aparecem. */
export const STATUS_ESCOLHIVEIS: readonly StatusDoLead[] = ['novo', 'em_conversa', 'perdido']

/** Status que só o sistema define (a ficha os mostra, mas não oferece trocá-los). */
export const STATUS_DO_SISTEMA: readonly StatusDoLead[] = [
  'nao_qualificado',
  'convite_enviado',
  'cadastrado',
]

export function statusEhDoSistema(status: StatusDoLead): boolean {
  return STATUS_DO_SISTEMA.includes(status)
}

/**
 * Para quais status a Gabriela pode mover a ficha a partir do status atual.
 * - `novo`, `em_conversa` e `perdido` trocam entre si, mas "Novo" só vale para quem foi qualificado
 *   (`novo` = funil enviado e qualificado).
 * - `nao_qualificado`: a Gabriela pode passá-lo a `em_conversa` (regra do pacote) ou `perdido`.
 * - `convite_enviado` e `cadastrado`: só o sistema muda (convite e cadastro).
 */
export function transicoesPermitidas(
  lead: Pick<Lead, 'status' | 'qualificado'>,
): readonly StatusDoLead[] {
  switch (lead.status) {
    case 'novo':
      return ['em_conversa', 'perdido']
    case 'em_conversa':
      return lead.qualificado ? ['novo', 'perdido'] : ['perdido']
    case 'perdido':
      return lead.qualificado ? ['novo', 'em_conversa'] : ['em_conversa']
    case 'nao_qualificado':
      return ['em_conversa', 'perdido']
    case 'convite_enviado':
    case 'cadastrado':
      return []
  }
}

export function podeMudarStatus(
  lead: Pick<Lead, 'status' | 'qualificado'>,
  para: StatusDoLead,
): boolean {
  return transicoesPermitidas(lead).includes(para)
}
