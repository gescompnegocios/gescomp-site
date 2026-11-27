import { gerarDadosSimulados } from './dados-simulados.ts'
import type { Bloqueio } from './tipos.ts'
const CHAVE = 'gescomp-ensina-bloqueios-simulados-v1'
type Armazenamento = Pick<Storage, 'getItem' | 'setItem'>
export function lerBloqueios(
  armazenamento: Armazenamento = localStorage,
  inicial: Bloqueio[] = gerarDadosSimulados(new Date()).bloqueios,
): Bloqueio[] {
  try {
    const valor = armazenamento.getItem(CHAVE)
    if (valor === null) return inicial
    const dados: unknown = JSON.parse(valor)
    return Array.isArray(dados) ? (dados as Bloqueio[]) : inicial
  } catch {
    return inicial
  }
}
export function salvarBloqueios(
  bloqueios: Bloqueio[],
  armazenamento: Armazenamento = localStorage,
): void {
  armazenamento.setItem(CHAVE, JSON.stringify(bloqueios))
}
