/**
 * Escolha de cookies (opt-in) guardada no `localStorage` do navegador (T-051).
 * Sem escolha válida, o Meta Pixel fica desligado. Funções puras recebem o armazenamento por
 * parâmetro (testáveis no Node); `consentimentoDoNavegador` é a instância usada pelo app.
 *
 * A versão da escolha é a da política de cookies (`VERSOES_LEGAIS.cookies`): ao mudar o texto dela e trocar
 * essa versão, quem escolheu antes é perguntado de novo. A escolha NÃO vai para o servidor.
 */
import { VERSOES_LEGAIS } from '../../../supabase/functions/_shared/versoes-legais.ts'

export type EscolhaDeCookies = 'aceito' | 'recusado'

export type RegistroDaEscolha = { escolha: EscolhaDeCookies; versao: string; em: string }

export type ArmazenamentoDeEscolha = {
  getItem(chave: string): string | null
  setItem(chave: string, valor: string): void
  removeItem(chave: string): void
}

export const VERSAO_COOKIES = VERSOES_LEGAIS.cookies.versao
export const CHAVE_DA_ESCOLHA = 'gescomp-ensina:cookies'

/** Escolha vigente, ou null se não houver, estiver corrompida ou for de uma versão antiga. */
export function lerEscolha(
  a: ArmazenamentoDeEscolha | null,
  versao: string = VERSAO_COOKIES,
): EscolhaDeCookies | null {
  if (!a) return null
  try {
    const bruto = a.getItem(CHAVE_DA_ESCOLHA)
    if (bruto === null) return null
    const dados: unknown = JSON.parse(bruto)
    if (!dados || typeof dados !== 'object') return null
    const { escolha, versao: versaoGuardada } = dados as Record<string, unknown>
    if (versaoGuardada !== versao) return null
    return escolha === 'aceito' || escolha === 'recusado' ? escolha : null
  } catch {
    return null
  }
}

export function gravarEscolha(
  a: ArmazenamentoDeEscolha | null,
  escolha: EscolhaDeCookies,
  agora: Date = new Date(),
  versao: string = VERSAO_COOKIES,
): void {
  const registro: RegistroDaEscolha = { escolha, versao, em: agora.toISOString() }
  try {
    a?.setItem(CHAVE_DA_ESCOLHA, JSON.stringify(registro))
  } catch {
    // Sem armazenamento: vale só nesta página (a escolha em memória), e perguntamos de novo depois.
  }
}

/** O banner deve aparecer? Só com Pixel configurado e sem escolha válida (ou se a pessoa pediu para rever). */
export function deveMostrarBanner(opcoes: {
  pixelAtivo: boolean
  escolha: EscolhaDeCookies | null
  reaberto: boolean
  /** A rota atual é pública e rastreada? Em telas privadas o banner não aparece sozinho. */
  rotaPublica: boolean
}): boolean {
  if (!opcoes.pixelAtivo) return false
  if (opcoes.reaberto) return true
  return opcoes.escolha === null && opcoes.rotaPublica
}

type Ouvinte = () => void

/** Estado da escolha com assinatura (para `useSyncExternalStore` e para o Pixel reagir). */
export function criarConsentimento(
  a: ArmazenamentoDeEscolha | null,
  versao: string = VERSAO_COOKIES,
) {
  let escolha = lerEscolha(a, versao)
  let reaberto = false
  const ouvintes = new Set<Ouvinte>()
  const avisar = () => ouvintes.forEach((o) => o())
  return {
    escolha: () => escolha,
    reaberto: () => reaberto,
    definir(nova: EscolhaDeCookies, agora: Date = new Date()) {
      gravarEscolha(a, nova, agora, versao)
      escolha = nova
      reaberto = false
      avisar()
    },
    /** O link "Preferências de cookies" do rodapé: mostra o banner de novo, sem apagar a escolha atual. */
    reabrir() {
      reaberto = true
      avisar()
    },
    assinar(ouvinte: Ouvinte) {
      ouvintes.add(ouvinte)
      return () => {
        ouvintes.delete(ouvinte)
      }
    },
  }
}

function localStorageDoNavegador(): ArmazenamentoDeEscolha | null {
  try {
    return (globalThis as { localStorage?: ArmazenamentoDeEscolha }).localStorage ?? null
  } catch {
    return null
  }
}

export const consentimentoDoNavegador = criarConsentimento(localStorageDoNavegador())
