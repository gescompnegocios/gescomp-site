import { cnpjValido, semCaracteresDeControle } from '../painel/agenda/empresa-config.ts'

export function lerIdentidadePublica(bruto: unknown) {
  if (bruto && typeof bruto === 'object') {
    const empresa = (bruto as Record<string, unknown>).empresa
    if (!empresa || typeof empresa !== 'object') return null
    const { nome, razao_social: razaoSocial, cnpj } = empresa as Record<string, unknown>
    if (
      typeof nome === 'string' &&
      nome.trim() &&
      semCaracteresDeControle(nome) &&
      typeof razaoSocial === 'string' &&
      razaoSocial.trim() &&
      semCaracteresDeControle(razaoSocial) &&
      typeof cnpj === 'string' &&
      semCaracteresDeControle(cnpj) &&
      cnpjValido(cnpj)
    ) {
      return {
        nome: nome.trim(),
        razaoSocial: razaoSocial.trim(),
        cnpj: cnpj.trim().toUpperCase(),
      }
    }
  }
  return null
}
