import { ErroApiAlunos, type ApiAlunos } from './api.ts'
import type { ClienteAlunos } from './api-real.ts'

const configurado = Boolean(
  (import.meta.env.VITE_SUPABASE_URL ?? '').trim() &&
  (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
)
export const ALUNOS_SIMULADOS =
  import.meta.env.DEV && (import.meta.env.VITE_PAINEL_SIMULADO === 'true' ||
    import.meta.env.VITE_AUTH_SIMULADA === 'true') &&
  !configurado
const semConfig = async (): Promise<never> => {
  throw new ErroApiAlunos('O painel ainda não está ligado ao banco de dados neste ambiente.')
}
let api: Promise<ApiAlunos> | null = null
async function carregar(): Promise<ApiAlunos> {
  if (ALUNOS_SIMULADOS)
    return (await import('./api-simulada.ts')).criarApiSimulada({
      armazenamento: typeof window === 'undefined' ? undefined : window.localStorage,
    })
  if (!configurado)
    return {
      listar: semConfig,
      listarInativos: semConfig,
      excluirInativo: semConfig,
      buscar: semConfig,
      atualizar: semConfig,
      salvarNota: semConfig,
      adicionarContratacao: semConfig,
      definirAcesso: semConfig,
      reenviarBoasVindas: semConfig,
      atualizarEncontro: semConfig,
      excluirLocal: semConfig,
      concluirExclusao: semConfig,
      marcarReembolso: semConfig,
      registrarExportacao: semConfig,
    }
  const [{ obterSupabase }, { criarApiReal }] = await Promise.all([
    import('@/lib/supabase'),
    import('./api-real.ts'),
  ])
  return criarApiReal(obterSupabase() as unknown as ClienteAlunos)
}
export function obterApiAlunos() {
  api ??= carregar()
  return api
}
