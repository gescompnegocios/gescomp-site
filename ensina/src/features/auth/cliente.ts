/**
 * Escolhe a implementação de `ApiAuth` (a única parte da autenticação que lê variáveis do Vite).
 *  - Padrão (produção): API real, sobre o supabase-js (`api-real.ts`), carregada só quando uma tela
 *    protegida ou de login precisa dela (as páginas públicas não baixam o supabase-js).
 *  - `VITE_AUTH_SIMULADA=true` (só desenvolvimento e capturas): API simulada, sem rede e com contas
 *    fictícias. Ela é IGNORADA se `VITE_SUPABASE_URL` e a chave pública estiverem preenchidas, para que
 *    um erro de configuração não troque o login de verdade por contas de teste.
 *  - Sem Supabase e sem simulação: o login responde que o acesso não está configurado.
 */
import { SITE_URL } from '@/config/ambiente'
import { ErroApiAuth, type ApiAuth } from './api'
import type { ClienteAuthMinimo } from './api-real'
import { MENSAGENS } from './erros'

// Lido direto do ambiente (e não de `lib/supabase`) para não puxar o supabase-js para o pacote inicial.
const supabaseConfigurado = Boolean(
  (import.meta.env.VITE_SUPABASE_URL ?? '').trim() &&
  (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
)

/** A simulação está ligada nesta compilação? As telas mostram um aviso e as contas de teste. */
export const AUTH_SIMULADA: boolean =
  import.meta.env.DEV && (import.meta.env.VITE_AUTH_SIMULADA === 'true' ||
    import.meta.env.VITE_PAINEL_SIMULADO === 'true') &&
  !supabaseConfigurado

/** Implementação usada quando não há Supabase configurado: ninguém entra e o motivo fica claro. */
const apiSemConfiguracao: ApiAuth = {
  obterUsuario: () => Promise.resolve(null),
  entrar: () => Promise.reject(new ErroApiAuth('configuracao', MENSAGENS.configuracao)),
  sair: () => Promise.resolve(),
  recuperarSenha: () => Promise.reject(new ErroApiAuth('configuracao', MENSAGENS.configuracao)),
  definirNovaSenha: () => Promise.reject(new ErroApiAuth('configuracao', MENSAGENS.configuracao)),
  trocarSenha: () => Promise.reject(new ErroApiAuth('configuracao', MENSAGENS.configuracao)),
  carregarPerfil: () =>
    Promise.reject(new ErroApiAuth('perfil_indisponivel', MENSAGENS.perfil_indisponivel)),
  aoMudar: () => () => undefined,
}

async function carregarImplementacao(): Promise<ApiAuth> {
  if (AUTH_SIMULADA) {
    const { criarApiSimulada } = await import('./api-simulada')
    // sessionStorage guarda só o e-mail fictício da conta de teste (nunca token nem senha).
    return criarApiSimulada({
      armazenamento: window.sessionStorage,
      armazenamentoDosAlunos: window.localStorage,
    })
  }
  if (!supabaseConfigurado) return apiSemConfiguracao
  const [{ obterSupabase }, { criarApiReal }] = await Promise.all([
    import('@/lib/supabase'),
    import('./api-real'),
  ])
  // A conversão evita que o TypeScript compare os tipos genéricos gigantes do SupabaseClient com a
  // interface mínima (erro TS2589); o formato é o mesmo e a T-034 confere no projeto real.
  return criarApiReal(obterSupabase() as unknown as ClienteAuthMinimo, { urlDoSite: SITE_URL })
}

/** `ApiAuth` que só carrega a implementação na primeira chamada, mantendo a ordem dos pedidos. */
export function criarApiAuthPreguicosa(
  carregar: () => Promise<ApiAuth> = carregarImplementacao,
): ApiAuth {
  let promessa: Promise<ApiAuth> | null = null
  const api = () => (promessa ??= carregar())
  return {
    obterUsuario: () => api().then((a) => a.obterUsuario()),
    entrar: (email, senha) => api().then((a) => a.entrar(email, senha)),
    sair: () => api().then((a) => a.sair()),
    recuperarSenha: (email) => api().then((a) => a.recuperarSenha(email)),
    definirNovaSenha: (nova) => api().then((a) => a.definirNovaSenha(nova)),
    trocarSenha: (atual, nova) => api().then((a) => a.trocarSenha(atual, nova)),
    carregarPerfil: (usuario) => api().then((a) => a.carregarPerfil(usuario)),
    abrirLinkDeRecuperacaoSimulado: () =>
      api().then((a) =>
        a.abrirLinkDeRecuperacaoSimulado ? a.abrirLinkDeRecuperacaoSimulado() : false,
      ),
    aoMudar(ouvinte) {
      let cancelar: (() => void) | null = null
      let cancelado = false
      void api().then((a) => {
        if (!cancelado) cancelar = a.aoMudar(ouvinte)
      })
      return () => {
        cancelado = true
        cancelar?.()
      }
    },
  }
}

export async function obterEstadoDoAlunoSimulado() {
  if (AUTH_SIMULADA) return import('../painel/alunos/estado-simulado')
  throw new Error('A simulação de alunos não está habilitada.')
}

export async function obterAgendaSimulada() {
  if (AUTH_SIMULADA) return import('../painel/agenda/modo-simulado')
  throw new Error('A simulação da agenda não está habilitada.')
}

export async function carregarResumoSimulado() {
  if (AUTH_SIMULADA) return (await import('../painel/resumo/simulado')).resumoSimulado()
  throw new Error('A simulação do resumo não está habilitada.')
}
