import { DADOS_DA_EMPRESA } from '../../config/metadados-legais.ts'
import { cnpjValido } from '../painel/agenda/empresa-config.ts'

export function lerIdentidadePublica(bruto: unknown) {
  if (bruto && typeof bruto === 'object') {
    const empresa = (bruto as Record<string, unknown>).empresa
    if (!empresa || typeof empresa !== 'object') return { nome: 'GESCOMP', ...DADOS_DA_EMPRESA }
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
      const razao = razaoSocial.trim()
      const documento = cnpj.trim()
      return {
        nome: nome.trim(),
        razaoSocial: razao,
        cnpj: documento,
        crc:
          nome.trim() === 'GESCOMP' &&
          razao === DADOS_DA_EMPRESA.razaoSocial &&
          documento.replace(/\D/g, '') === DADOS_DA_EMPRESA.cnpj.replace(/\D/g, '')
            ? DADOS_DA_EMPRESA.crc
            : null,
      }
    }
  }
  return { nome: 'GESCOMP', ...DADOS_DA_EMPRESA }
}
