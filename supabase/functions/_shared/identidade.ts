export interface IdentidadeLegal {
  nome: string
  razaoSocial: string
  cnpj: string
}

/** Reads config_publica() identity fields as one validated unit. */
export function lerIdentidadeLegal(bruto: unknown): IdentidadeLegal | null {
  if (!bruto || typeof bruto !== 'object') return null
  const empresa = (bruto as Record<string, unknown>).empresa
  if (!empresa || typeof empresa !== 'object') return null

  const { nome, razao_social: razaoSocial, cnpj } = empresa as Record<string, unknown>
  if (
    typeof nome !== 'string' ||
    !nome.trim() ||
    typeof razaoSocial !== 'string' ||
    !razaoSocial.trim() ||
    typeof cnpj !== 'string' ||
    !/^(?:[A-Z0-9]{12}[0-9]{2}|[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-[0-9]{2})$/i.test(cnpj.trim())
  ) return null

  const semControle = (valor: string) =>
    !Array.from(valor).some((caractere) => caractere.charCodeAt(0) < 32 || caractere.charCodeAt(0) === 127)
  if (!semControle(nome) || !semControle(razaoSocial) || !semControle(cnpj)) return null

  return { nome: nome.trim(), razaoSocial: razaoSocial.trim(), cnpj: cnpj.trim().toUpperCase() }
}

export async function carregarIdentidadeLegal(
  consultar?: () => PromiseLike<unknown>,
): Promise<IdentidadeLegal | undefined> {
  if (!consultar) return undefined
  try {
    return lerIdentidadeLegal(await consultar()) ?? undefined
  } catch {
    return undefined
  }
}
