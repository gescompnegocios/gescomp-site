/**
 * Parâmetros de campanha (anúncios) que a página inicial repassa ao funil.
 * Só estes são repassados: qualquer outra coisa na URL (por exemplo um token) fica para trás.
 */
export const PARAMETROS_DE_CAMPANHA = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
] as const

const TAMANHO_MAXIMO = 200

/**
 * Devolve `?utm_...=...` só com os parâmetros de campanha, ou '' se não houver nenhum.
 * O `fbclid` (identificador da Meta) só passa com `permitirFbclid`, isto é, com o aceite de cookies.
 */
export function parametrosDeCampanha(search: string, permitirFbclid = false): string {
  const origem = new URLSearchParams(search)
  const destino = new URLSearchParams()
  for (const nome of PARAMETROS_DE_CAMPANHA) {
    if (nome === 'fbclid' && !permitirFbclid) continue
    const valor = origem.get(nome)
    if (valor && valor.length <= TAMANHO_MAXIMO) destino.set(nome, valor)
  }
  const texto = destino.toString()
  return texto ? `?${texto}` : ''
}
