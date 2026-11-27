import type { FormatoDeMentoria } from '@/config/pagina-inicial'

export const CHAVE_FORMATOS_PUBLICOS = ['catalogo', 'formatos'] as const

type LinhaDeFormato = {
  encontros: number
  nome: string
  valor: number | string
  destaque: boolean
  ativo: boolean
  ordem: number
}

export function lerFormatosPublicos(linhas: readonly LinhaDeFormato[]): FormatoDeMentoria[] {
  return linhas
    .filter((linha) => linha.ativo)
    .sort((a, b) => a.ordem - b.ordem || a.encontros - b.encontros)
    .map(({ encontros, nome, valor, destaque }) => {
      const preco = typeof valor === 'string' && valor.trim() ? Number(valor) : valor
      if (
        !Number.isInteger(encontros) ||
        encontros < 1 ||
        !nome.trim() ||
        typeof preco !== 'number' ||
        !Number.isFinite(preco) ||
        preco < 0
      ) {
        throw new Error('Formato inválido no cat?logo p?blico.')
      }
      return { encontros, nome, valor: preco, destaque: destaque ? 'Mais completo' : undefined }
    })
}
