/**
 * `ApiAuth` real, sobre o `@supabase/supabase-js`. Escrita para produção; NUNCA foi executada contra um
 * projeto Supabase de verdade (T-034 faz o primeiro teste real). Os testes usam um cliente falso com o
 * mesmo formato, só para conferir o que é chamado e como os erros são traduzidos.
 *
 * Sessão: o supabase-js guarda e renova o token sozinho (`persistSession` e `autoRefreshToken`, ver
 * `lib/supabase.ts`). Nada aqui escreve token, e-mail ou senha em armazenamento do navegador.
 * Segurança: só a chave pública (anon) chega ao navegador; o que cada pessoa vê é decidido pela RLS.
 */
import {
  ErroApiAuth,
  type ApiAuth,
  type EventoDeAuth,
  type PerfilDoUsuario,
  type UsuarioAuth,
} from './api.ts'
import { MENSAGENS, traduzirErroDeAuth } from './erros.ts'

type ErroDoSupabase = { message: string; code?: string; status?: number; name?: string } | null
type UsuarioDoSupabase = { id: string; email?: string | null }
type SessaoDoSupabase = { user: UsuarioDoSupabase } | null

/** Só o que usamos do cliente do Supabase (o `SupabaseClient` de verdade satisfaz esta forma). */
export interface ClienteAuthMinimo {
  auth: {
    signInWithPassword(c: {
      email: string
      password: string
    }): Promise<{ data: { user: UsuarioDoSupabase | null }; error: ErroDoSupabase }>
    signOut(): Promise<{ error: ErroDoSupabase }>
    resetPasswordForEmail(
      email: string,
      opcoes: { redirectTo: string },
    ): Promise<{ error: ErroDoSupabase }>
    updateUser(a: { password: string }): Promise<{ error: ErroDoSupabase }>
    getSession(): Promise<{ data: { session: SessaoDoSupabase }; error: ErroDoSupabase }>
    onAuthStateChange(ouvinte: (evento: string, sessao: SessaoDoSupabase) => void): {
      data: { subscription: { unsubscribe(): void } }
    }
  }
  from(tabela: string): ConsultaMinima
}

interface ConsultaMinima {
  select(colunas: string): {
    eq(
      coluna: string,
      valor: string,
    ): {
      maybeSingle(): PromiseLike<{ data: Record<string, unknown> | null; error: ErroDoSupabase }>
    }
  }
}

export type OpcoesDaApiReal = {
  /** Endereço público do app, sem barra no fim (VITE_SITE_URL). O link do e-mail volta para cá. */
  urlDoSite: string
  /** Caminho da tela de nova senha (padrão `/redefinir-senha`). */
  caminhoDeRedefinicao?: string
}

function usuarioDe(u: UsuarioDoSupabase | null | undefined): UsuarioAuth | null {
  if (!u?.id) return null
  return { id: u.id, email: u.email ?? '' }
}

const EVENTOS: Record<string, EventoDeAuth | undefined> = {
  SIGNED_IN: 'entrou',
  SIGNED_OUT: 'saiu',
  TOKEN_REFRESHED: 'renovou',
  PASSWORD_RECOVERY: 'recuperacao',
  USER_UPDATED: 'atualizou',
}

