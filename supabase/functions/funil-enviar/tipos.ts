/**
 * Contrato de acesso a dados da função `funil-enviar`. A lógica só conhece esta interface:
 * a implementação real (Supabase, `repositorio.ts`) e a de testes (memória, `memoria.ts`)
 * ficam atrás dela. As colunas seguem a tabela `leads` de `0001_gescomp_ensina.sql`.
 */
import type { LinhaLog } from '../_shared/resend.ts'
import type { ConsentimentoAceito } from '../_shared/versoes-legais.ts'

export type StatusDoLead =
  'novo' | 'nao_qualificado' | 'em_conversa' | 'convite_enviado' | 'cadastrado' | 'perdido'

/** Status em que um novo envio com o mesmo WhatsApp atualiza a ficha em vez de criar outra. */
export const STATUS_QUE_ATUALIZAM: readonly StatusDoLead[] = [
  'novo',
  'em_conversa',
  'convite_enviado',
]

/** Campos das respostas e do contato que o funil grava (e regrava, no reenvio). */
export interface CamposDoLead {
  nome: string
  whatsapp: string
  email: string
  cidade: string
  uf: string
  perfil: string
  crc_situacao: string
  tema_slug: string | null
  tema_outro: string | null
  dificuldade: string
  quando: string
  investimento: string
  qualificado: boolean
  pontuacao: number
  utm: Record<string, string>
  aceite_privacidade_em: string
  ip_hash: string
}

export interface LeadNovo extends CamposDoLead {
  status: 'novo' | 'nao_qualificado'
}

export interface LeadCriado {
  id: string
  codigo: string
}

export interface LeadExistente {
  id: string
  codigo: string
  status: StatusDoLead
  utm: Record<string, string>
  observacoes: string | null
  /** E-mail já gravado na ficha: um reenvio anônimo não o troca. */
  email: string | null
}

export interface AlteracoesDoLead extends Omit<CamposDoLead, 'utm'> {
  utm: Record<string, string>
  status?: StatusDoLead
  observacoes: string
}

export interface ConfigDoFunil {
  whatsapp: string | null
  whatsapp_interno?: string | null
  email_avisos: string
  aviso_novo_lead: boolean
}

/** O código sorteado já existe (violação da unicidade de `leads.codigo`). */
export class ErroCodigoDuplicado extends Error {
  constructor() {
    super('Código de lead já existe.')
    this.name = 'ErroCodigoDuplicado'
  }
}

export interface RepositorioFunil {
  buscarConfig(): Promise<ConfigDoFunil | null>
  /** Quantos leads gravados ou atualizados por este hash de IP desde o instante dado. */
  contarEnviosDoIp(ipHash: string, desdeIso: string): Promise<number>
  /** Ficha ativa (novo, em_conversa ou convite_enviado) com este WhatsApp criada desde o instante dado. */
  buscarFichaParaAtualizar(whatsapp: string, desdeIso: string): Promise<LeadExistente | null>
  /** Cria o lead com o código dado. Lança `ErroCodigoDuplicado` se o código já existir. */
  criarLead(lead: LeadNovo, codigo: string): Promise<LeadCriado>
  atualizarLead(id: string, alteracoes: AlteracoesDoLead): Promise<void>
  registrarLog(linha: LinhaLog): Promise<void>
  /** Grava (só acréscimo) o aceite versionado do lead em `consentimentos`. Lança se falhar. */
  registrarConsentimentos(leadId: string, itens: readonly ConsentimentoAceito[]): Promise<void>
}
