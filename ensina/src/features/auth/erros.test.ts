/**
 * Testes da tradução de erros do Auth e das leituras do endereço do link de redefinição.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ErroApiAuth } from './api.ts'
import {
  MENSAGENS,
  erroDoLinkNaUrl,
  erroVisivelDaRecuperacao,
  traduzirErroDeAuth,
  veioDoLinkDeRecuperacao,
} from './erros.ts'

describe('traduzirErroDeAuth: login', () => {
  const credenciais = [
    { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' },
    { message: 'Invalid login credentials', status: 400 },
    { code: 'user_not_found', status: 400, message: 'User not found' },
    { code: 'email_not_confirmed', status: 400, message: 'Email not confirmed' },
  ]
  for (const e of credenciais) {
    it(`"${e.code ?? e.message}" vira a mesma mensagem genérica`, () => {
      const r = traduzirErroDeAuth(e, 'login')
      assert.equal(r.codigo, 'credenciais')
      assert.equal(r.message, 'E-mail ou senha incorretos. Confira os dados e tente de novo.')
    })
  }

  it('e-mail inexistente e senha errada são indistinguíveis', () => {
    const a = traduzirErroDeAuth({ code: 'user_not_found' }, 'login')
    const b = traduzirErroDeAuth({ code: 'invalid_credentials' }, 'login')
    assert.equal(a.message, b.message)
  })

  it('muitas tentativas (429 e códigos de limite)', () => {
    for (const e of [
      { code: 'over_request_rate_limit', status: 429 },
      { status: 429, message: 'Too many requests' },
      { code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' },
    ]) {
      const r = traduzirErroDeAuth(e, 'login')
      assert.equal(r.codigo, 'muitas_tentativas')
      assert.match(r.message, /Muitas tentativas/)
    }
  })

  it('sem rede', () => {
    assert.equal(
      traduzirErroDeAuth(
        { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 },
        'login',
      ).codigo,
      'sem_conexao',
    )
    assert.equal(
      traduzirErroDeAuth(new TypeError('Failed to fetch'), 'login').codigo,
      'sem_conexao',
    )
  })

  it('usuário suspenso', () => {
    assert.equal(traduzirErroDeAuth({ code: 'user_banned' }, 'login').codigo, 'acesso_suspenso')
  })

  it('erro desconhecido ou não-objeto vira mensagem neutra em português', () => {
    for (const e of [undefined, null, 'boom', 42, {}, new Error('algo interno em inglês')]) {
      const r = traduzirErroDeAuth(e, 'login')
      assert.equal(r.codigo, 'desconhecido')
      assert.equal(r.message, MENSAGENS.desconhecido)
      assert.doesNotMatch(r.message, /interno|boom/)
    }
  })

  it('nunca repassa o texto cru do servidor', () => {
    const r = traduzirErroDeAuth({ code: 'weird', message: 'SQLSTATE 42P01 relation x' }, 'login')
    assert.doesNotMatch(r.message, /SQLSTATE|relation/)
  })

  it('erro já traduzido passa intacto', () => {
    const original = new ErroApiAuth('perfil_indisponivel', 'x')
    assert.equal(traduzirErroDeAuth(original, 'login'), original)
  })
})

describe('traduzirErroDeAuth: link, senha e sessão', () => {
  it('link expirado ao redefinir', () => {
    for (const e of [
      { code: 'otp_expired', status: 403 },
      { code: 'flow_state_expired' },
      { code: 'flow_state_not_found' },
      { message: 'Email link is invalid or has expired' },
    ]) {
      const r = traduzirErroDeAuth(e, 'redefinir')
      assert.equal(r.codigo, 'link_expirado')
      assert.match(r.message, /expirou/)
    }
  })

  it('sessão vencida fora do link pede novo login', () => {
    assert.equal(
      traduzirErroDeAuth({ code: 'session_not_found' }, 'trocar-senha').codigo,
      'sem_sessao',
    )
    assert.equal(traduzirErroDeAuth({ code: 'bad_jwt' }, 'trocar-senha').codigo, 'sem_sessao')
  })

  it('senha igual à atual', () => {
    const r = traduzirErroDeAuth({ code: 'same_password', status: 422 }, 'redefinir')
    assert.equal(r.codigo, 'senha_igual')
    assert.equal(r.message, 'A nova senha precisa ser diferente da atual.')
  })

  it('senha fraca ou vazada', () => {
    assert.equal(traduzirErroDeAuth({ code: 'weak_password' }, 'redefinir').codigo, 'senha_fraca')
    assert.equal(
      traduzirErroDeAuth(
        { message: 'Password is known to be weak and easy to guess' },
        'trocar-senha',
      ).codigo,
      'senha_fraca',
    )
  })

  it('"credenciais" só existe no contexto de login', () => {
    assert.equal(
      traduzirErroDeAuth({ code: 'invalid_credentials', status: 400 }, 'trocar-senha').codigo,
      'desconhecido',
    )
  })

  it('todas as mensagens estão em português e terminam com ponto', () => {
    for (const [codigo, texto] of Object.entries(MENSAGENS)) {
      assert.ok(texto.length > 10, codigo)
      assert.match(texto, /[.!]$/, codigo)
      assert.doesNotMatch(texto, /invalid|error|failed|password|token|credentials/i, codigo)
    }
  })
})

describe('erroVisivelDaRecuperacao: resposta neutra do "esqueci a senha"', () => {
  it('erros que poderiam revelar o e-mail viram sucesso neutro (null)', () => {
    for (const e of [
      { code: 'user_not_found', status: 400 },
      { code: 'validation_failed', status: 422 },
      { code: 'email_address_invalid', status: 400 },
      { status: 500, message: 'unexpected failure' },
      new Error('qualquer coisa'),
    ]) {
      assert.equal(erroVisivelDaRecuperacao(e), null)
    }
  })

  it('só falha de conexão e excesso de pedidos aparecem', () => {
    assert.equal(
      erroVisivelDaRecuperacao({ code: 'over_email_send_rate_limit', status: 429 })?.codigo,
      'muitas_tentativas',
    )
    assert.equal(erroVisivelDaRecuperacao(new TypeError('Failed to fetch'))?.codigo, 'sem_conexao')
  })
})

describe('erroDoLinkNaUrl', () => {
  it('lê o erro no fragmento (#error=...&error_code=otp_expired)', () => {
    const r = erroDoLinkNaUrl(
      '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
      '',
    )
    assert.equal(r?.codigo, 'link_expirado')
  })
  it('lê o erro na busca (?error=...)', () => {
    assert.equal(
      erroDoLinkNaUrl('', '?error=access_denied&error_code=otp_expired')?.codigo,
      'link_expirado',
    )
  })
  it('endereço limpo ou com token válido: sem erro', () => {
    assert.equal(erroDoLinkNaUrl('', ''), null)
    assert.equal(erroDoLinkNaUrl('#access_token=abc&type=recovery', ''), null)
  })
})

describe('veioDoLinkDeRecuperacao', () => {
  it('reconhece os formatos do Supabase', () => {
    assert.equal(
      veioDoLinkDeRecuperacao('#access_token=abc.def&refresh_token=x&type=recovery', ''),
      true,
    )
    assert.equal(veioDoLinkDeRecuperacao('', '?code=1234567890abcdef'), true)
    assert.equal(veioDoLinkDeRecuperacao('', '?token_hash=abc123&type=recovery'), true)
  })
  it('acesso direto (sem link) não conta', () => {
    assert.equal(veioDoLinkDeRecuperacao('', ''), false)
    assert.equal(veioDoLinkDeRecuperacao('#', '?'), false)
    assert.equal(veioDoLinkDeRecuperacao('#type=recovery', ''), false)
    assert.equal(veioDoLinkDeRecuperacao('#access_token=abc&type=signup', ''), false)
    assert.equal(veioDoLinkDeRecuperacao('', '?code=1'), false)
  })
})
