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

export function verificarChaveSupabaseBuild(): Plugin {
  return {
    name: 'verificar-chave-publica-do-supabase',
    configResolved(config) {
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
