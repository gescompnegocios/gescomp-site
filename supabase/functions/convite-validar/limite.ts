/**
 * Limitador de tentativas inválidas EM MEMÓRIA do processo (módulo puro).
 *
 * Limitação conhecida: cada instância da Edge Function tem a sua própria contagem, que some quando a
 * instância é reciclada. O token tem 256 bits (adivinhar é inviável); o limite serve para frear raspagem
 * e abuso barato, não como barreira de segurança. Para um limite compartilhado e durável a T-034 pode
 * acrescentar uma tabela de tentativas (ver Q-023); `LimitadorDeTentativas` isola essa troca.
 */
import type { LimitadorDeTentativas } from './tipos.ts'

export function criarLimitadorEmMemoria(opcoes: { maximoDeChaves?: number } = {}): LimitadorDeTentativas {
  const maximoDeChaves = opcoes.maximoDeChaves ?? 5000
  const tentativas = new Map<string, number[]>()

  return {
    contar(chave, desdeMs) {
      const lista = tentativas.get(chave)
      if (!lista) return 0
      const recentes = lista.filter((t) => t >= desdeMs)
      if (recentes.length === 0) tentativas.delete(chave)
      else if (recentes.length !== lista.length) tentativas.set(chave, recentes)
      return recentes.length
    },
    registrar(chave, agoraMs) {
      const lista = tentativas.get(chave) ?? []
      lista.push(agoraMs)
      // Guarda só o necessário por chave e limita o total de chaves (a mais antiga sai primeiro).
      if (lista.length > 200) lista.splice(0, lista.length - 200)
      tentativas.delete(chave)
      tentativas.set(chave, lista)
      while (tentativas.size > maximoDeChaves) {
        const primeira = tentativas.keys().next().value
        if (primeira === undefined) break
        tentativas.delete(primeira)
      }
    },
  }
}
