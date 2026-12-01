/**
 * Conferência de quem está chamando a função: JWT do Supabase Auth e papel (`perfis.papel`).
 *
 * Módulo puro: a verificação do token e a leitura do papel chegam por parâmetro (na casca
 * da função vêm de `admin.auth.getUser(token)` e de uma consulta a `perfis` com a service_role).
 * Quem garante os dados é a RLS; aqui só decidimos se a chamada pode seguir.
 */

export type Papel = 'admin' | 'aluno'

export interface UsuarioAutenticado {
  id: string
  email?: string | null
  papel: Papel
}

export interface DependenciasAuth {
  /** Valida o JWT no Supabase Auth. Devolve null se o token for inválido ou expirado. */
  obterUsuario(token: string): Promise<{ id: string; email?: string | null } | null>
  /** Papel do usuário em `perfis`. Null se não houver perfil. */
  obterPapel(usuarioId: string): Promise<Papel | null>
  /** A conta pode usar o sistema? (aluno desativado em `alunos.ativo` não pode.) Ausente = não confere. */
  contaAtiva?(usuarioId: string, papel: Papel): Promise<boolean>
}

export type ResultadoAuth =
  | { ok: true; usuario: UsuarioAutenticado }
  | { ok: false; status: 401 | 403 | 500; mensagem: string }

/** Lê o token do cabeçalho `Authorization: Bearer <jwt>`. */
export function extrairToken(req: Request): string | null {
  const cabecalho = req.headers.get('Authorization')
  if (!cabecalho) return null
  const m = /^Bearer\s+(\S+)$/i.exec(cabecalho.trim())
  return m?.[1] ?? null
}

/** Confere o JWT e descobre o papel. Nunca lança. */
export async function autenticar(req: Request, deps: DependenciasAuth): Promise<ResultadoAuth> {
  const token = extrairToken(req)
  if (!token) return { ok: false, status: 401, mensagem: 'Entre na sua conta para continuar.' }
  try {
    const usuario = await deps.obterUsuario(token)
    if (!usuario?.id) {
      return { ok: false, status: 401, mensagem: 'Sua sessão expirou. Entre novamente.' }
    }
    const papel = await deps.obterPapel(usuario.id)
    if (papel !== 'admin' && papel !== 'aluno') {
      return { ok: false, status: 403, mensagem: 'Você não tem permissão para esta ação.' }
    }
    if (deps.contaAtiva && !(await deps.contaAtiva(usuario.id, papel))) {
      return { ok: false, status: 403, mensagem: 'Você não tem permissão para esta ação.' }
    }
    return { ok: true, usuario: { id: usuario.id, email: usuario.email ?? null, papel } }
  } catch {
    return {
      ok: false,
      status: 500,
      mensagem: 'Não foi possível verificar o seu acesso. Tente novamente.',
    }
  }
}

/** Só administradores (Gabriela e o suporte). */
export function exigirAdmin(resultado: ResultadoAuth): ResultadoAuth {
  if (!resultado.ok) return resultado
  if (resultado.usuario.papel !== 'admin') {
    return { ok: false, status: 403, mensagem: 'Você não tem permissão para esta ação.' }
  }
  return resultado
}
