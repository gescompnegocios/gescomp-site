/**
 * Textos legais do app, num só lugar para importar:
 * - `PRIVACIDADE` (/privacidade): `textos-privacidade.ts`
 * - `REGRAS` (/regras): `textos-regras.ts`
 * - `COOKIES` (/cookies): `textos-cookies.ts`
 * Formato (seções, listas, tabelas, links): `textos-tipos.ts`.
 *
 * SITUAÇÃO: os três são MINUTAS (v0.4). Enquanto restar marcador de pendência (entre colchetes, com
 * A DEFINIR, CONFIRMAR ou PREENCHER) em qualquer arquivo de texto legal, NÃO se publica:
 * `npm run verificar:textos-legais` (em `ensina/`) falha e lista cada um. Ele é obrigatório antes de qualquer deploy.
 * Ao entrar o texto final, troque `situacao` para 'final' e atualize versão, data e sha256 em
 * `supabase/functions/_shared/versoes-legais.ts`.
 */
export type {
  DocumentoLegal,
  SecaoDeTexto,
  SubsecaoDeTexto,
  TabelaDeTexto,
} from './textos-tipos.ts'
export { COOKIES } from './textos-cookies.ts'
export { PRIVACIDADE } from './textos-privacidade.ts'
export { REGRAS } from './textos-regras.ts'

/**
 * Declaração de maioridade (T-052): só maiores de 18 anos. O texto é gravado com o consentimento
 * `maior_de_idade`; mudou o texto? Troque versão e sha256 em `supabase/functions/_shared/versoes-legais.ts`.
 */
export const DECLARACAO_MAIORIDADE = 'Declaro que tenho 18 anos ou mais.'
