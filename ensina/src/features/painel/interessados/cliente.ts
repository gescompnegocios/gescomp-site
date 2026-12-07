/**
 * Escolhe a implementação de `ApiInteressados` (a única parte do painel de interessados que lê variáveis
 * do Vite).
 *  - Padrão (produção): API real, sobre o supabase-js, carregada só quando a tela precisa dela.
 *  - `VITE_PAINEL_SIMULADO=true` (só desenvolvimento e capturas): fichas FICTÍCIAS em memória, sem rede.
 *    É ignorada se `VITE_SUPABASE_URL` e a chave pública estiverem preenchidas, para que um erro de
 *    configuração não troque o banco de verdade por dados de teste. NUNCA defina em produção.
 *  - Sem Supabase e sem simulação: a lista responde que o banco ainda não está ligado.
 */
import { ErroApiInteressados, MENSAGENS_DE_ERRO, type ApiInteressados } from './api'
import type { ClienteDeLeads } from './api-real'

const supabaseConfigurado = Boolean(
  (import.meta.env.VITE_SUPABASE_URL ?? '').trim() &&
  (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
)

/** A simulação está ligada nesta compilação? A tela mostra um aviso quando estiver. */
export const PAINEL_SIMULADO: boolean =
  import.meta.env.DEV && (import.meta.env.VITE_PAINEL_SIMULADO === 'true' ||
    import.meta.env.VITE_AUTH_SIMULADA === 'true') &&
  !supabaseConfigurado

const semConfiguracao = () =>
  Promise.reject(new ErroApiInteressados('configuracao', MENSAGENS_DE_ERRO.configuracao))

const apiSemConfiguracao: ApiInteressados = {
  listar: semConfiguracao,
  atualizar: semConfiguracao,
  conviteAtivo: semConfiguracao,
  gerarConvite: semConfiguracao,
  cancelarConvite: semConfiguracao,
  excluirDefinitivamente: semConfiguracao,
  registrarExportacao: semConfiguracao,
}

let apiManual: Promise<ReturnType<typeof import('./api-simulada').criarApiSimulada>> | null = null

export async function cadastrarInteressadoManual(dados: { nome: string; whatsapp: string; email: string }) {
  if (!PAINEL_SIMULADO) throw new ErroApiInteressados('configuracao', MENSAGENS_DE_ERRO.configuracao)
  apiManual ??= import('./api-simulada').then(({ criarApiSimulada }) => criarApiSimulada({ armazenamento: window.localStorage }))
  return (await apiManual).cadastrarManual(dados)
}

let cache: Promise<ApiInteressados> | null = null

async function carregar(): Promise<ApiInteressados> {
  if (PAINEL_SIMULADO) {
    apiManual ??= import('./api-simulada').then(({ criarApiSimulada }) => criarApiSimulada({ armazenamento: window.localStorage }))
    return apiManual
  }
  if (!supabaseConfigurado) return apiSemConfiguracao
  const [{ obterSupabase }, { criarApiReal }] = await Promise.all([
    import('@/lib/supabase'),
    import('./api-real'),
  ])
  // A conversão evita comparar os tipos genéricos gigantes do SupabaseClient com a interface mínima
  // (TS2589), como na autenticação; a T-034 confere no projeto real.
  return criarApiReal(obterSupabase() as unknown as ClienteDeLeads)
}

/** Devolve a API dos interessados, criada na primeira chamada. */
export function obterApiInteressados(): Promise<ApiInteressados> {
  cache ??= carregar()
  return cache
}
