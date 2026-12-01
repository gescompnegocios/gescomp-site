/**
 * Casca do ambiente Deno/Supabase (NÃO é testada no Node: usa `Deno.env` e `npm:`).
 * Mantida o mais fina possível; toda a lógica está nos módulos puros.
 *
 * Variáveis (secrets das Edge Functions; nunca no código nem no Git):
 *   SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (injetadas pelo Supabase), RESEND_API_KEY,
 *   EMAIL_FROM, EMAIL_REPLY_TO, PUBLIC_SITE_URL.
 */
import { createClient } from 'npm:@supabase/supabase-js@2.119.0'
import type { DependenciasAuth, Papel } from './auth.ts'
import type { ConfigResend } from './resend.ts'

// Declaração mínima para quem checa tipos fora do Deno.
declare const Deno: { env: { get(nome: string): string | undefined } }

export interface Ambiente {
  supabaseUrl: string | undefined
  serviceRoleKey: string | undefined
  publicSiteUrl: string | undefined
  resend: ConfigResend
}

export function lerAmbiente(): Ambiente {
  return {
    supabaseUrl: Deno.env.get('SUPABASE_URL'),
    serviceRoleKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
    publicSiteUrl: Deno.env.get('PUBLIC_SITE_URL'),
    resend: {
      apiKey: Deno.env.get('RESEND_API_KEY'),
      from: Deno.env.get('EMAIL_FROM'),
      replyTo: Deno.env.get('EMAIL_REPLY_TO'),
    },
  }
}

/** Cliente com a service_role: só dentro das Edge Functions, nunca devolvido ao navegador. */
export function criarClienteAdmin(amb: Ambiente) {
  if (!amb.supabaseUrl || !amb.serviceRoleKey) throw new Error('Supabase não configurado.')
  return createClient(amb.supabaseUrl, amb.serviceRoleKey, { auth: { persistSession: false } })
}

export function criarAuth(cliente: ReturnType<typeof criarClienteAdmin>): DependenciasAuth {
  return {
    async obterUsuario(token) {
      const { data, error } = await cliente.auth.getUser(token)
      if (error || !data.user) return null
      return { id: data.user.id, email: data.user.email ?? null }
    },
    async obterPapel(usuarioId) {
      const { data, error } = await cliente
        .from('perfis')
        .select('papel')
        .eq('id', usuarioId)
        .maybeSingle()
      if (error || !data) return null
      return data.papel === 'admin' || data.papel === 'aluno' ? (data.papel as Papel) : null
    },
    // Aluno desativado (ou sem ficha) é recusado; falha fechada se a consulta der erro.
    async contaAtiva(usuarioId, papel) {
      if (papel === 'admin') return true
      const { data, error } = await cliente
        .from('alunos')
        .select('ativo')
        .eq('id', usuarioId)
        .maybeSingle()
      return !error && data?.ativo === true
    },
  }
}
