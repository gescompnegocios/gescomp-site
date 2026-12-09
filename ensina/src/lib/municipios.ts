import { MUNICIPIOS_IBGE } from '../dados/municipios-ibge.ts'

export const MENSAGEM_CIDADE_UF = 'Escolha uma cidade que pertença ao estado selecionado.'

export function estadoOficial(uf: string): string | null {
  const sigla = uf.trim().toUpperCase()
  return Object.hasOwn(MUNICIPIOS_IBGE, sigla) ? sigla : null
}

export function cidadesDaUf(uf: string): readonly string[] {
  const sigla = estadoOficial(uf)
  return sigla ? (MUNICIPIOS_IBGE[sigla] ?? []) : []
}

const chaveDaCidade = (nome: string) =>
  nome
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('pt-BR')

/** Reconhece variações antigas de acento, espaços e caixa, mas devolve o nome oficial do IBGE. */
export function municipioOficial(uf: string, cidade: string): string | null {
  const cidades = cidadesDaUf(uf)
  const chave = chaveDaCidade(cidade)
  if (!chave) return null
  return cidades.find((nome) => chaveDaCidade(nome) === chave) ?? null
}

export function validarMunicipio(
  uf: string,
  cidade: string,
  obrigatorio = false,
): { uf?: string; cidade?: string } {
  const erros: { uf?: string; cidade?: string } = {}
  if ((obrigatorio || uf.trim() || cidade.trim()) && !estadoOficial(uf)) {
    erros.uf = 'Escolha o seu estado (UF).'
  }
  if ((obrigatorio || uf.trim()) && !cidade.trim()) {
    erros.cidade = 'Informe sua cidade.'
  } else if (cidade.trim() && !erros.uf && !municipioOficial(uf, cidade)) {
    erros.cidade = MENSAGEM_CIDADE_UF
  }
  return erros
}
