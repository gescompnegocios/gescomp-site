export type CamposDaEmpresa = { nome: string; razaoSocial: string; cnpj: string }

export const cnpjValido = (cnpj: string): boolean =>
  /^(?:\d{14}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})$/.test(cnpj.trim())

export function mudancasDaEmpresa(campos: CamposDaEmpresa) {
  const nome = campos.nome.trim()
  const cnpj = campos.cnpj.trim()
  if (!nome || (cnpj && !cnpjValido(cnpj))) return null
  return {
    empresa_nome: nome,
    empresa_razao_social: campos.razaoSocial.trim() || null,
    empresa_cnpj: cnpj || null,
  }
}
