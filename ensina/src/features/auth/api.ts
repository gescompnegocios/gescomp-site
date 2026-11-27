/**
 * Autenticação atrás de uma interface (`ApiAuth`).
 *  - `api-real.ts`: implementação sobre o `@supabase/supabase-js` (produção).
 *  - `api-simulada.ts`: versão de desenvolvimento e de testes, sem rede e sem dados reais.
 * As telas e os guardas só conhecem esta interface; quem escolhe a implementação é `cliente.ts`.
 *
 * Na API real, quem guarda o token (e o renova) é o supabase-js. A API simulada usa sessionStorage
 * somente para a conta `.test` e localStorage para as fichas fictícias do painel.
 */

export type Papel = 'admin' | 'aluno'

/** Quem está logado, como o Auth do Supabase informa. */
export type UsuarioAuth = {
  id: string
  email: string
}

/** Linha de `perfis` (e, para aluno, o `ativo` de `alunos`). Só é lida depois do login. */
export type PerfilDoUsuario = {
  id: string
  papel: Papel
  nome: string
  email: string
  /** Para `admin` é sempre true; para `aluno` vem de `alunos.ativo`. */
  ativo: boolean
}

export type EventoDeAuth = 'entrou' | 'saiu' | 'renovou' | 'recuperacao' | 'atualizou' | 'aluno_alterado'

export type CodigoDeErroAuth =
  | 'credenciais'
  | 'muitas_tentativas'
  | 'link_expirado'
  | 'senha_igual'
  | 'senha_fraca'
  | 'senha_atual_incorreta'
  | 'acesso_suspenso'
  | 'sem_conexao'
  | 'sem_sessao'
  | 'perfil_indisponivel'
  | 'configuracao'
  | 'desconhecido'

/** Erro de autenticação já traduzido: `message` é uma frase em português pronta para a tela. */
export class ErroApiAuth extends Error {
  codigo: CodigoDeErroAuth
  constructor(codigo: CodigoDeErroAuth, mensagem: string) {
    super(mensagem)
    this.name = 'ErroApiAuth'
    this.codigo = codigo
  }
}

export interface ApiAuth {
  /** Sessão restaurada (ao recarregar a página) ou null. Não lança por falta de sessão. */
  obterUsuario(): Promise<UsuarioAuth | null>
  /** Login por e-mail e senha. Lança `ErroApiAuth` com mensagem pronta. */
  entrar(email: string, senha: string): Promise<UsuarioAuth>
  /** Encerra a sessão neste aparelho. */
  sair(): Promise<void>
  /** Pede o e-mail de redefinição. O link volta para `<site>/redefinir-senha`. */
  recuperarSenha(email: string): Promise<void>
  /** Define a nova senha da sessão atual (vinda do link do e-mail). */
  definirNovaSenha(novaSenha: string): Promise<void>
  /** Troca a senha de quem já está logado, conferindo antes a senha atual. */
  trocarSenha(senhaAtual: string, novaSenha: string): Promise<void>
  /** Lê `perfis` (e `alunos.ativo`). Lança `perfil_indisponivel` se não houver perfil legível. */
  carregarPerfil(usuario: UsuarioAuth): Promise<PerfilDoUsuario>
  /** Avisa quando a sessão muda (entrou, saiu, renovou, link de recuperação). Devolve o cancelamento. */
  aoMudar(ouvinte: (evento: EventoDeAuth, usuario: UsuarioAuth | null) => void): () => void
  /** Só na versão simulada: finge o clique no link do e-mail de redefinição. */
  abrirLinkDeRecuperacaoSimulado?(): Promise<boolean>
}
