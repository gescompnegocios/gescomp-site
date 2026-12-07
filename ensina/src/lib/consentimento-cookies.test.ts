/** Testes da escolha de cookies (opt-in): gravação, versão antiga, revogação e quando o banner aparece. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CHAVE_DA_ESCOLHA,
  VERSAO_COOKIES,
  criarConsentimento,
  deveMostrarBanner,
  gravarEscolha,
  lerEscolha,
} from './consentimento-cookies.ts'

function falso() {
  const dados = new Map<string, string>()
  return {
    dados,
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, v),
    removeItem: (k: string) => void dados.delete(k),
  }
}

describe('lerEscolha e gravarEscolha', () => {
  it('sem nada guardado (ou sem armazenamento) não há escolha', () => {
    assert.equal(lerEscolha(falso()), null)
    assert.equal(lerEscolha(null), null)
  })
  it('grava escolha, versão e data, e lê de volta', () => {
    const a = falso()
    gravarEscolha(a, 'aceito', new Date('2026-12-07T15:00:00Z'))
    assert.deepEqual(JSON.parse(a.dados.get(CHAVE_DA_ESCOLHA) ?? ''), {
      escolha: 'aceito',
      versao: VERSAO_COOKIES,
      em: '2026-12-07T15:00:00.000Z',
    })
    assert.equal(lerEscolha(a), 'aceito')
    gravarEscolha(a, 'recusado')
    assert.equal(lerEscolha(a), 'recusado')
  })
  it('escolha de versão antiga vale como sem escolha (pergunta de novo)', () => {
    const a = falso()
    gravarEscolha(a, 'aceito', new Date(), 'cookies-antiga')
    assert.equal(lerEscolha(a), null)
    assert.equal(lerEscolha(a, 'cookies-antiga'), 'aceito')
  })
  it('dado corrompido ou com valor estranho é ignorado', () => {
    const a = falso()
    for (const ruim of [
      '{',
      'null',
      '"aceito"',
      '{"escolha":"talvez","versao":"' + VERSAO_COOKIES + '"}',
    ]) {
      a.dados.set(CHAVE_DA_ESCOLHA, ruim)
      assert.equal(lerEscolha(a), null)
    }
  })
  it('armazenamento que falha não derruba nada', () => {
    const quebrado = {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('cheio')
      },
      removeItem: () => {},
    }
    assert.equal(lerEscolha(quebrado), null)
    assert.doesNotThrow(() => gravarEscolha(quebrado, 'aceito'))
    assert.doesNotThrow(() => gravarEscolha(null, 'aceito'))
  })
})

describe('criarConsentimento', () => {
  it('começa com a escolha guardada, avisa quem assina e persiste a mudança (revogação)', () => {
    const a = falso()
    gravarEscolha(a, 'aceito')
    const c = criarConsentimento(a)
    assert.equal(c.escolha(), 'aceito')
    let avisos = 0
    const cancelar = c.assinar(() => {
      avisos += 1
    })
    c.definir('recusado')
    assert.equal(c.escolha(), 'recusado')
    assert.equal(lerEscolha(a), 'recusado')
    assert.equal(avisos, 1)
    cancelar()
    c.definir('aceito')
    assert.equal(avisos, 1)
  })
  it('reabrir mantém a escolha e escolher de novo fecha', () => {
    const c = criarConsentimento(falso())
    c.definir('aceito')
    c.reabrir()
    assert.equal(c.reaberto(), true)
    assert.equal(c.escolha(), 'aceito')
    c.definir('recusado')
    assert.equal(c.reaberto(), false)
  })
})

describe('deveMostrarBanner', () => {
  const base = { pixelAtivo: true, escolha: null, reaberto: false, rotaPublica: true } as const
  it('aparece com Pixel configurado, sem escolha e em rota pública', () => {
    assert.equal(deveMostrarBanner(base), true)
  })
  it('não aparece sem Pixel configurado, nem reaberto', () => {
    assert.equal(deveMostrarBanner({ ...base, pixelAtivo: false }), false)
    assert.equal(deveMostrarBanner({ ...base, pixelAtivo: false, reaberto: true }), false)
  })
  it('não aparece depois de escolher, nem em rota privada', () => {
    assert.equal(deveMostrarBanner({ ...base, escolha: 'aceito' }), false)
    assert.equal(deveMostrarBanner({ ...base, escolha: 'recusado' }), false)
    assert.equal(deveMostrarBanner({ ...base, rotaPublica: false }), false)
  })
  it('reaberto pelo rodapé aparece mesmo com escolha feita', () => {
    assert.equal(deveMostrarBanner({ ...base, escolha: 'aceito', reaberto: true }), true)
  })
})
