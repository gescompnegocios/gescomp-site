/**
 * Repositório EM MEMÓRIA, só para os testes. Reproduz o que importa de `convites`, `leads`,
 * `configuracoes` e `emails_log` de `0001_gescomp_ensina.sql`: `token_hash` único e não nulo, `status`
 * limitado ao `check`, `encontros_total > 0` (smallint), `valor numeric(10,2) >= 0`, `forma_pagamento`
 * não nula, `pago_em date`, `expira_em` não nulo, `tema_slug` com chave estrangeira para `temas`,
 * `lead_id` com chave estrangeira para `leads` e `emails_log.status` limitado ao `check`. Violações
 * viram erro, como no Postgres. Também atende a consulta por hash de `convite-validar`.
 * Não faz parte do que é publicado (nenhum módulo das funções importa este arquivo).
 */
import type { LinhaLog } from '../_shared/resend.ts'
import { TEMAS } from '../funil-enviar/regras.ts'
import type { ConviteParaValidar, RepositorioValidacao } from '../convite-validar/tipos.ts'
import type {
  ConfigDoConvite,
  ConviteNovo,
  LeadDoConvite,
  LembreteAgendado,
  RepositorioConvites,
  StatusDoLead,
} from './tipos.ts'

const STATUS_DO_LEAD: readonly string[] = [
  'novo',
  'nao_qualificado',
  'em_conversa',
  'convite_enviado',
  'cadastrado',
  'perdido',
]
const STATUS_DO_LOG: readonly string[] = ['enviado', 'agendado', 'falhou', 'cancelado']

export type StatusDoConviteNoBanco = 'ativo' | 'usado' | 'cancelado'

/** Uma linha de `public.convites`. */
export interface LinhaDeConvite {
  id: string
  lead_id: string
  token_hash: string
  tema_slug: string | null
  tema_outro: string | null
  encontros_total: number
  /** numeric(10,2), em reais. */
  valor: number
  forma_pagamento: string
  pago_em: string
  observacao: string | null
  status: StatusDoConviteNoBanco
  expira_em: string
  usado_em: string | null
  aluno_id: string | null
  criado_por: string | null
  criado_em: string
}

/** Uma linha de `public.leads` (só as colunas que o convite usa). */
export interface LeadNaMemoria extends LeadDoConvite {
  tema_slug: string | null
  tema_outro: string | null
}

export type LinhaDeLog = LinhaLog & { id: string; criado_em: string }

export interface OpcoesDaMemoriaDeConvites {
  agora: () => Date
  leads?: LeadNaMemoria[]
  config?: ConfigDoConvite | null
  /** Faz a operação indicada lançar erro (simula falha do banco). */
  falhas?: Partial<
    Record<
      | 'buscarLead'
      | 'cancelarConvitesAtivos'
      | 'criarConvite'
      | 'cancelarConvite'
      | 'atualizarStatusDoLead'
      | 'buscarLembretesAgendados'
      | 'atualizarLembrete',
      boolean
    >
  >
}

export interface RepositorioDeConvitesEmMemoria extends RepositorioConvites, RepositorioValidacao {
  leads: LeadNaMemoria[]
  convites: LinhaDeConvite[]
  logs: LinhaDeLog[]
  config: ConfigDoConvite | null
  /** Marca um convite como usado (o que `cadastro-concluir`, da T-013, fará). */
  marcarComoUsado(id: string): void
}

const CONFIG_PADRAO: ConfigDoConvite = {
  convite_validade_dias: 7,
  whatsapp: '5500000000099',
}

