/**
 * Tradução dos erros do Auth do Supabase para mensagens em português.
 * Regras: nunca revelar se um e-mail existe (login e recuperação) e nunca repassar o texto cru do
 * servidor (em inglês e às vezes técnico).
 */
import { ErroApiAuth, type CodigoDeErroAuth } from './api.ts'

export const MENSAGENS: Record<CodigoDeErroAuth, string> = {
  credenciais: 'E-mail ou senha incorretos. Confira os dados e tente de novo.',
  muitas_tentativas: 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.',
  link_expirado:
    'Este link expirou ou já foi usado. Peça um novo link em "Esqueci a senha" e use o e-mail mais recente.',
  senha_igual: 'A nova senha precisa ser diferente da atual.',
  senha_fraca:
    'Essa senha é fraca ou já apareceu em vazamentos. Escolha outra, com pelo menos 8 caracteres.',
  senha_atual_incorreta: 'A senha atual não confere.',
  acesso_suspenso: 'Seu acesso está suspenso. Fale com a GESCOMP.',
  sem_conexao: 'Não foi possível conectar agora. Confira sua internet e tente de novo.',
  sem_sessao: 'Sua sessão terminou. Entre de novo para continuar.',
  perfil_indisponivel:
    'Entramos na sua conta, mas não foi possível carregar o seu perfil. Tente de novo em instantes.',
  configuracao: 'O acesso ainda não está configurado neste ambiente.',
  desconhecido: 'Não foi possível concluir agora. Tente novamente em instantes.',
}

type ErroCru = {
  code?: unknown
  status?: unknown
  name?: unknown
  message?: unknown
}

export type ContextoDoErro = 'login' | 'recuperar' | 'redefinir' | 'trocar-senha'

function texto(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

/** Converte qualquer erro (do supabase-js, de rede ou nosso) em `ErroApiAuth` com mensagem pronta. */
export function traduzirErroDeAuth(erro: unknown, contexto: ContextoDoErro): ErroApiAuth {
  if (erro instanceof ErroApiAuth) return erro
  const e: ErroCru = erro && typeof erro === 'object' ? (erro as ErroCru) : {}
  const codigo = texto(e.code).toLowerCase()
  const nome = texto(e.name)
  const mensagem = texto(e.message).toLowerCase()
  const status = typeof e.status === 'number' ? e.status : 0

  const como = (c: CodigoDeErroAuth) => new ErroApiAuth(c, MENSAGENS[c])

  // Sem rede: o supabase-js usa AuthRetryableFetchError (status 0) ou o TypeError do fetch.
  if (
    nome === 'AuthRetryableFetchError' ||
    nome === 'TypeError' ||
    /failed to fetch|networkerror|network request failed|load failed/.test(mensagem)
  ) {
    return como('sem_conexao')
  }

  if (
    codigo === 'over_request_rate_limit' ||
    codigo === 'over_email_send_rate_limit' ||
    codigo === 'over_sms_send_rate_limit' ||
    status === 429 ||
    /rate limit|too many requests|security purposes/.test(mensagem)
  ) {
    return como('muitas_tentativas')
  }

  if (codigo === 'user_banned') return como('acesso_suspenso')

  if (
    codigo === 'otp_expired' ||
    codigo === 'flow_state_expired' ||
    codigo === 'flow_state_not_found' ||
    codigo === 'session_expired' ||
    codigo === 'session_not_found' ||
    codigo === 'bad_jwt' ||
    /otp_expired|link is invalid or has expired|token has expired/.test(mensagem)
  ) {
    // Fora do fluxo do link, sessão vencida pede novo login; dentro dele, link vencido.
    return como(contexto === 'redefinir' ? 'link_expirado' : 'sem_sessao')
  }

  if (codigo === 'same_password' || /different from the old password/.test(mensagem)) {
    return como('senha_igual')
  }
  if (codigo === 'weak_password' || /password is known to be weak|weak password/.test(mensagem)) {
    return como('senha_fraca')
  }
  if (codigo === 'reauthentication_needed' || codigo === 'reauthentication_not_valid') {
    return como('sem_sessao')
  }

  if (contexto === 'login') {
    // Senha errada, e-mail inexistente e e-mail não confirmado recebem a MESMA resposta.
    if (
      codigo === 'invalid_credentials' ||
      codigo === 'user_not_found' ||
      codigo === 'email_not_confirmed' ||
      codigo === 'validation_failed' ||
      /invalid login credentials|email not confirmed/.test(mensagem) ||
      status === 400
    ) {
      return como('credenciais')
    }
  }

  return como('desconhecido')
}

/**
 * Mensagem do "Esqueci a senha". Devolve `null` quando a tela deve mostrar a resposta NEUTRA de
 * sucesso (qualquer erro que poderia revelar se o e-mail existe vira sucesso). Só falha de rede e
 * excesso de pedidos aparecem, porque não dependem de o e-mail ter cadastro.
 */
export function erroVisivelDaRecuperacao(erro: unknown): ErroApiAuth | null {
  const traduzido = traduzirErroDeAuth(erro, 'recuperar')
  if (traduzido.codigo === 'sem_conexao' || traduzido.codigo === 'muitas_tentativas') {
    return traduzido
  }
  return null
}

/**
 * Lê o erro que o Supabase põe na URL quando o link do e-mail está vencido ou foi usado:
 * `#error=access_denied&error_code=otp_expired&error_description=...` (ou os mesmos campos em `?`).
 * Devolve `link_expirado` se houver erro; `null` se a URL estiver limpa.
 */
export function erroDoLinkNaUrl(hash: string, busca: string): ErroApiAuth | null {
  const juntar = (s: string) => new URLSearchParams(s.replace(/^[#?]/, ''))
  for (const params of [juntar(hash), juntar(busca)]) {
    if (params.has('error') || params.has('error_code') || params.has('error_description')) {
      return new ErroApiAuth('link_expirado', MENSAGENS.link_expirado)
    }
  }
  return null
}

/**
 * A página foi aberta pelo link do e-mail de redefinição? Reconhece os três formatos do Supabase:
 * `#access_token=...&type=recovery` (implícito), `?code=...` (PKCE) e `?token_hash=...&type=recovery`.
 * Deve ser lido na PRIMEIRA renderização da página, antes de o supabase-js limpar o endereço.
 */
export function veioDoLinkDeRecuperacao(hash: string, busca: string): boolean {
  const h = new URLSearchParams(hash.replace(/^#/, ''))
  const b = new URLSearchParams(busca.replace(/^\?/, ''))
  if (h.get('type') === 'recovery' && h.has('access_token')) return true
  if (b.get('type') === 'recovery' && b.has('token_hash')) return true
  const code = b.get('code')
  return code !== null && code.length >= 8
}
