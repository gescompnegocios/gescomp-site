/**
 * Testes da `ApiAuth` real com um cliente do Supabase FALSO (mesmo formato, sem rede e sem projeto).
 * Conferem o que é chamado (redirectTo, colunas lidas), a tradução dos erros e o mapeamento dos eventos.
 * Isto NÃO prova que o Supabase real responde assim: o teste de ponta a ponta fica para a T-034.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ErroApiAuth } from './api.ts'
import { criarApiReal, type ClienteAuthMinimo } from './api-real.ts'

type Linha = Record<string, unknown> | null
type Chamada = [string, ...unknown[]]

function montarFalso(
  opcoes: {
    sessaoEmail?: string | null
    erroLogin?: { code?: string; status?: number; message: string; name?: string } | null
    erroReset?: { code?: string; status?: number; message: string } | null
    erroUpdate?: { code?: string; status?: number; message: string } | null
    perfis?: Linha
    alunos?: Linha
    erroTabela?: boolean
  } = {},
) {
  const chamadas: Chamada[] = []
  let ouvinte:
    ((evento: string, sessao: { user: { id: string; email: string } } | null) => void) | null = null
  let cancelado = false
  const sessaoEmail = opcoes.sessaoEmail === undefined ? 'a@ensina.test' : opcoes.sessaoEmail
  const cliente: ClienteAuthMinimo = {
    auth: {
      async signInWithPassword(c) {
        chamadas.push(['signInWithPassword', c])
        return opcoes.erroLogin
          ? { data: { user: null }, error: opcoes.erroLogin }
          : { data: { user: { id: 'u-1', email: c.email } }, error: null }
      },
      async signOut() {
        chamadas.push(['signOut'])
        return { error: null }
      },
      async resetPasswordForEmail(email, o) {
        chamadas.push(['resetPasswordForEmail', email, o])
        return { error: opcoes.erroReset ?? null }
      },
      async updateUser(a) {
        chamadas.push(['updateUser', a])
        return { error: opcoes.erroUpdate ?? null }
      },
      async getSession() {
        return {
          data: { session: sessaoEmail ? { user: { id: 'u-1', email: sessaoEmail } } : null },
          error: null,
        }
      },
      onAuthStateChange(o) {
        ouvinte = o
        return { data: { subscription: { unsubscribe: () => (cancelado = true) } } }
      },
    },
    from(tabela) {
      chamadas.push(['from', tabela])
      return {
        select(colunas) {
          chamadas.push(['select', colunas])
          return {
            eq(coluna, valor) {
              chamadas.push(['eq', coluna, valor])
              return {
                maybeSingle: async () => ({
                  data: opcoes.erroTabela
                    ? null
                    : tabela === 'perfis'
                      ? (opcoes.perfis ?? null)
                      : (opcoes.alunos ?? null),
                  error: opcoes.erroTabela ? { message: 'permission denied for table x' } : null,
                }),
              }
            },
          }
        },
      }
    },
  }
  return {
    cliente,
    chamadas,
    emitir: (evento: string, email: string | null) =>
      ouvinte?.(evento, email ? { user: { id: 'u-1', email } } : null),
    foiCancelado: () => cancelado,
  }
}

const SITE = 'https://app.exemplo.test'

describe('ApiAuth real: login', () => {
  it('chama signInWithPassword com e-mail e senha e devolve o usuário', async () => {
    const f = montarFalso()
    const api = criarApiReal(f.cliente, { urlDoSite: SITE })
    const u = await api.entrar('a@ensina.test', 'segredo-123')
    assert.deepEqual(u, { id: 'u-1', email: 'a@ensina.test' })
    assert.deepEqual(f.chamadas[0], [
      'signInWithPassword',
      { email: 'a@ensina.test', password: 'segredo-123' },
    ])
  })

  it('credenciais erradas viram a mensagem genérica em português', async () => {
    const f = montarFalso({
      erroLogin: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' },
    })
    const api = criarApiReal(f.cliente, { urlDoSite: SITE })
    await assert.rejects(api.entrar('a@ensina.test', 'x'), (e) => {
      assert.ok(e instanceof ErroApiAuth)
      assert.equal(e.codigo, 'credenciais')
      assert.match(e.message, /E-mail ou senha incorretos/)
      return true
    })
  })

  it('429 vira "muitas tentativas"', async () => {
    const f = montarFalso({
      erroLogin: { code: 'over_request_rate_limit', status: 429, message: 'rate' },
    })
    await assert.rejects(
      criarApiReal(f.cliente, { urlDoSite: SITE }).entrar('a@ensina.test', 'x'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'muitas_tentativas',
    )
  })

  it('exceção de rede vira "sem conexão"', async () => {
    const f = montarFalso()
    f.cliente.auth.signInWithPassword = () => Promise.reject(new TypeError('Failed to fetch'))
    await assert.rejects(
      criarApiReal(f.cliente, { urlDoSite: SITE }).entrar('a@ensina.test', 'x'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'sem_conexao',
    )
  })
})

describe('ApiAuth real: esqueci a senha', () => {
  it('redirectTo = site + /redefinir-senha (sem barras duplas)', async () => {
    for (const site of [SITE, `${SITE}/`, `${SITE}//`]) {
      const f = montarFalso()
      await criarApiReal(f.cliente, { urlDoSite: site }).recuperarSenha('a@ensina.test')
      assert.deepEqual(f.chamadas[0], [
        'resetPasswordForEmail',
        'a@ensina.test',
        { redirectTo: 'https://app.exemplo.test/redefinir-senha' },
      ])
    }
  })

  it('erro do servidor é lançado já traduzido (a tela decide o que mostrar)', async () => {
    const f = montarFalso({
      erroReset: { code: 'over_email_send_rate_limit', status: 429, message: 'x' },
    })
    await assert.rejects(
      criarApiReal(f.cliente, { urlDoSite: SITE }).recuperarSenha('a@ensina.test'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'muitas_tentativas',
    )
  })
})

describe('ApiAuth real: nova senha e troca de senha', () => {
  it('definirNovaSenha chama updateUser({ password })', async () => {
    const f = montarFalso()
    await criarApiReal(f.cliente, { urlDoSite: SITE }).definirNovaSenha('NovaSenha-2026')
    assert.deepEqual(f.chamadas[0], ['updateUser', { password: 'NovaSenha-2026' }])
  })

  it('link vencido ao definir a senha', async () => {
    const f = montarFalso({ erroUpdate: { code: 'otp_expired', status: 403, message: 'x' } })
    await assert.rejects(
      criarApiReal(f.cliente, { urlDoSite: SITE }).definirNovaSenha('NovaSenha-2026'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'link_expirado',
    )
  })

  it('trocarSenha confere a senha atual (novo login do mesmo e-mail) e só então troca', async () => {
    const f = montarFalso()
    await criarApiReal(f.cliente, { urlDoSite: SITE }).trocarSenha('Atual-1234', 'NovaSenha-2026')
    assert.deepEqual(f.chamadas, [
      ['signInWithPassword', { email: 'a@ensina.test', password: 'Atual-1234' }],
      ['updateUser', { password: 'NovaSenha-2026' }],
    ])
  })

  it('senha atual errada: não chama updateUser', async () => {
    const f = montarFalso({
      erroLogin: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' },
    })
    await assert.rejects(
      criarApiReal(f.cliente, { urlDoSite: SITE }).trocarSenha('errada', 'NovaSenha-2026'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'senha_atual_incorreta',
    )
    assert.ok(!f.chamadas.some((c) => c[0] === 'updateUser'))
  })

  it('sem sessão: não troca', async () => {
    const f = montarFalso({ sessaoEmail: null })
    await assert.rejects(
      criarApiReal(f.cliente, { urlDoSite: SITE }).trocarSenha('a', 'NovaSenha-2026'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'sem_sessao',
    )
    assert.equal(f.chamadas.length, 0)
  })

  it('nova senha igual à atual (same_password) é traduzida', async () => {
    const f = montarFalso({ erroUpdate: { code: 'same_password', status: 422, message: 'x' } })
    await assert.rejects(
      criarApiReal(f.cliente, { urlDoSite: SITE }).trocarSenha('Atual-1234', 'Atual-1234'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'senha_igual',
    )
  })
})

describe('ApiAuth real: sessão e perfil', () => {
  it('obterUsuario lê a sessão restaurada', async () => {
    assert.deepEqual(
      await criarApiReal(montarFalso().cliente, { urlDoSite: SITE }).obterUsuario(),
      {
        id: 'u-1',
        email: 'a@ensina.test',
      },
    )
    assert.equal(
      await criarApiReal(montarFalso({ sessaoEmail: null }).cliente, {
        urlDoSite: SITE,
      }).obterUsuario(),
      null,
    )
  })

  it('sair chama signOut', async () => {
    const f = montarFalso()
    await criarApiReal(f.cliente, { urlDoSite: SITE }).sair()
    assert.deepEqual(f.chamadas[0], ['signOut'])
  })

  it('admin: lê só perfis (sem consultar alunos)', async () => {
    const f = montarFalso({
      perfis: { id: 'u-1', papel: 'admin', nome: 'Gabriela', email: 'g@ensina.test' },
    })
    const p = await criarApiReal(f.cliente, { urlDoSite: SITE }).carregarPerfil({
      id: 'u-1',
      email: 'g@ensina.test',
    })
    assert.deepEqual(p, {
      id: 'u-1',
      papel: 'admin',
      nome: 'Gabriela',
      email: 'g@ensina.test',
      ativo: true,
    })
    assert.ok(!f.chamadas.some((c) => c[0] === 'from' && c[1] === 'alunos'))
    assert.deepEqual(f.chamadas.slice(0, 3), [
      ['from', 'perfis'],
      ['select', 'id, papel, nome, email'],
      ['eq', 'id', 'u-1'],
    ])
  })

  it('aluno: `ativo` vem de alunos', async () => {
    const f = montarFalso({
      perfis: { papel: 'aluno', nome: 'A', email: 'a@ensina.test' },
      alunos: { ativo: false },
    })
    const p = await criarApiReal(f.cliente, { urlDoSite: SITE }).carregarPerfil({
      id: 'u-1',
      email: 'a@ensina.test',
    })
    assert.equal(p.papel, 'aluno')
    assert.equal(p.ativo, false)
  })

  it('perfil ausente, papel desconhecido ou erro de RLS: perfil indisponível', async () => {
    const casos = [
      montarFalso({ perfis: null }),
      montarFalso({ perfis: { papel: 'superusuario', nome: 'x', email: 'x' } }),
      montarFalso({ erroTabela: true }),
      montarFalso({ perfis: { papel: 'aluno', nome: 'A', email: 'a' }, alunos: null }),
      montarFalso({ perfis: { papel: 'aluno', nome: 'A', email: 'a' }, alunos: { ativo: 'sim' } }),
    ]
    for (const f of casos) {
      await assert.rejects(
        criarApiReal(f.cliente, { urlDoSite: SITE }).carregarPerfil({
          id: 'u-1',
          email: 'a@ensina.test',
        }),
        (e) => e instanceof ErroApiAuth && e.codigo === 'perfil_indisponivel',
      )
    }
  })

  it('eventos do supabase-js viram eventos nossos e INITIAL_SESSION é ignorado', () => {
    const f = montarFalso()
    const vistos: string[] = []
    const cancelar = criarApiReal(f.cliente, { urlDoSite: SITE }).aoMudar((e, u) =>
      vistos.push(`${e}:${u?.email ?? '-'}`),
    )
    f.emitir('INITIAL_SESSION', 'a@ensina.test')
    f.emitir('SIGNED_IN', 'a@ensina.test')
    f.emitir('TOKEN_REFRESHED', 'a@ensina.test')
    f.emitir('PASSWORD_RECOVERY', 'a@ensina.test')
    f.emitir('USER_UPDATED', 'a@ensina.test')
    f.emitir('SIGNED_OUT', null)
    f.emitir('MFA_CHALLENGE_VERIFIED', 'a@ensina.test')
    assert.deepEqual(vistos, [
      'entrou:a@ensina.test',
      'renovou:a@ensina.test',
      'recuperacao:a@ensina.test',
      'atualizou:a@ensina.test',
      'saiu:-',
    ])
    cancelar()
    assert.equal(f.foiCancelado(), true)
  })
})
