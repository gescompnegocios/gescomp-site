/**
 * Testes das regras de senha e dos formulários de acesso.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  esquemaDeLogin,
  esquemaEsqueciSenha,
  esquemaRedefinirSenha,
  esquemaTrocarSenha,
  errosDe,
  normalizarEmail,
} from './validacao.ts'

describe('login', () => {
  it('aceita e-mail e senha preenchidos (qualquer tamanho de senha)', () => {
    assert.deepEqual(errosDe(esquemaDeLogin, { email: 'a@ensina.test', senha: 'x' }), {})
  })
  it('exige e-mail válido e senha', () => {
    assert.equal(errosDe(esquemaDeLogin, { email: '', senha: '' }).email, 'Informe seu e-mail.')
    assert.equal(errosDe(esquemaDeLogin, { email: '', senha: '' }).senha, 'Informe sua senha.')
    for (const ruim of ['semarroba', 'a@b', 'a b@c.com', '<x>@a.com', 'a@b.c,d', 'a@@b.com']) {
      assert.match(
        errosDe(esquemaDeLogin, { email: ruim, senha: 'x' }).email ?? '',
        /e-mail válido/,
        ruim,
      )
    }
  })
  it('e-mail com espaços nas pontas é aceito (a tela normaliza)', () => {
    assert.deepEqual(errosDe(esquemaDeLogin, { email: '  A@Ensina.Test ', senha: 'x' }), {})
    assert.equal(normalizarEmail('  A@Ensina.Test '), 'a@ensina.test')
  })
})

describe('esqueci a senha', () => {
  it('só pede o e-mail', () => {
    assert.deepEqual(errosDe(esquemaEsqueciSenha, { email: 'a@ensina.test' }), {})
    assert.ok(errosDe(esquemaEsqueciSenha, { email: 'x' }).email)
  })
})

describe('regras da senha nova: mínimo de 8 caracteres', () => {
  const ok = (senha: string) =>
    errosDe(esquemaRedefinirSenha, { senha, confirmacao: senha }).senha === undefined

  it('7 caracteres: recusa; 8: aceita', () => {
    assert.equal(ok('1234567'), false)
    assert.equal(ok('12345678'), true)
    assert.equal(
      errosDe(esquemaRedefinirSenha, { senha: '1234567', confirmacao: '1234567' }).senha,
      'A senha deve ter pelo menos 8 caracteres.',
    )
  })
  it('vazia: pede para criar', () => {
    assert.equal(
      errosDe(esquemaRedefinirSenha, { senha: '', confirmacao: '' }).senha,
      'Crie uma senha.',
    )
  })
  it('conta caracteres, não bytes: 8 letras acentuadas valem', () => {
    assert.equal(ok('çãõéíóúâ'), true)
  })
  it('espaços contam e não são removidos', () => {
    assert.equal(ok('        '), true)
  })
  it('limite de 72 bytes (bcrypt)', () => {
    assert.equal(ok('a'.repeat(72)), true)
    assert.equal(ok('a'.repeat(73)), false)
    assert.equal(ok('ç'.repeat(37)), false) // 74 bytes
    assert.equal(ok('ç'.repeat(36)), true) // 72 bytes
  })
  it('confirmação precisa ser igual', () => {
    const e = errosDe(esquemaRedefinirSenha, { senha: '12345678', confirmacao: '12345679' })
    assert.equal(e.confirmacao, 'As senhas não são iguais.')
    assert.equal(
      errosDe(esquemaRedefinirSenha, { senha: '12345678', confirmacao: '' }).confirmacao,
      'Repita a nova senha.',
    )
  })
})

describe('trocar senha (Meus dados)', () => {
  const base = { senhaAtual: 'SenhaAtual1', senha: 'NovaSenha22', confirmacao: 'NovaSenha22' }
  it('caso válido', () => {
    assert.deepEqual(errosDe(esquemaTrocarSenha, base), {})
  })
  it('exige a senha atual', () => {
    assert.equal(
      errosDe(esquemaTrocarSenha, { ...base, senhaAtual: '' }).senhaAtual,
      'Informe a senha atual.',
    )
  })
  it('nova senha igual à atual é recusada', () => {
    const e = errosDe(esquemaTrocarSenha, {
      senhaAtual: 'MesmaSenha1',
      senha: 'MesmaSenha1',
      confirmacao: 'MesmaSenha1',
    })
    assert.equal(e.senha, 'A nova senha precisa ser diferente da atual.')
  })
  it('nova senha curta e confirmação diferente', () => {
    const e = errosDe(esquemaTrocarSenha, { ...base, senha: 'curta', confirmacao: 'outra' })
    assert.match(e.senha ?? '', /pelo menos 8/)
  })
})
