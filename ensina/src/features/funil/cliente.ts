/**
 * Escolhe a implementação de `ApiFunil` (a única parte do funil que lê variáveis do Vite).
 *  - Padrão (produção): API real, a Edge Function `funil-enviar` do Supabase.
 *  - `VITE_FUNIL_SIMULADO=true` (só desenvolvimento e capturas de tela): API simulada, sem rede.
 *    Uma URL do Supabase configurada sempre tem prioridade sobre a simulação.
 */
import { criarApiReal, type ApiFunil } from './api.ts'

const urlDoProjeto = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
/** A simulação está ligada nesta compilação? A tela mostra um aviso quando estiver. */
export const FUNIL_SIMULADO: boolean = !urlDoProjeto && import.meta.env.VITE_FUNIL_SIMULADO === 'true'

let cache: Promise<ApiFunil> | null = null

/** Devolve a API do funil, criada na primeira chamada. */
export function obterApiFunil(): Promise<ApiFunil> {
  if (cache) return cache
  cache = FUNIL_SIMULADO
    ? import('./api-simulada.ts').then((m) => m.criarApiSimulada())
    : Promise.resolve(
        criarApiReal({
          urlDoProjeto,
          chavePublica: (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim() || undefined,
          fetch: (url, init) => fetch(url, init),
        }),
      )
  return cache
}
