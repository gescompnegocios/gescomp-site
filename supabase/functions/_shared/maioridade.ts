/**
 * Trava de maioridade no SERVIDOR (T-052). Espelha `ensina/src/lib/maioridade.ts`
 * (sem dependências, para rodar em Deno). Quem decide é este arquivo.
 */

/** Erro de quem não enviou a declaração "tenho 18 anos ou mais". */
export const MSG_DECLARACAO_OBRIGATORIA =
  'Para continuar, é preciso declarar que você tem 18 anos ou mais.'

/** Erro da data de nascimento que indica menos de 18 anos. */
export const MSG_MENOR_DE_IDADE =
  'A mentoria é só para maiores de 18 anos. Quem tem menos de 18 deve falar com a GESCOMP junto com o responsável.'

/** Data de hoje (aaaa-mm-dd) em America/Sao_Paulo. */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora)
}

/**
 * `nascimento` em aaaa-mm-dd: verdadeiro se ainda não fez 18 anos em `hoje` (aaaa-mm-dd).
 * Nascido em 29/02 completa 18 anos em 01/03 nos anos sem 29/02. Data no futuro conta como menor.
 */
export function ehMenorDe18(nascimento: string, hoje: string = hojeEmSaoPaulo()): boolean {
  const ano = nascimento.slice(0, 4)
  return `${String(Number(ano) + 18).padStart(4, '0')}${nascimento.slice(4)}` > hoje
}
