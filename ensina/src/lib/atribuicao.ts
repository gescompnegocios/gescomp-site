/**
 * Origem da visita: UTMs, `fbclid` e referrer, capturados na PRIMEIRA visita da sessão e guardados
 * no `sessionStorage` para o funil enviar junto com as respostas (ficam em `leads.utm`).
 * Sem dado pessoal: só os parâmetros de campanha da URL e o endereço (sem consulta) de quem indicou.
 */
import { PARAMETROS_DE_CAMPANHA } from './utm.ts'

export type Atribuicao = Partial<
  Record<(typeof PARAMETROS_DE_CAMPANHA)[number] | 'referrer', string>
>

type ArmazenamentoLike = {
  getItem(chave: string): string | null
  setItem(chave: string, valor: string): void
}

export const CHAVE_DA_ATRIBUICAO = 'gescomp-ensina:atribuicao'
const TAMANHO_MAXIMO = 200

/** Endereço do referrer sem consulta nem fragmento. Vazio se for o próprio app ou inválido. */
export function referrerExterno(referrer: string, origemDoApp: string): string | undefined {
  if (!referrer) return undefined
  try {
    const url = new URL(referrer)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined
    if (url.origin === origemDoApp) return undefined
    return `${url.origin}${url.pathname}`.slice(0, 300)
  } catch {
    return undefined
  }
}

/**
 * Extrai os parâmetros de campanha da consulta da URL e o referrer externo.
 * O `fbclid` (identificador da Meta) só entra com `permitirFbclid`, isto é, com o aceite de cookies (T-051).
 */
export function lerAtribuicao(
  search: string,
  referrer: string,
  origemDoApp: string,
  permitirFbclid = false,
): Atribuicao {
  const consulta = new URLSearchParams(search)
  const saida: Atribuicao = {}
  for (const nome of PARAMETROS_DE_CAMPANHA) {
    if (nome === 'fbclid' && !permitirFbclid) continue
    const valor = consulta.get(nome)
    if (valor && valor.length <= TAMANHO_MAXIMO) saida[nome] = valor
  }
  const externo = referrerExterno(referrer, origemDoApp)
  if (externo) saida.referrer = externo
  return saida
}

function ler(a: ArmazenamentoLike | null): Atribuicao | null {
  if (!a) return null
  try {
    const bruto = a.getItem(CHAVE_DA_ATRIBUICAO)
    if (bruto === null) return null
    const dados: unknown = JSON.parse(bruto)
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return null
    const saida: Atribuicao = {}
    for (const nome of [...PARAMETROS_DE_CAMPANHA, 'referrer'] as const) {
      const v = (dados as Record<string, unknown>)[nome]
      if (typeof v === 'string' && v.length <= 300) saida[nome] = v
    }
    return saida
  } catch {
    return null
  }
}

const temCampanha = (x: Atribuicao) => PARAMETROS_DE_CAMPANHA.some((n) => Boolean(x[n]))

/**
 * Chame uma vez ao abrir o app. Na primeira visita da sessão guarda a origem; depois não sobrescreve,
 * a menos que a primeira visita não tivesse nenhum parâmetro de campanha e esta tenha (aí a campanha vale mais).
 */
export function capturarPrimeiraVisita(
  a: ArmazenamentoLike | null,
  search: string,
  referrer: string,
  origemDoApp: string,
  permitirFbclid = false,
): Atribuicao {
  const guardada = ler(a)
  const atual = lerAtribuicao(search, referrer, origemDoApp, permitirFbclid)
  if (guardada && (temCampanha(guardada) || !temCampanha(atual))) return guardada
  const nova: Atribuicao =
    guardada?.referrer && !atual.referrer ? { ...atual, referrer: guardada.referrer } : atual
  try {
    a?.setItem(CHAVE_DA_ATRIBUICAO, JSON.stringify(nova))
  } catch {
    // Sem armazenamento: o funil segue sem origem guardada.
  }
  return nova
}

/** A origem guardada nesta sessão (vazia se não houver). */
export function atribuicaoGuardada(a: ArmazenamentoLike | null): Atribuicao {
  return ler(a) ?? {}
}

/** Ao recusar ou revogar os cookies, apaga o `fbclid` já guardado nesta sessão. */
export function removerFbclid(a: ArmazenamentoLike | null): void {
  const guardada = ler(a)
  if (!a || !guardada || guardada.fbclid === undefined) return
  delete guardada.fbclid
  try {
    a.setItem(CHAVE_DA_ATRIBUICAO, JSON.stringify(guardada))
  } catch {
    // Sem armazenamento: nada guardado a remover.
  }
}
