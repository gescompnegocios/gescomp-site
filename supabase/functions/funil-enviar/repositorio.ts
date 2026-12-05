/**
 * Implementação REAL do repositório (Supabase, com a service_role).
 *
 * ATENÇÃO: este arquivo NUNCA foi executado contra um banco (nesta fase não há Supabase vivo).
 * Só os tipos foram conferidos e um cliente falso exercitou o encadeamento das chamadas.
 * A primeira execução de verdade é da T-034. Recebe o cliente por parâmetro (só com a parte que usa).
 */
import type { LinhaLog } from '../_shared/resend.ts'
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

interface RespostaDoBanco {
  data: unknown
  error: { message: string; code?: string } | null
}

/** A parte do query builder do supabase-js que o repositório usa. */
export interface ConsultaLike extends PromiseLike<RespostaDoBanco> {
  select(colunas: string): ConsultaLike
  insert(linha: object): ConsultaLike
  update(linha: object): ConsultaLike
  eq(coluna: string, valor: string | number): ConsultaLike
  gte(coluna: string, valor: string): ConsultaLike
  in(coluna: string, valores: readonly string[]): ConsultaLike
  order(coluna: string, opcoes: { ascending: boolean }): ConsultaLike
  limit(quantidade: number): ConsultaLike
  maybeSingle(): PromiseLike<RespostaDoBanco>
  single(): PromiseLike<RespostaDoBanco>
}

export interface ClienteLike {
  from(tabela: string): ConsultaLike
}

type Linha = Record<string, unknown>

const texto = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

function utmDe(v: unknown): Record<string, string> {
  const saida: Record<string, string> = {}
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const [k, valor] of Object.entries(v)) if (typeof valor === 'string') saida[k] = valor
  }
  return saida
}

/** 23505 = unique_violation no Postgres. A única coluna única (além do id) é `codigo`. */
function ehCodigoDuplicado(erro: { message: string; code?: string }): boolean {
  return erro.code === '23505'
}

export function criarRepositorioFunil(cliente: ClienteLike): RepositorioFunil {
  return {
    async buscarConfig(): Promise<ConfigDoFunil | null> {
      const { data, error } = await cliente
        .from('configuracoes')
        .select('whatsapp_mentorias,whatsapp_escritorio,email_avisos,aviso_novo_lead')
        .eq('id', 1)
        .maybeSingle()
      if (error) throw new Error('Consulta a configuracoes falhou.')
      if (!data || typeof data !== 'object') return null
      const l = data as Linha
      const whatsapp = texto(l.whatsapp_mentorias)
      const whatsapp_interno = whatsapp && /^\d{10,15}$/.test(whatsapp)
        ? whatsapp
        : texto(l.whatsapp_escritorio)
      const email = texto(l.email_avisos)
      if (!email) return null
      return { whatsapp, whatsapp_interno, email_avisos: email, aviso_novo_lead: l.aviso_novo_lead === true }
    },

    async contarEnviosDoIp(ipHash, desdeIso) {
      const { data, error } = await cliente
        .from('leads')
        .select('id')
        .eq('ip_hash', ipHash)
        .gte('atualizado_em', desdeIso)
        .limit(50)
      if (error) throw new Error('Consulta a leads falhou.')
      return Array.isArray(data) ? data.length : 0
    },

    async buscarFichaParaAtualizar(whatsapp, desdeIso): Promise<LeadExistente | null> {
      const { data, error } = await cliente
        .from('leads')
        .select('id,codigo,status,utm,observacoes,email')
        .eq('whatsapp', whatsapp)
        .in('status', STATUS_QUE_ATUALIZAM)
        .gte('criado_em', desdeIso)
        .order('criado_em', { ascending: false })
        .limit(1)
      if (error) throw new Error('Consulta a leads falhou.')
      const primeira: unknown = Array.isArray(data) ? data[0] : null
      if (!primeira || typeof primeira !== 'object') return null
      const l = primeira as Linha
      const id = texto(l.id)
      const codigo = texto(l.codigo)
      const status = texto(l.status)
      if (!id || !codigo || !status) throw new Error('Lead com dados incompletos.')
      return {
        id,
        codigo,
        status: status as StatusDoLead,
        utm: utmDe(l.utm),
        observacoes: texto(l.observacoes),
        email: texto(l.email),
      }
    },

    async criarLead(lead: LeadNovo, codigo: string): Promise<LeadCriado> {
      const { data, error } = await cliente
        .from('leads')
        .insert({ ...lead, codigo })
        .select('id,codigo')
        .single()
      if (error) {
        if (ehCodigoDuplicado(error)) throw new ErroCodigoDuplicado()
        throw new Error('Não foi possível gravar o lead.')
      }
      const l = data && typeof data === 'object' ? (data as Linha) : {}
      const id = texto(l.id)
      const cod = texto(l.codigo)
      if (!id || !cod) throw new Error('Lead gravado sem identificador.')
      return { id, codigo: cod }
    },

    async atualizarLead(id: string, alteracoes: AlteracoesDoLead): Promise<void> {
      const { error } = await cliente.from('leads').update(alteracoes).eq('id', id)
      if (error) throw new Error('Não foi possível atualizar o lead.')
    },

    async registrarLog(linha: LinhaLog): Promise<void> {
      const { error } = await cliente.from('emails_log').insert(linha)
      if (error) throw new Error('Não foi possível gravar em emails_log.')
    },

    async registrarConsentimentos(leadId, itens) {
      const { error } = await cliente.from('consentimentos').insert(
        itens.map((i) => ({
          titular_tipo: 'lead',
          lead_id: leadId,
          ...i,
          acao: 'aceito',
          origem: 'funil',
        })),
      )
      if (error) throw new Error('Não foi possível gravar o consentimento.')
    },
  }
}
