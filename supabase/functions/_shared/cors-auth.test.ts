/** Testes de CORS (só PUBLIC_SITE_URL) e da conferência de JWT e papel. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { autenticar, exigirAdmin, extrairToken } from './auth.ts'
import type { DependenciasAuth } from './auth.ts'
import { cabecalhosCors, origemDoSite, origemPermitida, responderOpcoes } from './cors.ts'

const SITE = 'https://ensina.gescompnegocios.com.br'

function requisicao(origem: string | null, metodo = 'POST'): Request {
  return new Request('https://projeto.supabase.co/functions/v1/notificar', {
    method: metodo,
    headers: origem ? { Origin: origem } : {},
  })
}

describe('CORS', () => {
  it('só a origem de PUBLIC_SITE_URL recebe Access-Control-Allow-Origin', () => {
    const ok = cabecalhosCors(requisicao(SITE), SITE)
    assert.equal(ok['Access-Control-Allow-Origin'], SITE)
    assert.match(ok['Access-Control-Allow-Headers']!, /authorization/)
    assert.equal(ok['Vary'], 'Origin')
    for (const intruso of [
      'https://evil.example.com',
      'http://ensina.gescompnegocios.com.br',
      'null',
      `${SITE}.evil.com`,
      'https://gescompnegocios.com.br',
    ]) {
      assert.ok(
        !('Access-Control-Allow-Origin' in cabecalhosCors(requisicao(intruso), SITE)),
        intruso,
      )
    }
  })

  it('nunca usa curinga e normaliza a barra final de PUBLIC_SITE_URL', () => {
    assert.equal(origemDoSite(`${SITE}/`), SITE)
    assert.equal(origemDoSite(`${SITE}/qualquer/caminho`), SITE)
    assert.equal(cabecalhosCors(requisicao(SITE), `${SITE}/`)['Access-Control-Allow-Origin'], SITE)
    assert.notEqual(
      cabecalhosCors(requisicao('https://evil.example.com'), SITE)['Access-Control-Allow-Origin'],
      '*',
    )
  })

  it('sem PUBLIC_SITE_URL válida, nenhuma origem é aceita', () => {
    for (const site of [undefined, '', 'isso não é url', 'javascript:alert(1)']) {
      assert.equal(origemPermitida(SITE, site), false)
      assert.ok(!('Access-Control-Allow-Origin' in cabecalhosCors(requisicao(SITE), site)))
    }
  })

  it('preflight: 204 para o site, 403 para os outros', () => {
    const ok = responderOpcoes(requisicao(SITE, 'OPTIONS'), SITE)
    assert.equal(ok.status, 204)
    assert.equal(ok.headers.get('Access-Control-Allow-Origin'), SITE)
    const nao = responderOpcoes(requisicao('https://evil.example.com', 'OPTIONS'), SITE)
    assert.equal(nao.status, 403)
    assert.equal(nao.headers.get('Access-Control-Allow-Origin'), null)
  })
})

function deps(opcoes: {
  usuario?: { id: string } | null
  papel?: 'admin' | 'aluno' | null
  lanca?: boolean
}): DependenciasAuth {
  return {
    obterUsuario: async () => {
      if (opcoes.lanca) throw new Error('auth fora do ar')
      return opcoes.usuario === undefined ? { id: 'u1', email: 'a@example.com' } : opcoes.usuario
    },
    obterPapel: async () => (opcoes.papel === undefined ? 'aluno' : opcoes.papel),
  }
}

function comToken(token: string | null): Request {
  return new Request('https://x.example.com/', {
    method: 'POST',
    headers: token === null ? {} : { Authorization: token },
  })
}

describe('autenticação', () => {
  it('extrai só "Bearer <token>"', () => {
    assert.equal(extrairToken(comToken('Bearer abc.def.ghi')), 'abc.def.ghi')
    assert.equal(extrairToken(comToken('bearer abc')), 'abc')
    assert.equal(extrairToken(comToken('Basic abc')), null)
    assert.equal(extrairToken(comToken('Bearer')), null)
    assert.equal(extrairToken(comToken(null)), null)
  })

  it('sem token: 401', async () => {
    const r = await autenticar(comToken(null), deps({}))
    assert.ok(!r.ok && r.status === 401)
  })

  it('token inválido ou expirado: 401', async () => {
    const r = await autenticar(comToken('Bearer ruim'), deps({ usuario: null }))
    assert.ok(!r.ok && r.status === 401)
  })

  it('usuário sem perfil: 403', async () => {
    const r = await autenticar(comToken('Bearer ok'), deps({ papel: null }))
    assert.ok(!r.ok && r.status === 403)
  })

  it('aluno e admin passam, com o papel certo', async () => {
    const aluno = await autenticar(comToken('Bearer ok'), deps({ papel: 'aluno' }))
    const admin = await autenticar(comToken('Bearer ok'), deps({ papel: 'admin' }))
    assert.ok(aluno.ok && aluno.usuario.papel === 'aluno' && aluno.usuario.id === 'u1')
    assert.ok(admin.ok && admin.usuario.papel === 'admin')
  })

  it('conta inativa: 403 (aluno desativado); conta ativa passa', async () => {
    const base = deps({ papel: 'aluno' })
    const inativa = await autenticar(comToken('Bearer ok'), { ...base, contaAtiva: async () => false })
    const ativa = await autenticar(comToken('Bearer ok'), { ...base, contaAtiva: async () => true })
    assert.ok(!inativa.ok && inativa.status === 403)
    assert.ok(ativa.ok)
    const confere: unknown[] = []
    await autenticar(comToken('Bearer ok'), {
      ...base,
      contaAtiva: async (id, papel) => (confere.push([id, papel]), true),
    })
    assert.deepEqual(confere, [['u1', 'aluno']])
  })

  it('erro na verificação: 500 e não lança', async () => {
    const r = await autenticar(comToken('Bearer ok'), deps({ lanca: true }))
    assert.ok(!r.ok && r.status === 500)
  })

  it('exigirAdmin recusa aluno (403) e aceita admin', async () => {
    const aluno = exigirAdmin(await autenticar(comToken('Bearer ok'), deps({ papel: 'aluno' })))
    const admin = exigirAdmin(await autenticar(comToken('Bearer ok'), deps({ papel: 'admin' })))
    assert.ok(!aluno.ok && aluno.status === 403)
    assert.ok(admin.ok)
  })
})