export function criarRepositorioDeConvitesEmMemoria(
  opcoes: OpcoesDaMemoriaDeConvites,
): RepositorioDeConvitesEmMemoria {
  let proximoId = 1
  const novoId = (prefixo: string) =>
    `${prefixo.padStart(8, '0')}-0000-4000-8000-${String(proximoId++).padStart(12, '0')}`
  const falha = (nome: keyof NonNullable<OpcoesDaMemoriaDeConvites['falhas']>) => {
    if (opcoes.falhas?.[nome]) throw new Error(`Falha simulada do banco em ${nome}.`)
  }

  const repo: RepositorioDeConvitesEmMemoria = {
    leads: opcoes.leads ?? [],
    convites: [],
    logs: [],
    config: opcoes.config === undefined ? { ...CONFIG_PADRAO } : opcoes.config,

    marcarComoUsado(id) {
      const c = repo.convites.find((x) => x.id === id)
      if (!c) throw new Error('convite inexistente')
      c.status = 'usado'
      c.usado_em = opcoes.agora().toISOString()
    },

    async buscarLead(id): Promise<LeadDoConvite | null> {
      falha('buscarLead')
      const l = repo.leads.find((x) => x.id === id)
      return l ? { id: l.id, nome: l.nome, whatsapp: l.whatsapp, email: l.email, status: l.status } : null
    },

    async buscarConfig() {
      return repo.config ? { ...repo.config } : null
    },

    async cancelarConvitesAtivos(leadId) {
      falha('cancelarConvitesAtivos')
      const afetados = repo.convites.filter((c) => c.lead_id === leadId && c.status === 'ativo')
      for (const c of afetados) c.status = 'cancelado'
      return afetados.map((c) => c.id)
    },

    async criarConvite(convite: ConviteNovo) {
      falha('criarConvite')
      if (!repo.leads.some((l) => l.id === convite.lead_id)) {
        throw new Error('foreign key: convites_lead_id_fkey')
      }
      if (!convite.token_hash) throw new Error('not null: token_hash')
      if (repo.convites.some((c) => c.token_hash === convite.token_hash)) {
        throw new Error('unique: convites_token_hash_key')
      }
      if (convite.tema_slug && !TEMAS.some((t) => t.id === convite.tema_slug)) {
        throw new Error('foreign key: convites_tema_slug_fkey')
      }
      if (!Number.isInteger(convite.encontros_total) || convite.encontros_total <= 0) {
        throw new Error('check: convites_encontros_total_check')
      }
      if (convite.encontros_total > 32767) throw new Error('smallint out of range')
      if (!(convite.valor_centavos >= 0)) throw new Error('check: convites_valor_check')
      if (!Number.isInteger(convite.valor_centavos)) throw new Error('valor com fração de centavo')
      if (convite.valor_centavos / 100 >= 100_000_000) throw new Error('numeric field overflow')
      if (!convite.forma_pagamento) throw new Error('not null: forma_pagamento')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(convite.pago_em)) throw new Error('invalid input for date')
      if (!convite.expira_em || Number.isNaN(Date.parse(convite.expira_em))) {
        throw new Error('not null ou inválido: expira_em')
      }
      const linha: LinhaDeConvite = {
        id: novoId('c0'),
        lead_id: convite.lead_id,
        token_hash: convite.token_hash,
        tema_slug: convite.tema_slug,
        tema_outro: convite.tema_outro,
        encontros_total: convite.encontros_total,
        valor: Math.round(convite.valor_centavos) / 100,
        forma_pagamento: convite.forma_pagamento,
        pago_em: convite.pago_em,
        observacao: convite.observacao,
        status: 'ativo',
        expira_em: convite.expira_em,
        usado_em: null,
        aluno_id: null,
        criado_por: convite.criado_por,
        criado_em: opcoes.agora().toISOString(),
      }
      repo.convites.push(linha)
      return { id: linha.id }
    },

    async cancelarConvite(id) {
      falha('cancelarConvite')
      const c = repo.convites.find((x) => x.id === id)
      if (c && c.status === 'ativo') c.status = 'cancelado'
    },

    async atualizarStatusDoLead(leadId, status: StatusDoLead) {
      falha('atualizarStatusDoLead')
      if (!STATUS_DO_LEAD.includes(status)) throw new Error('check: leads_status_check')
      const l = repo.leads.find((x) => x.id === leadId)
      if (l) l.status = status
    },

    async buscarLembretesAgendados(conviteIds): Promise<LembreteAgendado[]> {
      falha('buscarLembretesAgendados')
      return repo.logs
        .filter(
          (l) =>
            l.tipo === 'lembrete_cadastro' &&
            l.status === 'agendado' &&
            l.ref_tabela === 'convites' &&
            l.ref_id !== null &&
            conviteIds.includes(l.ref_id) &&
            l.resend_id !== null,
        )
        .map((l) => ({ id: l.id, resend_id: l.resend_id ?? '' }))
    },

    async atualizarLembrete(id, mudanca) {
      falha('atualizarLembrete')
      const l = repo.logs.find((x) => x.id === id)
      if (!l) return
      if (!STATUS_DO_LOG.includes(mudanca.status)) throw new Error('check: emails_log_status_check')
      l.status = mudanca.status
      l.erro = mudanca.erro
    },

    async registrarLog(linha) {
      if (!STATUS_DO_LOG.includes(linha.status)) throw new Error('check: emails_log_status_check')
      if (!linha.tipo || !linha.para) throw new Error('not null: tipo/para')
      repo.logs.push({ ...linha, id: novoId('e0'), criado_em: opcoes.agora().toISOString() })
    },

    async buscarPorHash(tokenHash): Promise<ConviteParaValidar | null> {
      const c = repo.convites.find((x) => x.token_hash === tokenHash)
      if (!c) return null
      const l = repo.leads.find((x) => x.id === c.lead_id)
      if (!l) return null
      return {
        token_hash: c.token_hash,
        status: c.status,
        expira_em: c.expira_em,
        encontros_total: c.encontros_total,
        tema_slug: c.tema_slug,
        tema_outro: c.tema_outro,
        lead: { nome: l.nome, whatsapp: l.whatsapp, email: l.email },
      }
    },
  }
  return repo
}