export function criarApiReal(cliente: ClienteAuthMinimo, opcoes: OpcoesDaApiReal): ApiAuth {
  const base = opcoes.urlDoSite.trim().replace(/\/+$/, '')
  const caminho = opcoes.caminhoDeRedefinicao ?? '/redefinir-senha'

  return {
    async obterUsuario() {
      const { data, error } = await cliente.auth.getSession()
      if (error) return null
      return usuarioDe(data.session?.user)
    },

    async entrar(email, senha) {
      let resposta: Awaited<ReturnType<ClienteAuthMinimo['auth']['signInWithPassword']>>
      try {
        resposta = await cliente.auth.signInWithPassword({ email, password: senha })
      } catch (e) {
        throw traduzirErroDeAuth(e, 'login')
      }
      if (resposta.error) throw traduzirErroDeAuth(resposta.error, 'login')
      const usuario = usuarioDe(resposta.data.user)
      if (!usuario) throw new ErroApiAuth('desconhecido', MENSAGENS.desconhecido)
      return usuario
    },

    async sair() {
      // scope local (padrão): encerra só este aparelho. Erro de rede não impede o descarte local.
      const { error } = await cliente.auth.signOut()
      if (error) throw traduzirErroDeAuth(error, 'login')
    },

    async recuperarSenha(email) {
      try {
        const { error } = await cliente.auth.resetPasswordForEmail(email, {
          redirectTo: `${base}${caminho}`,
        })
        if (error) throw error
      } catch (e) {
        throw traduzirErroDeAuth(e, 'recuperar')
      }
    },

    async definirNovaSenha(novaSenha) {
      try {
        const { error } = await cliente.auth.updateUser({ password: novaSenha })
        if (error) throw error
      } catch (e) {
        throw traduzirErroDeAuth(e, 'redefinir')
      }
    },

    async trocarSenha(senhaAtual, novaSenha) {
      const { data, error } = await cliente.auth.getSession()
      const email = data.session?.user.email
      if (error || !email) throw new ErroApiAuth('sem_sessao', MENSAGENS.sem_sessao)
      // Confere a senha atual com um novo login do próprio usuário (mesma conta, mesma sessão).
      try {
        const conferencia = await cliente.auth.signInWithPassword({ email, password: senhaAtual })
        if (conferencia.error) throw conferencia.error
      } catch (e) {
        const t = traduzirErroDeAuth(e, 'login')
        throw t.codigo === 'credenciais'
          ? new ErroApiAuth('senha_atual_incorreta', MENSAGENS.senha_atual_incorreta)
          : t
      }
      try {
        const { error: erroDaTroca } = await cliente.auth.updateUser({ password: novaSenha })
        if (erroDaTroca) throw erroDaTroca
      } catch (e) {
        throw traduzirErroDeAuth(e, 'trocar-senha')
      }
    },

    async carregarPerfil(usuario) {
      const perfis = await cliente
        .from('perfis')
        .select('id, papel, nome, email')
        .eq('id', usuario.id)
        .maybeSingle()
      const linha = perfis.data
      if (perfis.error || !linha) {
        throw new ErroApiAuth('perfil_indisponivel', MENSAGENS.perfil_indisponivel)
      }
      const papel = linha.papel
      if (papel !== 'admin' && papel !== 'aluno') {
        throw new ErroApiAuth('perfil_indisponivel', MENSAGENS.perfil_indisponivel)
      }
      let ativo = true
      if (papel === 'aluno') {
        const aluno = await cliente
          .from('alunos')
          .select('ativo')
          .eq('id', usuario.id)
          .maybeSingle()
        // Sem linha em `alunos` não há aluno: tratado como perfil indisponível (a RLS barra de qualquer forma).
        if (aluno.error || !aluno.data || typeof aluno.data.ativo !== 'boolean') {
          throw new ErroApiAuth('perfil_indisponivel', MENSAGENS.perfil_indisponivel)
        }
        ativo = aluno.data.ativo
      }
      const perfil: PerfilDoUsuario = {
        id: usuario.id,
        papel,
        nome: typeof linha.nome === 'string' ? linha.nome : '',
        email: typeof linha.email === 'string' && linha.email ? linha.email : usuario.email,
        ativo,
      }
      return perfil
    },

    aoMudar(ouvinte) {
      const { data } = cliente.auth.onAuthStateChange((evento, sessao) => {
        const nosso = EVENTOS[evento]
        // INITIAL_SESSION é coberto por `obterUsuario()`; eventos desconhecidos são ignorados.
        if (!nosso) return
        ouvinte(nosso, usuarioDe(sessao?.user))
      })
      return () => data.subscription.unsubscribe()
    },
  }
}
