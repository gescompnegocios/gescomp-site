/** Testes do carregamento do script da Meta e da remoção de cookies, com window/document falsos. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { criarPixel } from './pixel-nucleo.ts'
import {
  URL_DO_SCRIPT_DA_META,
  carregarScriptDaMeta,
  removerCookiesDaMeta,
  type FbqDaMeta,
} from './pixel-navegador.ts'

function navegadorFalso() {
  const scripts: { async: boolean; src: string }[] = []
  const win: { fbq?: FbqDaMeta } = {}
  const doc = {
    head: {
      appendChild: (no: unknown) => void scripts.push(no as { async: boolean; src: string }),
    },
    createElement: () => ({ async: false, src: '' }),
  }
  return { scripts, win, doc }
}

describe('Pixel ligado ao navegador (falso)', () => {
  function montar(aceito: boolean) {
    const n = navegadorFalso()
    const pixel = criarPixel({
      id: '000000000000000',
      carregar: () => carregarScriptDaMeta(n.win, n.doc),
      consentido: () => aceito,
      limparRastros: () => {},
    })
    return { ...n, pixel }
  }

  it('sem aceite não injeta script (nenhuma requisição a facebook.net) nem cria window.fbq', () => {
    const t = montar(false)
    t.pixel.pageView('/')
    t.pixel.lead()
    assert.equal(t.scripts.length, 0)
    assert.equal(t.win.fbq, undefined)
  })

  it('com aceite injeta o fbevents.js uma vez e enfileira init e eventos', () => {
    const t = montar(true)
    t.pixel.pageView('/')
    t.pixel.lead()
    assert.equal(t.scripts.length, 1)
    assert.equal(t.scripts[0]?.src, URL_DO_SCRIPT_DA_META)
    assert.ok(t.win.fbq)
    assert.deepEqual(t.win.fbq.queue.at(-1), ['track', 'Lead'])
  })
})

describe('carregarScriptDaMeta', () => {
  it('desliga o PageView automático em mudança de rota (disablePushState) antes de injetar o script', () => {
    const n = navegadorFalso()
    let disableAoInjetar: boolean | undefined
    const doc = {
      ...n.doc,
      head: { appendChild: () => void (disableAoInjetar = n.win.fbq?.disablePushState) },
    }
    const fbq = carregarScriptDaMeta(n.win, doc) as FbqDaMeta
    assert.equal(fbq.disablePushState, true)
    assert.equal(disableAoInjetar, true)
  })
})

describe('removerCookiesDaMeta', () => {
  it('expira _fbp e _fbc no host e nos domínios-pai', () => {
    const gravados: string[] = []
    const doc = {
      set cookie(valor: string) {
        gravados.push(valor)
      },
      get cookie() {
        return ''
      },
    }
    removerCookiesDaMeta(doc, 'ensina.gescomp.com.br')
    for (const nome of ['_fbp', '_fbc']) {
      const doNome = gravados.filter((g) => g.startsWith(`${nome}=;`))
      assert.ok(doNome.every((g) => g.includes('expires=Thu, 01 Jan 1970')))
      for (const d of [
        '',
        'domain=.ensina.gescomp.com.br',
        'domain=.gescomp.com.br',
        'domain=.com.br',
      ]) {
        assert.ok(
          doNome.some((g) => (d ? g.endsWith(d) : !g.includes('domain='))),
          `${nome} ${d}`,
        )
      }
    }
  })
})
