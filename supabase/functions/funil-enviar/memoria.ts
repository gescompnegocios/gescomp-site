/**
 * Repositório EM MEMÓRIA, só para os testes. Reproduz o que importa da tabela `leads` de
 * `0001_gescomp_ensina.sql`: colunas e padrões, `codigo` único, `status` limitado à lista do
 * `check`, `tema_slug` com chave estrangeira para `temas`, `uf char(2)`, `pontuacao smallint`,
 * `atualizado_em` mantido pelo gatilho. Violações viram erro, como no Postgres.
 * Não faz parte do que é publicado (nenhum módulo da função importa este arquivo).
 */
import type { LinhaLog } from '../_shared/resend.ts'
import { TEMAS } from './regras.ts'
import { ErroCodigoDuplicado, STATUS_QUE_ATUALIZAM } from './tipos.ts'
import type {
  AlteracoesDoLead,
  ConfigDoFunil,
  LeadCriado,
  LeadExistente,
  LeadNovo,
  RepositorioFunil,
  StatusDoLead,
} from './tipos.ts'

const STATUS_VALIDOS: readonly string[] = [
  'novo',
  'nao_qualificado',
  'em_conversa',
  'convite_enviado',
  'cadastrado',
  'perdido',
]

/** Uma linha de `public.leads`. */
export interface LinhaDeLead {
  id: string
  codigo: string
  nome: string
  whatsapp: string
  email: string | null
  cidade: string | null
  uf: string | null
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
  utm: Record<string, string>
  observacoes: string | null
  visto_em: string | null
  aceite_privacidade_em: string | null
  ip_hash: string | null
  criado_em: string
  atualizado_em: string
}

export interface OpcoesDaMemoria {
  agora: () => Date
  config?: ConfigDoFunil | null
  /** Faz `criarLead` lançar este erro (simula falha do banco). */
  falhaAoCriar?: boolean
  /** Faz `registrarConsentimentos` lançar (simula falha do banco). */
  falhaAoConsentir?: boolean
}

const CONFIG_PADRAO: ConfigDoFunil = {
  whatsapp: '5500000000000',
  email_avisos: 'avisos@example.com',
  aviso_novo_lead: true,
}

export interface RepositorioEmMemoria extends RepositorioFunil {
  leads: LinhaDeLead[]
  logs: LinhaLog[]
  /** Linhas de `public.consentimentos` (só acréscimo). */
  consentimentos: Record<string, string>[]
  config: ConfigDoFunil | null
}

function conferirCampos(c: {
  nome?: string
  whatsapp?: string
  uf?: string | null
  pontuacao?: number
  tema_slug?: string | null
}): void {
  if (c.nome !== undefined && !c.nome) throw new Error('not null: nome')
  if (c.whatsapp !== undefined && !c.whatsapp) throw new Error('not null: whatsapp')
  if (c.uf && c.uf.length > 2) throw new Error('value too long for type character(2)')
  if (c.pontuacao !== undefined && (c.pontuacao < -32768 || c.pontuacao > 32767)) {
    throw new Error('smallint out of range')
  }
  if (c.tema_slug && !TEMAS.some((t) => t.id === c.tema_slug)) {
    throw new Error('foreign key: leads_tema_slug_fkey')
  }
}

export function criarRepositorioEmMemoria(opcoes: OpcoesDaMemoria): RepositorioEmMemoria {
  let proximoId = 1
  const repo: RepositorioEmMemoria = {
    leads: [],
    logs: [],
    consentimentos: [],
    config: opcoes.config === undefined ? { ...CONFIG_PADRAO } : opcoes.config,

    async buscarConfig() {
      return repo.config
    },

    async contarEnviosDoIp(ipHash, desdeIso) {
      return repo.leads.filter((l) => l.ip_hash === ipHash && l.atualizado_em >= desdeIso).length
    },

    async buscarFichaParaAtualizar(whatsapp, desdeIso): Promise<LeadExistente | null> {
      const achados = repo.leads
        .filter(
          (l) =>
            l.whatsapp === whatsapp &&
            STATUS_QUE_ATUALIZAM.includes(l.status) &&
            l.criado_em >= desdeIso,
        )
        .sort((a, b) => (a.criado_em < b.criado_em ? 1 : -1))
      const l = achados[0]
      return l
        ? {
            id: l.id,
            codigo: l.codigo,
            status: l.status,
            utm: { ...l.utm },
            observacoes: l.observacoes,
            email: l.email,
          }
        : null
    },

    async criarLead(lead: LeadNovo, codigo: string): Promise<LeadCriado> {
      if (opcoes.falhaAoCriar) throw new Error('Não foi possível gravar o lead.')
      if (!STATUS_VALIDOS.includes(lead.status)) throw new Error('check: leads_status_check')
      conferirCampos(lead)
      if (repo.leads.some((l) => l.codigo === codigo)) throw new ErroCodigoDuplicado()
      const agora = opcoes.agora().toISOString()
      const id = `00000000-0000-4000-8000-${String(proximoId++).padStart(12, '0')}`
      repo.leads.push({
        id,
        codigo,
        nome: lead.nome,
        whatsapp: lead.whatsapp,
        email: lead.email,
        cidade: lead.cidade,
        uf: lead.uf.padEnd(2),
        perfil: lead.perfil,
        crc_situacao: lead.crc_situacao,
        tema_slug: lead.tema_slug,
        tema_outro: lead.tema_outro,
        dificuldade: lead.dificuldade,
        quando: lead.quando,
        investimento: lead.investimento,
        qualificado: lead.qualificado,
        pontuacao: lead.pontuacao,
        status: lead.status,
        utm: { ...lead.utm },
        observacoes: null,
        visto_em: null,
        aceite_privacidade_em: lead.aceite_privacidade_em,
        ip_hash: lead.ip_hash,
        criado_em: agora,
        atualizado_em: agora,
      })
      return { id, codigo }
    },

    async atualizarLead(id: string, alteracoes: AlteracoesDoLead): Promise<void> {
      const linha = repo.leads.find((l) => l.id === id)
      if (!linha) return
      if (alteracoes.status !== undefined && !STATUS_VALIDOS.includes(alteracoes.status)) {
        throw new Error('check: leads_status_check')
      }
      conferirCampos(alteracoes)
      const { status, ...resto } = alteracoes
      Object.assign(linha, resto, { uf: resto.uf.padEnd(2), utm: { ...resto.utm } })
      if (status !== undefined) linha.status = status
      linha.atualizado_em = opcoes.agora().toISOString() // gatilho trg_leads_atualizado
    },

    async registrarLog(linha) {
      repo.logs.push(linha)
    },

    async registrarConsentimentos(leadId, itens) {
      if (opcoes.falhaAoConsentir) throw new Error('Não foi possível gravar o consentimento.')
      for (const i of itens) {
        repo.consentimentos.push({
          titular_tipo: 'lead', lead_id: leadId, ...i, acao: 'aceito', origem: 'funil',
        })
      }
    },
  }
  return repo
}
