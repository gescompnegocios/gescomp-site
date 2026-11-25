/**
 * Contrato de acesso a dados da função `convite-validar` (consulta só de leitura). A implementação
 * real (Supabase, `repositorio.ts`) e a de testes (a memória de `convite-gerar/memoria.ts`) ficam atrás
 * desta interface.
 */

export type StatusDoConvite = 'ativo' | 'usado' | 'cancelado'

/** O convite achado pelo hash do token, com o que a tela de cadastro precisa preencher. */
export interface ConviteParaValidar {
  token_hash: string
  status: StatusDoConvite
  /** Instante ISO (timestamptz). */
  expira_em: string
  encontros_total: number
  tema_slug: string | null
  tema_outro: string | null
  lead: { nome: string; whatsapp: string; email: string | null }
}

export interface RepositorioValidacao {
  /** Procura o convite pelo hash (coluna única `token_hash`). Null se não existir. */
  buscarPorHash(tokenHash: string): Promise<ConviteParaValidar | null>
}

/** Conta tentativas inválidas por chave (hash do IP) dentro de uma janela de tempo. */
export interface LimitadorDeTentativas {
  /** Quantas tentativas inválidas a chave tem desde o instante dado (ms desde 1970). */
  contar(chave: string, desdeMs: number): Promise<number> | number
  registrar(chave: string, agoraMs: number): Promise<void> | void
}
