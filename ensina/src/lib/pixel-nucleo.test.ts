/**
 * Testes do núcleo do Meta Pixel. Rodam no Node, sem navegador: `npm test`.
 * Conferem que (1) sem ID nada é carregado, (2) os eventos certos saem, e
 * (3) nenhum dado pessoal consegue ir nos parâmetros.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { criarPixel, type Fbq } from './pixel-nucleo.ts'

type Chamada = unknown[]

function montar(id: string | undefined, consentido = true) {
  const chamadas: Chamada[] = []
  let carregamentos = 0
  let limpezas = 0
  let aceito = consentido
  const fbq: Fbq = (...args) => {
    chamadas.push(args)
  }
  const pixel = criarPixel({
    id,
    carregar: () => {
      carregamentos += 1
      return fbq
    },
    consentido: () => aceito,
    limparRastros: () => {
      limpezas += 1
    },
  })
  return {
    pixel,
    chamadas,
    carregamentos: () => carregamentos,
    limpezas: () => limpezas,
    definirConsentimento: (v: boolean) => {
      aceito = v
    },
  }
}

const ID_FALSO = '000000000000000'

describe('Meta Pixel sem ID válido', () => {
  for (const id of [undefined, '', '   ', 'abc', '123', '12345678901234567890123']) {
    it(`não carrega nada com o ID ${JSON.stringify(id)}`, () => {
      const t = montar(id)
      assert.equal(t.pixel.ativo, false)
      assert.equal(t.pixel.pageView('/'), false)
      t.pixel.viewContent('pagina-da-mentoria')
      t.pixel.lead()
      t.pixel.contato()
      assert.equal(t.carregamentos(), 0)
      assert.deepEqual(t.chamadas, [])
    })
  }
})

describe('Meta Pixel com ID', () => {
  it('carrega uma vez, desliga a configuração automática e só depois inicia', () => {
    const t = montar(ID_FALSO)
    t.pixel.pageView('/')
    t.pixel.lead()
    assert.equal(t.carregamentos(), 1)
    assert.deepEqual(t.chamadas.slice(0, 2), [
      ['set', 'autoConfig', false, ID_FALSO],
      ['init', ID_FALSO],
    ])
  })

  it('envia os quatro eventos esperados', () => {
    const t = montar(ID_FALSO)
    t.pixel.pageView('/')
    t.pixel.viewContent('pagina-da-mentoria')
    t.pixel.lead()
    t.pixel.contato()
    const eventos = t.chamadas.filter((c) => c[0] === 'track')
    assert.deepEqual(eventos, [
      ['track', 'PageView'],
      ['track', 'ViewContent', { content_name: 'pagina-da-mentoria' }],
      ['track', 'Lead'],
      ['track', 'Contact'],
    ])
  })

  it('não repete o PageView da mesma página em sequência', () => {
    const t = montar(ID_FALSO)
    assert.equal(t.pixel.pageView('/regras'), true)
    assert.equal(t.pixel.pageView('/regras'), false)
    assert.equal(t.pixel.pageView('/privacidade'), true)
    assert.equal(t.pixel.pageView('/regras'), true)
  })

  it('nunca manda parâmetros além do content_name fixo', () => {
    const t = montar(ID_FALSO)
    t.pixel.pageView('/')
    t.pixel.viewContent('funil')
    t.pixel.lead()
    t.pixel.contato()
    const permitidos = new Set(['pagina-da-mentoria', 'funil'])
    for (const [metodo, , parametros] of t.chamadas) {
      if (metodo !== 'track' || parametros === undefined) continue
      assert.deepEqual(Object.keys(parametros as object), ['content_name'])
      assert.ok(permitidos.has((parametros as { content_name: string }).content_name))
    }
  })
})

function dispararTudo(p: ReturnType<typeof montar>['pixel']) {
  p.pageView('/')
  p.viewContent('pagina-da-mentoria')
  p.lead()
  p.contato()
}

describe('Meta Pixel e consentimento de cookies (T-051)', () => {
  it('sem aceite (recusado ou sem escolha) não carrega o script nem envia evento', () => {
    const t = montar(ID_FALSO, false)
    assert.equal(t.pixel.pageView('/'), false)
    dispararTudo(t.pixel)
    assert.equal(t.carregamentos(), 0)
    assert.deepEqual(t.chamadas, [])
  })

  it('após o aceite, a página que já estava aberta ainda conta', () => {
    const t = montar(ID_FALSO, false)
    t.pixel.pageView('/')
    t.definirConsentimento(true)
    assert.equal(t.pixel.pageView('/'), true)
    assert.equal(t.carregamentos(), 1)
  })

  it('revogar para os eventos, avisa a Meta e limpa os cookies; aceitar de novo reativa sem recarregar o script', () => {
    const t = montar(ID_FALSO)
    t.pixel.pageView('/')
    t.definirConsentimento(false)
    t.pixel.revogar()
    assert.equal(t.limpezas(), 1)
    const antes = t.chamadas.length
    assert.deepEqual(t.chamadas[antes - 1], ['consent', 'revoke'])
    dispararTudo(t.pixel)
    assert.equal(t.chamadas.length, antes)
    t.definirConsentimento(true)
    t.pixel.lead()
    assert.deepEqual(t.chamadas.slice(antes), [
      ['consent', 'grant'],
      ['track', 'Lead'],
    ])
    assert.equal(t.carregamentos(), 1)
  })

  it('revogar sem nunca ter carregado só limpa os cookies; sem ID não faz nada', () => {
    const t = montar(ID_FALSO, false)
    t.pixel.revogar()
    assert.equal(t.limpezas(), 1)
    assert.deepEqual(t.chamadas, [])
    const semId = montar(undefined, false)
    semId.pixel.revogar()
    assert.equal(semId.limpezas(), 0)
  })
})

describe('Meta Pixel em rota privada (T-066)', () => {
  it('não carrega nem envia nada quando a rota atual não é rastreada, e volta ao entrar numa pública', () => {
    const chamadas: Chamada[] = []
    let publica = false
    const pixel = criarPixel({
      id: ID_FALSO,
      carregar: () => (...args) => void chamadas.push(args),
      consentido: () => true,
      limparRastros: () => {},
      rotaRastreada: () => publica,
    })
    assert.equal(pixel.pageView('/aluno'), false)
    pixel.lead()
    pixel.contato()
    assert.deepEqual(chamadas, [])
    publica = true
    assert.equal(pixel.pageView('/'), true)
    assert.deepEqual(chamadas.at(-1), ['track', 'PageView'])
  })
})

describe('Tipos (verificados pelo compilador em tsc -b)', () => {
  it('barram dados pessoais nos parâmetros', () => {
    const t = montar(ID_FALSO)
    // @ts-expect-error e-mail não é um conteúdo permitido
    t.pixel.viewContent('maria@exemplo.com')
    // @ts-expect-error as funções de evento não aceitam argumentos
    t.pixel.lead({ email: 'maria@exemplo.com' })
    // @ts-expect-error nem o contato
    t.pixel.contato('(79) 90000-0000')
    assert.ok(true)
  })
})
