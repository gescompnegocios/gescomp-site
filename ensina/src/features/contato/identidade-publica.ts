import { DADOS_DA_EMPRESA } from '../../config/metadados-legais.ts'
import { cnpjValido } from '../painel/agenda/empresa-config.ts'

export function lerIdentidadePublica(bruto: unknown) {
  if (bruto && typeof bruto === 'object') {
    const empresa = (bruto as Record<string, unknown>).empresa
    if (!empresa || typeof empresa !== 'object') return null
    const { nome, razao_social: razaoSocial, cnpj } = empresa as Record<string, unknown>
    if (
      typeof nome === 'string' &&
      nome.trim() &&
      !Array.from(nome).some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) &&
      typeof razaoSocial === 'string' &&
      razaoSocial.trim() &&
      !Array.from(razaoSocial).some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) &&
      typeof cnpj === 'string' &&
      cnpjValido(cnpj)
    ) {
      const documento = cnpj.trim()
      if (documento.replace(/\D/g, '') === DADOS_DA_EMPRESA.cnpj.replace(/\D/g, '')) return null
      return { nome: nome.trim(), razaoSocial: razaoSocial.trim(), cnpj: documento }
    }
  }
  return null
}
