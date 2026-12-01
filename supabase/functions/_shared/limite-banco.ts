/**
 * Limitador de tentativas guardado no banco (tabela `limites_de_tentativa`), compartilhado por todas as
 * instâncias da Edge Function. Mesma interface do limitador em memória (`convite-validar/limite.ts`).
 * Se o banco falhar, a função lança o erro e a requisição é recusada (falha fechada).
 */
type ClienteRpc = {
  rpc(
    nome: string,
    argumentos: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: unknown }>
}

export function criarLimitadorNoBanco(cliente: ClienteRpc) {
  return {
    async contar(chave: string, desdeMs: number): Promise<number> {
      const { data, error } = await cliente.rpc('tentativas_contar', {
        p_chave: chave,
        p_desde: new Date(desdeMs).toISOString(),
      })
      if (error || typeof data !== 'number') throw new Error('Limite de tentativas indisponível.')
      return data
    },
    async registrar(chave: string): Promise<void> {
      const { error } = await cliente.rpc('tentativas_registrar', { p_chave: chave })
      if (error) throw new Error('Limite de tentativas indisponível.')
    },
  }
}
