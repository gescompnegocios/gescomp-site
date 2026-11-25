import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/** Erro de configuração com mensagem em português, pronta para mostrar ao usuário. */
export class ErroDeConfiguracao extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ErroDeConfiguracao'
  }
}

const URL_DO_PROJETO = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const CHAVE_PUBLICA = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

/** Lê o campo "role" de uma chave em formato JWT, sem validar assinatura. */
function papelDaChave(chave: string): string | null {
  const partes = chave.split('.')
  if (partes.length !== 3 || !partes[1]) return null
  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/')
    const json = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))
    const dados: unknown = JSON.parse(json)
    if (dados && typeof dados === 'object' && 'role' in dados) {
      return String((dados as { role: unknown }).role)
    }
  } catch {
    return null
  }
  return null
}

function validarConfiguracao(): void {
  const faltando: string[] = []
  if (!URL_DO_PROJETO) faltando.push('VITE_SUPABASE_URL')
  if (!CHAVE_PUBLICA) faltando.push('VITE_SUPABASE_ANON_KEY')
  if (faltando.length > 0) {
    throw new ErroDeConfiguracao(
      `Configuração do banco de dados incompleta: falta ${faltando.join(' e ')}. ` +
        'Preencha essas variáveis no arquivo .env (modelo em .env.example) e gere o app de novo.',
    )
  }
  const urlSegura = /^https:\/\//i.test(URL_DO_PROJETO)
  const urlLocal = /^http:\/\/(localhost|127\.0\.0\.1)/i.test(URL_DO_PROJETO)
  if (!urlSegura && !urlLocal) {
    throw new ErroDeConfiguracao(
      'VITE_SUPABASE_URL inválida: use o endereço completo do projeto, começando com https://.',
    )
  }
  const papel = papelDaChave(CHAVE_PUBLICA)
  if (CHAVE_PUBLICA.startsWith('sb_secret_') || (papel !== null && papel !== 'anon')) {
    throw new ErroDeConfiguracao(
      'A chave informada em VITE_SUPABASE_ANON_KEY não é a chave pública. ' +
        'Use somente a chave pública (anon/publishable). Chaves secretas nunca entram no navegador.',
    )
  }
}

/** Indica se as variáveis do Supabase estão preenchidas (sem lançar erro). */
export const supabaseConfigurado: boolean = Boolean(URL_DO_PROJETO && CHAVE_PUBLICA)

let cliente: SupabaseClient | null = null

/**
 * Devolve o cliente do Supabase, criado só na primeira chamada.
 * Se faltar URL ou chave pública, lança ErroDeConfiguracao. As telas que não usam o banco
 * nunca chamam esta função e continuam funcionando.
 */
export function obterSupabase(): SupabaseClient {
  if (cliente) return cliente
  validarConfiguracao()
  cliente = createClient(URL_DO_PROJETO, CHAVE_PUBLICA, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  return cliente
}
