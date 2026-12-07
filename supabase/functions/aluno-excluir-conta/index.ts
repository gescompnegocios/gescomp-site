import { createClient } from 'npm:@supabase/supabase-js@2.119.0'
import { tratarExclusao } from './handler.ts'

const URL_PROJETO = Deno.env.get('SUPABASE_URL')
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')
const hml = URL_PROJETO === 'https://qoyvypeyqspdlkfermmd.supabase.co'
const SITE = hml
  ? 'https://gescomp-ensina-hml-20261201.gescompnegocios.workers.dev'
  : Deno.env.get('ENSINA_EXCLUSAO_SITE')
let ORIGEM = ''
try { if (SITE && new URL(SITE).protocol === 'https:') ORIGEM = new URL(SITE).origin } catch { /* fechado */ }
const config = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
const admin = URL_PROJETO && SERVICO ? createClient(URL_PROJETO, SERVICO, config) : null

Deno.serve((req) => tratarExclusao(req, {
  origem: ORIGEM,
  async aluno(jwt) {
    if (!admin) throw new Error('Auth indisponivel')
    const { data, error } = await admin.auth.getUser(jwt)
    if (error || !data.user?.email) return null
    const uid = data.user.id
    const p = await admin.from('perfis').select('papel').eq('id', uid).maybeSingle()
    const a = await admin.from('alunos').select('ativo').eq('id', uid).maybeSingle()
    if (p.error || a.error) throw new Error('Banco indisponivel')
    return p.data?.papel === 'aluno' && a.data?.ativo ? { id: uid, email: data.user.email } : null
  },
  async podeTentar(id) {
    const { data, error } = await admin!.rpc('exclusao_conta_tentar', { p_aluno: id })
    if (error) throw new Error('Limite indisponivel')
    return data === true
  },
  async confirmarSenha(id, email, password) {
    if (!URL_PROJETO || !PUBLICA) throw new Error('Auth indisponivel')
    const isolado = createClient(URL_PROJETO, PUBLICA, config)
    const r = await isolado.auth.signInWithPassword({ email, password })
    if (r.error) {
      if (r.error.code === 'invalid_credentials') return false
      throw new Error('Auth indisponivel')
    }
    const logout = await isolado.auth.signOut({ scope: 'local' })
    if (logout.error) throw new Error('Sessao temporaria indisponivel')
    return r.data.user?.id === id && !!r.data.session
  },
  async excluir(id, email, credito) {
    const { data, error } = await admin!.rpc('solicitar_exclusao_conta', {
      p_aluno: id, p_email: email, p_modalidade: credito.modalidade,
      p_confirmacao: credito.confirmacao, p_versao: credito.versao,
    })
    if (error) throw new Error('Exclusao indisponivel')
    return typeof data === 'string' ? data : 'recusada'
  },
}))
