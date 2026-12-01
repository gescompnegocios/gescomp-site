/**
 * De onde vem o WhatsApp dedicado dos botões do app.
 *  - Produção: `config_publica()` libera o número somente quando `whatsapp_mentorias_ok` é true.
 *  - Simulação: usa o número configurado para mentorias, sem fallback para o escritório.
 *  - Sem número configurado: os botões ficam escondidos.
 */

const supabaseConfigurado = Boolean(
  (import.meta.env.VITE_SUPABASE_URL ?? '').trim() &&
  (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
)

interface ClienteComRpc {
  rpc(nome: string): PromiseLike<{ data: unknown; error: { message: string } | null }>
}

export async function buscarConfiguracaoPublica(): Promise<unknown> {
  if (!supabaseConfigurado) {
    if (import.meta.env.VITE_PAINEL_SIMULADO !== 'true') return null
    const [{ obterApiAgenda }, { whatsappEfetivo }] = await Promise.all([
      import('@/features/painel/agenda/cliente'),
      import('@/features/painel/agenda/configuracoes'),
    ])
    const config = await (await obterApiAgenda()).lerConfiguracoes()
    return {
      whatsapp: whatsappEfetivo(config),
      whatsapp_mentorias_ok: true,
      video_apresentacao_url: config.video_apresentacao_url,
      empresa: {
        nome: config.empresa_nome,
        razao_social: config.empresa_razao_social,
        cnpj: config.empresa_cnpj,
      },
    }
  }
  const { obterSupabase } = await import('@/lib/supabase')
  const { data, error } = await (obterSupabase() as unknown as ClienteComRpc).rpc('config_publica')
  if (error) throw new Error('Não foi possível ler o WhatsApp das mentorias.')
  return data
}
