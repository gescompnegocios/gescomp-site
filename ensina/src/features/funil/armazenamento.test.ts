/** Testes do que o funil guarda no sessionStorage (com um armazenamento falso). */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CHAVE_DO_RASCUNHO,
  CHAVE_DO_RESULTADO,
  lerRascunho,
  lerResultado,
  limparRascunho,
  salvarRascunho,
  salvarResultado,
  type ArmazenamentoLike,
} from './armazenamento.ts'
import { VALORES_INICIAIS } from './validacao.ts'

function falso(): ArmazenamentoLike & { dados: Map<string, string> } {
  const dados = new Map<string, string>()
  return {
    dados,
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => void dados.set(k, v),
    removeItem: (k) => void dados.delete(k),
  }
}

const quebrado: ArmazenamentoLike = {
  getItem() {
    throw new Error('bloqueado')
  },
  setItem() {
    throw new Error('cota cheia')
  },
  removeItem() {
    throw new Error('bloqueado')
  },
}

describe('rascunho', () => {
  it('guarda e recupera passo e respostas', () => {
    const a = falso()
    salvarRascunho(
      { passo: 3, valores: { ...VALORES_INICIAIS, perfil: 'estudante', nome: 'Ana' } },
      a,
    )
    const r = lerRascunho(a)
    assert.equal(r?.passo, 3)
    assert.equal(r?.valores.perfil, 'estudante')
    assert.equal(r?.valores.nome, 'Ana')
  })
  it('nunca guarda o campo isca', () => {
    const a = falso()
    salvarRascunho({ passo: 0, valores: { ...VALORES_INICIAIS, site_empresa: 'robô' } }, a)
    assert.ok(!(a.dados.get(CHAVE_DO_RASCUNHO) ?? '').includes('robô'))
    assert.equal(lerRascunho(a)?.valores.site_empresa, '')
  })
  it('ignora chaves desconhecidas, tipos errados e passo fora da faixa', () => {
    const a = falso()
    a.dados.set(
      CHAVE_DO_RASCUNHO,
      JSON.stringify({
        passo: 99,
        valores: { perfil: 7, nome: 'Ana', extra: '<x>', site_empresa: 'x' },
      }),
    )
    const r = lerRascunho(a)
    assert.equal(r?.passo, 0)
    assert.equal(r?.valores.perfil, '')
    assert.equal(r?.valores.nome, 'Ana')
    assert.equal('extra' in (r?.valores ?? {}), false)
    assert.equal(r?.valores.site_empresa, '')
  })
  it('JSON quebrado ou ausente: sem rascunho, sem erro', () => {
    const a = falso()
    assert.equal(lerRascunho(a), null)
    a.dados.set(CHAVE_DO_RASCUNHO, '{nao e json')
    assert.equal(lerRascunho(a), null)
  })
  it('armazenamento bloqueado ou inexistente não quebra nada', () => {
    assert.doesNotThrow(() => salvarRascunho({ passo: 1, valores: VALORES_INICIAIS }, quebrado))
    assert.equal(lerRascunho(quebrado), null)
    assert.doesNotThrow(() => limparRascunho(quebrado))
    assert.doesNotThrow(() => salvarRascunho({ passo: 1, valores: VALORES_INICIAIS }, null))
    assert.equal(lerRascunho(null), null)
  })
  it('limpar apaga', () => {
    const a = falso()
    salvarRascunho({ passo: 2, valores: VALORES_INICIAIS }, a)
    limparRascunho(a)
    assert.equal(lerRascunho(a), null)
  })
})

describe('resultado', () => {
  const ok = {
    qualificado: true,
    codigo: 'GE-4K7Q',
    whatsapp_url: 'https://wa.me/5500000000000?text=Ol%C3%A1',
    primeiro_nome: 'Maria',
  }
  it('guarda e recupera', () => {
    const a = falso()
    salvarResultado(ok, a)
    assert.deepEqual(lerResultado(a), ok)
  })
  it('só aceita link do WhatsApp (nada de javascript: ou outros sites)', () => {
    for (const url of ['javascript:alert(1)', 'https://exemplo.com/', 'http://wa.me/5500']) {
      const a = falso()
      a.dados.set(CHAVE_DO_RESULTADO, JSON.stringify({ ...ok, whatsapp_url: url }))
      assert.equal(lerResultado(a), null, url)
    }
  })
  it('não qualificado: link nulo é aceito', () => {
    const a = falso()
    salvarResultado({ ...ok, qualificado: false, whatsapp_url: null }, a)
    assert.equal(lerResultado(a)?.whatsapp_url, null)
  })
  it('código fora do formato é recusado', () => {
    const a = falso()
    a.dados.set(CHAVE_DO_RESULTADO, JSON.stringify({ ...ok, codigo: '<script>' }))
    assert.equal(lerResultado(a), null)
  })
})
