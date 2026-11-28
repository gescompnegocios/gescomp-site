import { DADOS_DA_EMPRESA } from '../../config/metadados-legais.ts'
import { cnpjValido } from '../painel/agenda/empresa-config.ts'

const semCaracteresDeControle = (valor: string): boolean =>
  !Array.from(valor).some((caractere) => caractere.charCodeAt(0) < 32 || caractere.charCodeAt(0) === 127)

export function lerIdentidadePublica(bruto: unknown) {
  if (bruto && typeof bruto === 'object') {
    const empresa = (bruto as Record<string, unknown>).empresa
    if (!empresa || typeof empresa !== 'object') return { nome: 'GESCOMP', ...DADOS_DA_EMPRESA }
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
