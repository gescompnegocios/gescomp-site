import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { EstadoDaSessao } from './estado'
import { LIMITES_DA_SESSAO, avaliarSessao, vigiarLimiteDeSessao } from './limite-de-sessao.ts'

const MIN = 60_000
const autenticado = { tipo: 'autenticado' } as EstadoDaSessao

// Relógio, armazenamento compartilhado (como o localStorage entre abas) e eventos simulados.
function montar(armazem = new Map<string, string>(), relogio = { t: 1_000_000 }) {
  let estado: EstadoDaSessao = autenticado
  const ouvintes = new Set<() => void>()
  const eventos = new Map<string, () => void>()
  let verificar: () => void = () => {}
  const avisos: boolean[] = []
  const saidas: string[] = []
  const controlador = {
    assinar: (o: () => void) => (ouvintes.add(o), () => ouvintes.delete(o)),
    obterEstado: () => estado,
    sair: async (motivo: 'expirou') => {
      saidas.push(motivo)
      estado = { tipo: 'sem-sessao', motivo } as EstadoDaSessao
      ouvintes.forEach((o) => o())
    },
  }
  const vigia = vigiarLimiteDeSessao(controlador, {
    agora: () => relogio.t,
    armazenamento: {
      getItem: (k) => armazem.get(k) ?? null,
      setItem: (k, v) => void armazem.set(k, v),
      removeItem: (k) => void armazem.delete(k),
    },
    alvo: {
      addEventListener: (e: string, f: unknown) => void eventos.set(e, f as () => void),
      removeEventListener: (e: string) => void eventos.delete(e),
    },
    definirIntervalo: (f) => ((verificar = f), 1),
    limparIntervalo: () => {},
    aoAvisar: (a) => avisos.push(a),
  })
  const passar = (ms: number) => {
    relogio.t += ms
    verificar()
  }
  return { vigia, passar, avisos, saidas, eventos, armazem, relogio }
}

describe('limite de sessão', () => {
  it('avalia: ativa, aviso no último minuto e expira em 30 min sem uso ou 12 h no total', () => {
    const t = 0
    assert.equal(avaliarSessao(t + 28 * MIN, t, t), 'ativa')
    assert.equal(avaliarSessao(t + 29.5 * MIN, t, t), 'avisar')
    assert.equal(avaliarSessao(t + 30 * MIN, t, t), 'expirar')
    // Em uso constante, ainda assim encerra ao completar 12 h.
    const maximo = LIMITES_DA_SESSAO.maximoMs
    assert.equal(avaliarSessao(t + maximo, t, t + maximo - 1), 'expirar')
  })

  it('sem uso: avisa e depois sai com o motivo "expirou", limpando os registros', () => {
    const { passar, avisos, saidas, armazem } = montar()
    passar(29.5 * MIN)
    assert.equal(avisos.at(-1), true)
    assert.deepEqual(saidas, [])
    passar(1 * MIN)
    assert.deepEqual(saidas, ['expirou'])
    assert.equal(armazem.size, 0)
  })

  it('o uso adia a saída; "Continuar conectado" também conta como uso', () => {
    const { passar, saidas, eventos, vigia, avisos } = montar()
    for (let i = 0; i < 6; i++) {
      passar(20 * MIN)
      eventos.get('pointerdown')?.()
    }
    assert.deepEqual(saidas, [], '2 horas em uso não encerram a sessão')
    passar(29.5 * MIN)
    vigia.continuar()
    assert.equal(avisos.at(-1), false)
    passar(20 * MIN)
    assert.deepEqual(saidas, [])
  })

  it('a conta é compartilhada: outra aba e a recarga da página não zeram os 30 min', () => {
    const armazem = new Map<string, string>()
    const relogio = { t: 5_000_000 }
    const primeira = montar(armazem, relogio)
    primeira.passar(20 * MIN)
    primeira.vigia.parar()
    const recarregada = montar(armazem, relogio)
    recarregada.passar(10 * MIN)
    assert.deepEqual(recarregada.saidas, ['expirou'])
  })
})
