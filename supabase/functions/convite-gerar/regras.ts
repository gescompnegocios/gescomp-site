/**
 * Regras do convite no SERVIDOR (módulo puro, sem `Deno.*`): mensagem do WhatsApp, validade, hora do
 * lembrete E4, endereço do cadastro e conversões de valor. Fonte: `05-ensina/01-produto/fluxo-completo.md`
 * (passo 5) e `regras-de-negocio.md` (Convite). A cópia usada no navegador (simulação e testes da tela) está
 * em `ensina/src/features/painel/interessados/convite.ts`; `convite-gerar.test.ts` compara as duas.
 */
import { primeiroNome } from '../_shared/texto.ts'
import { TEMAS, TEMA_OUTRO_ROTULO } from '../funil-enviar/regras.ts'

export const FORMATOS_DE_ENCONTROS: readonly number[] = [1, 2, 4]
export const FORMA_DE_PAGAMENTO_PADRAO = 'InfinitePay'
/** Teto do valor (R$ 10.000,00): barra erro de digitação; o banco aceitaria até R$ 99.999.999,99. */
export const VALOR_MAXIMO_EM_CENTAVOS = 1_000_000
export const LEMBRETE_APOS_HORAS = 48
const HORA_MS = 3_600_000
const DIA_MS = 24 * HORA_MS

/** Data civil de hoje em Brasília (`AAAA-MM-DD`). */
export function hojeEmBrasilia(agora: Date): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(agora)
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? ''
  return `${valor('year')}-${valor('month')}-${valor('day')}`
}

/** Fim da validade: `agora` mais N dias corridos (N vem de `configuracoes.convite_validade_dias`). */
export function calcularExpiracao(agora: Date, dias: number): Date {
  return new Date(agora.getTime() + dias * DIA_MS)
}

/** Instante do lembrete E4: 48 horas depois de gerado o link. */
export function instanteDoLembrete(agora: Date): Date {
  return new Date(agora.getTime() + LEMBRETE_APOS_HORAS * HORA_MS)
}

/** O lembrete só faz sentido se sair ANTES de o link vencer (validade mínima de 1 dia < 48 h). */
export function lembreteCabeNaValidade(lembrete: Date, expiraEm: Date): boolean {
  return lembrete.getTime() < expiraEm.getTime()
}

/** Valor em centavos para o `numeric(10,2)` do banco, em reais. */
export function centavosParaReais(centavos: number): number {
  return Math.round(centavos) / 100
}

/** Título do tema do convite: o do catálogo, o texto livre ou "Outro assunto". */
export function tituloDoTemaDoConvite(slug: string | null, outro: string | null): string {
  if (slug) return TEMAS.find((t) => t.id === slug)?.titulo ?? slug
  return outro?.trim() || TEMA_OUTRO_ROTULO
}

/** `https://ensina.../cadastro/<token>`. A origem sai de `PUBLIC_SITE_URL` (sem barra no fim). */
export function urlDoCadastro(origemDoSite: string, token: string): string {
  return `${origemDoSite.replace(/\/+$/, '')}/cadastro/${token}`
}

/**
 * Mensagem pronta para a Gabriela mandar ao aluno (fluxo-completo.md, passo 5). O link vai em linha
 * própria: um ponto colado ao fim do endereço poderia entrar no link em alguns aplicativos e quebrá-lo.
 */
export function mensagemDoLinkDeCadastro(nomeCompleto: string, url: string): string {
  return (
    `Oi, ${primeiroNome(nomeCompleto)}! Pagamento confirmado, obrigada! ` +
    `Agora é só fazer o seu cadastro na área do aluno da GESCOMP Ensina por este link:\n` +
    `${url}\n\n` +
    `Leva 2 minutinhos. Assim que terminar, você recebe um e-mail com tudo explicado.`
  )
}
