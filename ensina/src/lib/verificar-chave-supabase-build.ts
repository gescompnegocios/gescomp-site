import { Buffer } from 'node:buffer'
import type { Plugin } from 'vite'

export function chavePublicaDoSupabase(chave: string): boolean {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(chave)) return true
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(chave)) return false
  const payload = chave.split('.')[1]
  if (!payload) return false
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))?.role === 'anon'
  } catch {
    return false
  }
}

/** Modos de demonstração: só valem no `vite` de desenvolvimento, nunca num pacote publicável. */
export const VARIAVEIS_DE_DEMONSTRACAO = [
  'VITE_AUTH_SIMULADA',
  'VITE_PAINEL_SIMULADO',
  'VITE_FUNIL_SIMULADO',
  'VITE_CHECKOUT_LOCAL',
] as const

export function verificarChaveSupabaseBuild(): Plugin {
  return {
    name: 'verificar-chave-publica-do-supabase',
    configResolved(config) {
      if (config.command === 'build') {
        // Sem Supabase configurado, o modo simulado liberaria contas de teste no site publicado.
        const ligadas = VARIAVEIS_DE_DEMONSTRACAO.filter((nome) =>
          /^(true|1|yes|sim)$/i.test(String(config.env[nome] ?? '').trim()),
        )
        if (ligadas.length)
          throw new Error(
            'Modo de demonstração ligado no build (' +
              ligadas.join(', ') +
              '). Remova essas variáveis: a geração dos arquivos foi bloqueada.',
          )
      }
      const chave = String(config.env.VITE_SUPABASE_ANON_KEY ?? '').trim()
      const url = String(config.env.VITE_SUPABASE_URL ?? '').trim()
      if (Boolean(url) !== Boolean(chave)) {
        const faltando = url ? 'VITE_SUPABASE_ANON_KEY' : 'VITE_SUPABASE_URL'
        throw new Error('Configuração do Supabase incompleta: falta ' + faltando + '.')
      }
      if (chave && !chavePublicaDoSupabase(chave)) {
        throw new Error(
          'VITE_SUPABASE_ANON_KEY deve conter somente uma chave p\u00fablica do Supabase (publishable ou anon). A gera\u00e7\u00e3o dos arquivos foi bloqueada.',
        )
      }
    },
  }
}
