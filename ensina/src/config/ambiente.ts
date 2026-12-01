/** Variáveis públicas do app (VITE_*). Nunca coloque segredo aqui. */
function limpar(valor: string | undefined, padrao: string): string {
  const v = (valor ?? '').trim().replace(/\/+$/, '')
  return v || padrao
}

export const SITE_URL = limpar(
  import.meta.env.VITE_SITE_URL,
  'https://ensina.gescompnegocios.com.br',
)
export const SITE_PRINCIPAL_URL = limpar(
  import.meta.env.VITE_SITE_PRINCIPAL_URL,
  'https://gescompnegocios.com.br',
)
export const NOME_DO_APP = 'GESCOMP Ensina'
export const PREVIA_LOCAL_DA_MENTORIA =
  import.meta.env.DEV && import.meta.env.VITE_CHECKOUT_LOCAL === 'true'
