/**
 * Trava de maioridade (T-052): só maiores de 18 anos. Conferência do NAVEGADOR (conforto de quem digita);
 * o servidor repete a regra em `supabase/functions/_shared/maioridade.ts` e é quem vale.
 */
import { DADOS_DA_EMPRESA } from '../config/metadados-legais.ts'

const ORIENTACAO = `Quem tem menos de 18 anos deve falar com a GESCOMP junto com o responsável: ${DADOS_DA_EMPRESA.email}.`

/** Erro da caixa "Declaro que tenho 18 anos ou mais" desmarcada. */
export const MSG_DECLARACAO_OBRIGATORIA = `Marque a declaração para continuar. A mentoria é só para maiores de 18 anos. ${ORIENTACAO}`

/** Erro da data de nascimento que indica menos de 18 anos. */
export const MSG_MENOR_DE_IDADE = `A mentoria é só para maiores de 18 anos. ${ORIENTACAO}`

/** Data de hoje (aaaa-mm-dd) em America/Sao_Paulo. */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora)
}

/**
 * `nascimento` em aaaa-mm-dd: verdadeiro se ainda não fez 18 anos em `hoje` (aaaa-mm-dd).
 * Nascido em 29/02 completa 18 anos em 01/03 nos anos sem 29/02. Data no futuro conta como menor.
 */
export function ehMenorDe18(nascimento: string, hoje: string = hojeEmSaoPaulo()): boolean {
  const [ano, resto] = [nascimento.slice(0, 4), nascimento.slice(4)]
  return `${String(Number(ano) + 18).padStart(4, '0')}${resto}` > hoje
}
