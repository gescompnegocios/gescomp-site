/** Testes da captura de UTMs, fbclid e referrer na primeira visita. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CHAVE_DA_ATRIBUICAO,
  atribuicaoGuardada,
  capturarPrimeiraVisita,
  lerAtribuicao,
  referrerExterno,
  removerFbclid,
} from './atribuicao.ts'

const APP = 'https://ensina.exemplo.com.br'

function falso() {
  const dados = new Map<string, string>()
  return {
    dados,
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, v),
  }
}

describe('lerAtribuicao', () => {
  it('lê os parâmetros de campanha e ignora o resto', () => {
    const a = lerAtribuicao(
      '?utm_source=instagram&utm_medium=cpc&utm_campaign=lancamento&utm_content=a1&utm_term=contabil&fbclid=AbC&token=segredo',
      '',
      APP,
      true,
    )
    assert.deepEqual(a, {
      utm_source: 'instagram',
      utm_medium: 'cpc',
      utm_campaign: 'lancamento',
      utm_content: 'a1',
      utm_term: 'contabil',
      fbclid: 'AbC',
    })
  })
  it('referrer externo entra sem consulta nem fragmento', () => {
    const a = lerAtribuicao('', 'https://l.instagram.com/post/1?u=https%3A%2F%2Fx&e=AT0#z', APP)
    assert.deepEqual(a, { referrer: 'https://l.instagram.com/post/1' })
  })
  it('referrer do próprio app, vazio ou inválido não entra', () => {
    assert.equal(referrerExterno(`${APP}/regras`, APP), undefined)
    assert.equal(referrerExterno('', APP), undefined)
    assert.equal(referrerExterno('isso não é url', APP), undefined)
    assert.equal(referrerExterno('javascript:alert(1)', APP), undefined)
  })
  it('valores longos demais são descartados', () => {
    assert.deepEqual(lerAtribuicao(`?utm_source=${'x'.repeat(201)}`, '', APP), {})
  })
})

describe('capturarPrimeiraVisita', () => {
  it('guarda na primeira visita e mantém nas seguintes', () => {
    const a = falso()
    capturarPrimeiraVisita(a, '?utm_source=instagram', 'https://l.instagram.com/', APP)
    capturarPrimeiraVisita(a, '?utm_source=outro', 'https://outro.com/', APP)
    assert.deepEqual(atribuicaoGuardada(a), {
      utm_source: 'instagram',
      referrer: 'https://l.instagram.com/',
    })
  })
  it('se a primeira visita não tinha campanha e a seguinte tem, a campanha passa a valer', () => {
    const a = falso()
    capturarPrimeiraVisita(a, '', 'https://google.com/', APP)
    capturarPrimeiraVisita(a, '?utm_source=meta&fbclid=AbC', '', APP, true)
    assert.deepEqual(atribuicaoGuardada(a), {
      utm_source: 'meta',
      fbclid: 'AbC',
      referrer: 'https://google.com/',
    })
  })
  it('visita sem nada guarda um objeto vazio', () => {
    const a = falso()
    capturarPrimeiraVisita(a, '', '', APP)
    assert.equal(a.dados.get(CHAVE_DA_ATRIBUICAO), '{}')
  })
  it('armazenamento bloqueado ou nulo não quebra', () => {
    const quebrado = {
      getItem() {
        throw new Error('bloqueado')
      },
      setItem() {
        throw new Error('bloqueado')
      },
    }
    assert.doesNotThrow(() => capturarPrimeiraVisita(quebrado, '?utm_source=a', '', APP))
    assert.doesNotThrow(() => capturarPrimeiraVisita(null, '?utm_source=a', '', APP))
    assert.deepEqual(atribuicaoGuardada(null), {})
  })
  it('conteúdo estranho guardado é ignorado', () => {
    const a = falso()
    a.dados.set(CHAVE_DA_ATRIBUICAO, '[1,2]')
    assert.deepEqual(atribuicaoGuardada(a), {})
    a.dados.set(CHAVE_DA_ATRIBUICAO, JSON.stringify({ utm_source: 5, hack: 'x', fbclid: 'ok' }))
    assert.deepEqual(atribuicaoGuardada(a), { fbclid: 'ok' })
  })
})

describe('fbclid só com consentimento de cookies (T-051)', () => {
  const consulta = '?utm_source=meta&fbclid=AbC'
  it('sem permissão, o fbclid não é lido nem guardado (UTMs seguem)', () => {
    assert.deepEqual(lerAtribuicao(consulta, '', APP), { utm_source: 'meta' })
    const a = falso()
    capturarPrimeiraVisita(a, consulta, '', APP)
    assert.deepEqual(atribuicaoGuardada(a), { utm_source: 'meta' })
    assert.ok(!(a.dados.get(CHAVE_DA_ATRIBUICAO) ?? '').includes('AbC'))
  })
  it('revogar apaga o fbclid já guardado e mantém o resto', () => {
    const a = falso()
    capturarPrimeiraVisita(a, consulta, '', APP, true)
    assert.deepEqual(atribuicaoGuardada(a), { utm_source: 'meta', fbclid: 'AbC' })
    removerFbclid(a)
    assert.deepEqual(atribuicaoGuardada(a), { utm_source: 'meta' })
    assert.doesNotThrow(() => removerFbclid(null))
  })
})
