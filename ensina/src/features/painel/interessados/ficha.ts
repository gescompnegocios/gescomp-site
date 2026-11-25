/**
 * Conteúdo legível da ficha: as respostas do funil com a PERGUNTA em texto (nunca a chave do campo),
 * o tema, a origem (UTMs) e a mensagem do WhatsApp.
 */
import {
  CRC_SITUACOES,
  INVESTIMENTO,
  PASSOS,
  PERFIS,
  QUANDO,
  TEMAS,
  TEMA_OUTRO_ROTULO,
  type Opcao,
} from '../../../config/funil.ts'
import { montarLinkWhatsApp } from '../../../lib/whatsapp.ts'
import type { Lead } from './tipos.ts'

function perguntaDoCampo(campo: string): string {
  for (const passo of PASSOS) {
    if (passo.tipo !== 'contato' && passo.campo === campo) return passo.pergunta
  }
  return campo
}

/** O funil grava o rótulo; fichas antigas podem ter o `id`. Aceita os dois e devolve o texto legível. */
export function rotuloDaOpcao(opcoes: readonly Opcao[], valor: string | null): string | null {
  if (!valor || !valor.trim()) return null
  const texto = valor.trim()
  return opcoes.find((o) => o.id === texto)?.rotulo ?? texto
}

/** Título do tema: o do catálogo (pelo `slug`), o texto livre de "Outro assunto" ou nada. */
export function temaDoLead(lead: Pick<Lead, 'tema_slug' | 'tema_outro'>): string {
  if (lead.tema_slug) return TEMAS.find((t) => t.id === lead.tema_slug)?.rotulo ?? lead.tema_slug
  const outro = lead.tema_outro?.trim()
  return outro ? `${TEMA_OUTRO_ROTULO}: ${outro}` : TEMA_OUTRO_ROTULO
}

/** Só o título do tema para listas curtas ("Outro assunto" sem o texto livre). */
export function temaCurto(lead: Pick<Lead, 'tema_slug' | 'tema_outro'>): string {
  if (lead.tema_slug) return TEMAS.find((t) => t.id === lead.tema_slug)?.rotulo ?? lead.tema_slug
  return TEMA_OUTRO_ROTULO
}

export function perfilDoLead(lead: Pick<Lead, 'perfil'>): string | null {
  return rotuloDaOpcao(PERFIS, lead.perfil)
}

export type RespostaLegivel = { pergunta: string; resposta: string; vazia: boolean }

const NAO_RESPONDIDA = 'Não respondida'

/**
 * As respostas do funil na ordem das perguntas, cada uma com o texto da pergunta.
 * A dificuldade (pergunta 4) NÃO entra aqui: a ficha a mostra à parte, em destaque.
 */
export function respostasDoFunil(lead: Lead): RespostaLegivel[] {
  const linha = (campo: string, valor: string | null): RespostaLegivel => ({
    pergunta: perguntaDoCampo(campo),
    resposta: valor ?? NAO_RESPONDIDA,
    vazia: valor === null,
  })
  return [
    linha('perfil', rotuloDaOpcao(PERFIS, lead.perfil)),
    linha('crc_situacao', rotuloDaOpcao(CRC_SITUACOES, lead.crc_situacao)),
    linha('tema_id', temaDoLead(lead)),
    linha('quando', rotuloDaOpcao(QUANDO, lead.quando)),
    linha('investimento', rotuloDaOpcao(INVESTIMENTO, lead.investimento)),
  ]
}

export function perguntaDaDificuldade(): string {
  return perguntaDoCampo('dificuldade')
}

const ROTULOS_DE_ORIGEM: ReadonlyArray<readonly [string, string]> = [
  ['utm_source', 'Origem'],
  ['utm_medium', 'Meio'],
  ['utm_campaign', 'Campanha'],
  ['utm_content', 'Anúncio ou conteúdo'],
  ['utm_term', 'Termo'],
  ['referrer', 'Veio de'],
  ['fbclid', 'Clique do Facebook ou Instagram'],
]

export type ItemDeOrigem = { rotulo: string; valor: string }

/** Origem da visita em itens legíveis; `fbclid` (identificador longo) aparece só como "registrado". */
export function origemDoLead(utm: Record<string, string>): ItemDeOrigem[] {
  const itens: ItemDeOrigem[] = []
  for (const [chave, rotulo] of ROTULOS_DE_ORIGEM) {
    const valor = utm[chave]?.trim()
    if (!valor) continue
    itens.push({ rotulo, valor: chave === 'fbclid' ? 'registrado' : valor })
  }
  return itens
}

/** Resumo curto da origem para a planilha e para listas ("instagram · lancamento-nov"). */
export function resumoDaOrigem(utm: Record<string, string>): { origem: string; campanha: string } {
  return { origem: utm.utm_source?.trim() ?? '', campanha: utm.utm_campaign?.trim() ?? '' }
}

/** Primeiro nome para a saudação ("Maria Souza" vira "Maria"). */
export function primeiroNomeDoLead(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? ''
}

/** Mensagem curta que a Gabriela envia ao abrir a conversa. */
export function mensagemDoWhatsApp(
  lead: Pick<Lead, 'nome' | 'codigo' | 'tema_slug' | 'tema_outro'>,
): string {
  const tema = lead.tema_slug ? temaCurto(lead) : lead.tema_outro?.trim() || TEMA_OUTRO_ROTULO
  return (
    `Olá, ${primeiroNomeDoLead(lead.nome)}! Aqui é a Gabriela, da GESCOMP Ensina. ` +
    `Vi suas respostas (código ${lead.codigo}) e queria conversar com você sobre ${tema}.`
  )
}

/** Link `wa.me` para abrir a conversa, ou null se o número do cadastro for inválido. */
export function linkDoWhatsApp(
  lead: Pick<Lead, 'nome' | 'codigo' | 'whatsapp' | 'tema_slug' | 'tema_outro'>,
): string | null {
  return montarLinkWhatsApp(lead.whatsapp, mensagemDoWhatsApp(lead))
}
