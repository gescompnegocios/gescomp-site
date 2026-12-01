/**
 * Tipos do painel de interessados. Espelham a tabela `leads` (05-ensina/02-arquitetura/sql/0001_gescomp_ensina.sql),
 * sem as colunas internas (`ip_hash`, `aceite_privacidade_em`), que o painel não precisa ler.
 */

export type StatusDoLead =
  'novo' | 'nao_qualificado' | 'em_conversa' | 'convite_enviado' | 'cadastrado' | 'perdido'

export type Lead = {
  id: string
  canal_cadastro?: 'manual'
  /** `GE-XXXX`, o código que o interessado leva na mensagem do WhatsApp. */
  codigo: string
  nome: string
  /** Só dígitos, com DDI 55. */
  whatsapp: string
  email: string | null
  cidade: string | null
  uf: string | null
  /** O funil grava o rótulo legível (D-020); a leitura aceita também o `id` antigo. */
  perfil: string | null
  crc_situacao: string | null
  tema_slug: string | null
  tema_outro: string | null
  dificuldade: string | null
  quando: string | null
  investimento: string | null
  qualificado: boolean
  pontuacao: number
  status: StatusDoLead
  /** UTMs, `fbclid` e `referrer` da primeira visita. */
  utm: Record<string, string>
  observacoes: string | null
  /** `null` = a Gabriela ainda não abriu a ficha. */
  visto_em: string | null
  criado_em: string
  atualizado_em: string
}

/** O que a Gabriela pode alterar numa ficha. */
export type MudancasDoLead = {
  status?: StatusDoLead
  observacoes?: string | null
  visto_em?: string | null
}

export const STATUS_DOS_LEADS: readonly StatusDoLead[] = [
  'novo',
  'nao_qualificado',
  'em_conversa',
  'convite_enviado',
  'cadastrado',
  'perdido',
]
