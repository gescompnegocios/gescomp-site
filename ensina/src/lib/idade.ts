/**
 * Idade e faixa etária do aluno (T-069, decisão 2: estatística interna do painel). A data de nascimento é opcional.
 * Tudo conta na data de hoje em America/Sao_Paulo; nascido em 29/02 faz anos em 01/03 nos anos sem 29/02
 * (mesma regra de `ehMenorDe18`).
 */
import { hojeEmSaoPaulo } from './maioridade.ts'

export const FAIXAS_ETARIAS = ['18-24', '25-34', '35-44', '45+', 'nao_informado'] as const
export type FaixaEtaria = (typeof FAIXAS_ETARIAS)[number]

export const ROTULO_DA_FAIXA: Record<FaixaEtaria, string> = {
  '18-24': '18 a 24 anos',
  '25-34': '25 a 34 anos',
  '35-44': '35 a 44 anos',
  '45+': '45 anos ou mais',
  nao_informado: 'Não informado',
}

const DATA = /^(\d{4})-(\d{2})-(\d{2})/

/** Anos completos em `hoje` (aaaa-mm-dd). `null` se a data é vazia, inválida ou está no futuro. */
export function idadeEmAnos(nascimento: string | null | undefined, hoje: string = hojeEmSaoPaulo()): number | null {
  const n = nascimento ? DATA.exec(nascimento) : null
  const h = DATA.exec(hoje)
  if (!n || !h) return null
  const [na, nm, nd] = [Number(n[1]), Number(n[2]), Number(n[3])]
  // 29/02 em ano sem bissexto vira 01/03 (nm*100+nd = 229 < 301 faria aniversariar um dia antes).
  const bissexto = (a: number) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0
  const ha = Number(h[1])
  const aniversario = nm === 2 && nd === 29 && !bissexto(ha) ? 301 : nm * 100 + nd
  const idade = ha - na - (Number(h[2]) * 100 + Number(h[3]) < aniversario ? 1 : 0)
  return idade >= 0 ? idade : null
}

/** Menos de 18 não deveria existir (o cadastro recusa); se aparecer, vai para "Não informado". */
export function faixaEtaria(idade: number | null): FaixaEtaria {
  if (idade === null || idade < 18) return 'nao_informado'
  if (idade <= 24) return '18-24'
  if (idade <= 34) return '25-34'
  if (idade <= 44) return '35-44'
  return '45+'
}

/** Contagem por faixa (todas as faixas aparecem, mesmo com zero). */
export function resumoPorFaixa(
  nascimentos: readonly (string | null | undefined)[],
  hoje: string = hojeEmSaoPaulo(),
): Record<FaixaEtaria, number> {
  const resumo = { '18-24': 0, '25-34': 0, '35-44': 0, '45+': 0, nao_informado: 0 }
  for (const n of nascimentos) resumo[faixaEtaria(idadeEmAnos(n, hoje))]++
  return resumo
}
