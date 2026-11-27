export type ArmazenamentoLike = {
  getItem(chave: string): string | null
  setItem(chave: string, valor: string): void
  removeItem(chave: string): void
}

/** O `sessionStorage` do navegador, ou null se não houver (Node) ou o acesso for bloqueado. */
export function armazenamentoDaSessao(): ArmazenamentoLike | null {
  try {
    return (globalThis as { sessionStorage?: ArmazenamentoLike }).sessionStorage ?? null
  } catch {
    return null
  }
}
