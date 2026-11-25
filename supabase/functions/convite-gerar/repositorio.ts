/**
 * Implementação REAL do repositório de `convite-gerar` (Supabase, com a service_role).
 *
 * ATENÇÃO: este arquivo NUNCA foi executado contra um banco (nesta fase não há Supabase vivo).
 * Só os tipos foram conferidos e um cliente falso exercitou o encadeamento das chamadas.
 * A primeira execução de verdade é da T-034. Recebe o cliente por parâmetro (só com a parte que usa).
 *
 * Limitação conhecida: as etapas (cancelar os anteriores, criar, mudar o lead) são chamadas separadas,
 * sem transação. A lógica compensa a falha da última etapa; para atomicidade total, a T-034 pode trocar
 * por uma função SQL (`rpc`) que faça tudo numa transação (ver Q-022).
 */
import type { LinhaLog } from '../_shared/resend.ts'
import type { ClienteLike } from '../funil-enviar/repositorio.ts'
import { centavosParaReais } from './regras.ts'
import type {
  ConfigDoConvite,
  ConviteNovo,
  LeadDoConvite,
  LembreteAgendado,
  RepositorioConvites,
  StatusDoLead,
} from './tipos.ts'

type Linha = Record<string, unknown>

const texto = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

const STATUS_VALIDOS: readonly string[] = [
  'novo',
  'nao_qualificado',
  'em_conversa',
  'convite_enviado',
  'cadastrado',
  'perdido',
]

export function criarRepositorioConvites(cliente: ClienteLike): RepositorioConvites {
  return {
    async buscarLead(id): Promise<LeadDoConvite | null> {
      const { data, error } = await cliente
        .from('leads')
        .select('id,nome,whatsapp,email,status')
        .eq('id', id)
        .maybeSingle()
      if (error) throw new Error('Consulta a leads falhou.')
      if (!data || typeof data !== 'object') return null
      const l = data as Linha
      const idLido = texto(l.id)
      const nome = texto(l.nome)
      const status = texto(l.status)
      if (!idLido || !nome || !status || !STATUS_VALIDOS.includes(status)) {
        throw new Error('Lead com dados incompletos.')
      }
      return {
        id: idLido,
        nome,
        whatsapp: texto(l.whatsapp) ?? '',
        email: texto(l.email),
        status: status as StatusDoLead,
      }
    },

    async buscarConfig(): Promise<ConfigDoConvite | null> {
      const { data, error } = await cliente
        .from('configuracoes')
        .select('convite_validade_dias,whatsapp_mentorias,whatsapp_escritorio')
        .eq('id', 1)
        .maybeSingle()
      if (error) throw new Error('Consulta a configuracoes falhou.')
      if (!data || typeof data !== 'object') return null
      const l = data as Linha
      const whatsapp = texto(l.whatsapp_mentorias) ?? texto(l.whatsapp_escritorio)
      const dias = l.convite_validade_dias
      if (!whatsapp || typeof dias !== 'number') return null
      return { convite_validade_dias: dias, whatsapp }
    },

    async cancelarConvitesAtivos(leadId) {
      const { data, error } = await cliente
        .from('convites')
        .update({ status: 'cancelado' })
        .eq('lead_id', leadId)
        .eq('status', 'ativo')
        .select('id')
      if (error) throw new Error('Não foi possível cancelar os convites anteriores.')
      if (!Array.isArray(data)) return []
      return data.map((l: unknown) => texto((l as Linha).id)).filter((id): id is string => !!id)
    },

    async criarConvite(convite: ConviteNovo) {
      const { data, error } = await cliente
        .from('convites')
        .insert({
          lead_id: convite.lead_id,
          token_hash: convite.token_hash,
          tema_slug: convite.tema_slug,
          tema_outro: convite.tema_outro,
          encontros_total: convite.encontros_total,
          valor: centavosParaReais(convite.valor_centavos),
          forma_pagamento: convite.forma_pagamento,
          pago_em: convite.pago_em,
          observacao: convite.observacao,
          expira_em: convite.expira_em,
          criado_por: convite.criado_por,
        })
        .select('id')
        .single()
      if (error) throw new Error('Não foi possível gravar o convite.')
      const id = data && typeof data === 'object' ? texto((data as Linha).id) : null
      if (!id) throw new Error('Convite gravado sem identificador.')
      return { id }
    },

    async cancelarConvite(id) {
      const { error } = await cliente
        .from('convites')
        .update({ status: 'cancelado' })
        .eq('id', id)
        .eq('status', 'ativo')
      if (error) throw new Error('Não foi possível cancelar o convite.')
    },

    async atualizarStatusDoLead(leadId, status) {
      const { error } = await cliente.from('leads').update({ status }).eq('id', leadId)
      if (error) throw new Error('Não foi possível atualizar o interessado.')
    },

    async buscarLembretesAgendados(conviteIds): Promise<LembreteAgendado[]> {
      if (conviteIds.length === 0) return []
      const { data, error } = await cliente
        .from('emails_log')
        .select('id,resend_id')
        .eq('tipo', 'lembrete_cadastro')
        .eq('status', 'agendado')
        .eq('ref_tabela', 'convites')
        .in('ref_id', conviteIds)
      if (error) throw new Error('Consulta a emails_log falhou.')
      if (!Array.isArray(data)) return []
      const saida: LembreteAgendado[] = []
      for (const bruto of data) {
        const l = bruto as Linha
        const id = texto(l.id)
        const resendId = texto(l.resend_id)
        if (id && resendId) saida.push({ id, resend_id: resendId })
      }
      return saida
    },

    async atualizarLembrete(id, mudanca) {
      const { error } = await cliente
        .from('emails_log')
        .update({ status: mudanca.status, erro: mudanca.erro })
        .eq('id', id)
      if (error) throw new Error('Não foi possível atualizar emails_log.')
    },

    async registrarLog(linha: LinhaLog) {
      const { error } = await cliente.from('emails_log').insert(linha)
      if (error) throw new Error('Não foi possível gravar em emails_log.')
    },
  }
}
