/**
 * De onde vem o número do WhatsApp dos botões do app.
 *  - Produção: a função pública `config_publica()` do banco (qualquer visitante pode chamar; devolve só o
 *    número). NUNCA foi executada contra um banco (T-034).
 *  - Com a simulação do painel ligada: a configuração em memória, para ver o botão mudar na hora.
 *  - Sem banco e sem simulação: nenhum número (os botões ficam escondidos, sem número inventado).
 */
import { AGENDA_SIMULADA, obterApiAgenda } from '@/features/painel/agenda/cliente'
import { whatsappEfetivo } from '@/features/painel/agenda/configuracoes'
import { lerWhatsAppPublico } from './whatsapp-publico'

const supabaseConfigurado = Boolean(
  (import.meta.env.VITE_SUPABASE_URL ?? '').trim() &&
  (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
)

interface ClienteComRpc {
  rpc(nome: string): PromiseLike<{ data: unknown; error: { message: string } | null }>
}

export async function buscarWhatsAppDasMentorias(): Promise<string | null> {
  if (AGENDA_SIMULADA) {
    return whatsappEfetivo(await (await obterApiAgenda()).lerConfiguracoes())
  }
  if (!supabaseConfigurado) return null
  const { obterSupabase } = await import('@/lib/supabase')
  const { data, error } = await (obterSupabase() as unknown as ClienteComRpc).rpc('config_publica')
  if (error) throw new Error('Não foi possível ler o WhatsApp das mentorias.')
  return lerWhatsAppPublico(data)
}
