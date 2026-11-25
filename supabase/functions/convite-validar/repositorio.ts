/**
 * Implementação REAL do repositório de `convite-validar` (Supabase, com a service_role; só leitura).
 *
 * ATENÇÃO: este arquivo NUNCA foi executado contra um banco (nesta fase não há Supabase vivo).
 * Só os tipos foram conferidos e um cliente falso exercitou o encadeamento das chamadas.
 * A primeira execução de verdade é da T-034. Lê só as colunas necessárias, nunca valor, forma de
 * pagamento nem observação.
 */
import type { ClienteLike } from '../funil-enviar/repositorio.ts'
import type { ConviteParaValidar, RepositorioValidacao, StatusDoConvite } from './tipos.ts'

type Linha = Record<string, unknown>

const texto = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const STATUS: readonly string[] = ['ativo', 'usado', 'cancelado']

/** `leads` vem como objeto (chave estrangeira N:1) ou, conforme a versão do cliente, como lista de um item. */
function leadDe(v: unknown): Linha | null {
  const bruto = Array.isArray(v) ? v[0] : v
  return bruto && typeof bruto === 'object' ? (bruto as Linha) : null
}

export function criarRepositorioValidacao(cliente: ClienteLike): RepositorioValidacao {
  return {
    async buscarPorHash(tokenHash): Promise<ConviteParaValidar | null> {
      const { data, error } = await cliente
        .from('convites')
        .select(
          'token_hash,status,expira_em,encontros_total,tema_slug,tema_outro,leads(nome,whatsapp,email)',
        )
        .eq('token_hash', tokenHash)
        .maybeSingle()
      if (error) throw new Error('Consulta a convites falhou.')
      if (!data || typeof data !== 'object') return null
      const l = data as Linha
      const hash = texto(l.token_hash)
      const status = texto(l.status)
      const expira = texto(l.expira_em)
      const lead = leadDe(l.leads)
      const nome = lead ? texto(lead.nome) : null
      if (!hash || !status || !STATUS.includes(status) || !expira || !lead || !nome) {
        throw new Error('Convite com dados incompletos.')
      }
      return {
        token_hash: hash,
        status: status as StatusDoConvite,
        expira_em: expira,
        encontros_total: typeof l.encontros_total === 'number' ? l.encontros_total : 0,
        tema_slug: texto(l.tema_slug),
        tema_outro: texto(l.tema_outro),
        lead: { nome, whatsapp: texto(lead.whatsapp) ?? '', email: texto(lead.email) },
      }
    },
  }
}
