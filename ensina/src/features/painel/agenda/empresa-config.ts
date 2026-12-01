export type CamposDaEmpresa = { nome: string; razaoSocial: string; cnpj: string }

export const cnpjValido = (cnpj: string): boolean =>
  /^(?:[A-Z0-9]{12}[0-9]{2}|[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}\/[A-Z0-9]{4}-[0-9]{2})$/i.test(
    cnpj.trim(),
  )

export const semCaracteresDeControle = (valor: string): boolean =>
  !Array.from(valor).some(
    (caractere) => caractere.charCodeAt(0) < 32 || caractere.charCodeAt(0) === 127,
  )

export function mudancasDaEmpresa(campos: CamposDaEmpresa) {
  const nome = campos.nome.trim()
  const cnpj = campos.cnpj.trim()
  if (!nome || !Object.values(campos).every(semCaracteresDeControle) || (cnpj && !cnpjValido(cnpj)))
    return null
  return {
    empresa_nome: nome,
    empresa_razao_social: campos.razaoSocial.trim() || null,
    empresa_cnpj: cnpj.toUpperCase() || null,
  }
}
