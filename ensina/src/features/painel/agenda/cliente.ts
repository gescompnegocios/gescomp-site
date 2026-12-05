/**
 * Escolhe a implementação de `ApiAgenda` (a única parte da agenda do painel que lê variáveis do Vite).
 *  - Padrão (produção): API real, sobre o supabase-js, carregada só quando a tela precisa dela.
 *  - `VITE_PAINEL_SIMULADO=true` (só desenvolvimento e capturas): dados FICTÍCIOS em memória, sem rede.
 *    É ignorada se `VITE_SUPABASE_URL` e a chave pública estiverem preenchidas, para que um erro de
 *    configuração não troque o banco de verdade por dados de teste. NUNCA defina em produção.
 *    Com a simulação, `?simular=vazio` abre sem faixas nem bloqueios e `?simular=erro` faz as leituras falharem.
 *  - Sem Supabase e sem simulação: as telas dizem que o banco ainda não está ligado.
 */
import { ErroApiAgenda, MENSAGENS_DE_ERRO, type ApiAgenda } from './api'
import type { ClienteDaAgenda } from './api-real'

const supabaseConfigurado = Boolean(
  (import.meta.env.VITE_SUPABASE_URL ?? '').trim() &&
  (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
)

/** A simulação está ligada nesta compilação? As telas mostram um aviso quando estiver. */
export const AGENDA_SIMULADA: boolean =
  import.meta.env.DEV && import.meta.env.VITE_PAINEL_SIMULADO === 'true' && !supabaseConfigurado

const recusar = () =>
  Promise.reject(new ErroApiAgenda('configuracao', MENSAGENS_DE_ERRO.configuracao))

const apiSemConfiguracao: ApiAgenda = {
  lerConfiguracoes: recusar,
  salvarConfiguracoes: recusar,
  listarDisponibilidade: recusar,
  salvarDisponibilidade: recusar,
  listarBloqueios: recusar,
  criarBloqueio: recusar,
  removerBloqueio: recusar,
  listarFormatos: recusar,
  salvarFormatos: recusar,
  listarEncontrosOcupados: recusar,
}

let cache: Promise<ApiAgenda> | null = null

async function carregar(): Promise<ApiAgenda> {
  if (AGENDA_SIMULADA) {
    const { criarApiSimulada } = await import('./api-simulada')
    const modo = new URLSearchParams(window.location.search).get('simular')
    return criarApiSimulada({
      vazio: modo === 'vazio',
      falharAoCarregar: modo === 'erro',
      armazenamento: window.localStorage,
    })
  }
  if (!supabaseConfigurado) return apiSemConfiguracao
  const [{ obterSupabase }, { criarApiReal }] = await Promise.all([
    import('@/lib/supabase'),
    import('./api-real'),
  ])
  // A conversão evita comparar os tipos genéricos gigantes do SupabaseClient com a interface mínima
  // (TS2589), como na autenticação; a T-034 confere no projeto real.
  return criarApiReal(obterSupabase() as unknown as ClienteDaAgenda)
}

/** Devolve a API da agenda, criada na primeira chamada. */
export function obterApiAgenda(): Promise<ApiAgenda> {
  cache ??= carregar()
  return cache
}
