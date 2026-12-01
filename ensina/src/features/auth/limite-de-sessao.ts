/**
 * Limite de sessão (decisão do Sr. Rafael, 01/12/2026): sai após 30 min sem uso e, mesmo em uso,
 * depois de 12 h do login. Avisa 1 min antes. Os instantes ficam no localStorage, então todas as abas
 * contam juntas e a recarga da página não zera a conta. O servidor complementa com token de 15 min.
 */
import type { EstadoDaSessao } from './estado'

export const LIMITES_DA_SESSAO = {
  semUsoMs: 30 * 60_000,
  maximoMs: 12 * 60 * 60_000,
  avisoMs: 60_000,
  verificarACadaMs: 15_000,
}
const CHAVE_INICIO = 'ensina:sessao-inicio'
const CHAVE_ULTIMO_USO = 'ensina:sessao-ultimo-uso'
const EVENTOS_DE_USO = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const

export function avaliarSessao(agora: number, inicio: number, ultimoUso: number) {
  const fim = Math.min(ultimoUso + LIMITES_DA_SESSAO.semUsoMs, inicio + LIMITES_DA_SESSAO.maximoMs)
  if (agora >= fim) return 'expirar'
  return agora >= fim - LIMITES_DA_SESSAO.avisoMs ? 'avisar' : 'ativa'
}

type Controlador = {
  assinar(ouvinte: () => void): () => void
  obterEstado(): EstadoDaSessao
  sair(motivo: 'expirou'): Promise<void>
}
type Ambiente = {
  agora(): number
  armazenamento: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  alvo: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>
  definirIntervalo(fn: () => void, ms: number): unknown
  limparIntervalo(id: unknown): void
  aoAvisar(avisar: boolean): void
}

export function vigiarLimiteDeSessao(controlador: Controlador, amb: Ambiente) {
  let ultimaGravacao = 0
  const dentro = () => {
    const tipo = controlador.obterEstado().tipo
    return tipo === 'autenticado' || tipo === 'perfil-indisponivel'
  }
  const ler = (chave: string) => Number(amb.armazenamento.getItem(chave)) || 0
  const registrarUso = (forcar = false) => {
    if (!dentro()) return
    const agora = amb.agora()
    if (!forcar && agora - ultimaGravacao < 5_000) return
    ultimaGravacao = agora
    amb.armazenamento.setItem(CHAVE_ULTIMO_USO, String(agora))
  }
  const aoMudar = () => {
    const estado = controlador.obterEstado()
    if (dentro() && !ler(CHAVE_INICIO)) {
      amb.armazenamento.setItem(CHAVE_INICIO, String(amb.agora()))
      registrarUso(true)
    } else if (estado.tipo === 'sem-sessao') {
      amb.armazenamento.removeItem(CHAVE_INICIO)
      amb.armazenamento.removeItem(CHAVE_ULTIMO_USO)
      amb.aoAvisar(false)
    }
  }
  const verificar = () => {
    if (!dentro()) return
    const agora = amb.agora()
    const situacao = avaliarSessao(
      agora,
      ler(CHAVE_INICIO) || agora,
      ler(CHAVE_ULTIMO_USO) || agora,
    )
    amb.aoAvisar(situacao === 'avisar')
    if (situacao === 'expirar') void controlador.sair('expirou')
  }
  const aoUsar = () => registrarUso()

  for (const evento of EVENTOS_DE_USO) amb.alvo.addEventListener(evento, aoUsar, { passive: true })
  const cancelarAssinatura = controlador.assinar(aoMudar)
  aoMudar()
  verificar()
  const intervalo = amb.definirIntervalo(verificar, LIMITES_DA_SESSAO.verificarACadaMs)

  return {
    /** "Continuar conectado" no aviso: conta como uso e tira o aviso. */
    continuar() {
      registrarUso(true)
      verificar()
    },
    parar() {
      for (const evento of EVENTOS_DE_USO) amb.alvo.removeEventListener(evento, aoUsar)
      cancelarAssinatura()
      amb.limparIntervalo(intervalo)
    },
  }
}
