/**
 * Testes dos guardas: todas as combinações de estado da sessão x papel x área. Rodam no Node: `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { PerfilDoUsuario, UsuarioAuth } from './api.ts'
import type { EstadoDaSessao } from './estado.ts'
import { decidirAcesso, decidirTelaDeLogin, type AreaProtegida } from './guardas.ts'

const usuario: UsuarioAuth = { id: 'u-1', email: 'x@ensina.test' }
const perfil = (papel: 'admin' | 'aluno', ativo = true): PerfilDoUsuario => ({
  id: 'u-1',
  papel,
  nome: 'Teste',
  email: 'x@ensina.test',
  ativo,
})
const logado = (papel: 'admin' | 'aluno', ativo = true): EstadoDaSessao => ({
  tipo: 'autenticado',
  usuario,
  perfil: perfil(papel, ativo),
})

describe('decidirAcesso: carregando nunca mostra nada protegido', () => {
  for (const area of ['aluno', 'painel'] as AreaProtegida[]) {
    it(`/${area}: esqueleto`, () => {
      assert.deepEqual(decidirAcesso({ tipo: 'carregando' }, area, `/${area}`), {
        tipo: 'carregando',
      })
    })
  }
})

describe('decidirAcesso: sem sessão vai para /entrar?voltar=<rota>', () => {
  it('visita comum, /painel/agenda', () => {
    assert.deepEqual(
      decidirAcesso({ tipo: 'sem-sessao', motivo: 'inicial' }, 'painel', '/painel/agenda'),
      { tipo: 'redirecionar', para: '/entrar?voltar=%2Fpainel%2Fagenda' },
    )
  })
  it('visita comum, /aluno com parâmetros', () => {
    assert.deepEqual(
      decidirAcesso({ tipo: 'sem-sessao', motivo: 'inicial' }, 'aluno', '/aluno/materiais?x=1'),
      { tipo: 'redirecionar', para: '/entrar?voltar=%2Faluno%2Fmateriais%3Fx%3D1' },
    )
  })
  it('sessão que expirou também guarda a rota', () => {
    assert.deepEqual(decidirAcesso({ tipo: 'sem-sessao', motivo: 'expirou' }, 'aluno', '/aluno'), {
      tipo: 'redirecionar',
      para: '/entrar?voltar=%2Faluno',
    })
  })
  it('quem acabou de sair vai a /entrar puro (sem voltar)', () => {
    for (const area of ['aluno', 'painel'] as AreaProtegida[]) {
      assert.deepEqual(decidirAcesso({ tipo: 'sem-sessao', motivo: 'saiu' }, area, `/${area}`), {
        tipo: 'redirecionar',
        para: '/entrar',
      })
    }
  })
  it('rota perigosa não vira voltar', () => {
    assert.deepEqual(
      decidirAcesso({ tipo: 'sem-sessao', motivo: 'inicial' }, 'aluno', '//evil.com'),
      { tipo: 'redirecionar', para: '/entrar' },
    )
  })
})

describe('decidirAcesso: papel x área', () => {
  it('aluno ativo em /aluno: permite', () => {
    assert.deepEqual(decidirAcesso(logado('aluno'), 'aluno', '/aluno'), { tipo: 'permitir' })
  })
  it('aluno ativo em /painel: redireciona a /aluno, sem permitir', () => {
    assert.deepEqual(decidirAcesso(logado('aluno'), 'painel', '/painel'), {
      tipo: 'redirecionar',
      para: '/aluno',
    })
  })
  it('admin em /painel: permite', () => {
    assert.deepEqual(decidirAcesso(logado('admin'), 'painel', '/painel'), { tipo: 'permitir' })
  })
  it('admin em /aluno: redireciona a /painel, sem permitir', () => {
    assert.deepEqual(decidirAcesso(logado('admin'), 'aluno', '/aluno/perfil'), {
      tipo: 'redirecionar',
      para: '/painel',
    })
  })
  it('aluno desativado em /aluno: aviso (nada de dados)', () => {
    assert.deepEqual(decidirAcesso(logado('aluno', false), 'aluno', '/aluno'), {
      tipo: 'desativado',
    })
  })
  it('aluno desativado em /painel: redireciona a /aluno (onde vê o aviso)', () => {
    assert.deepEqual(decidirAcesso(logado('aluno', false), 'painel', '/painel'), {
      tipo: 'redirecionar',
      para: '/aluno',
    })
  })
  it('o campo "ativo" não afeta o admin', () => {
    assert.deepEqual(decidirAcesso(logado('admin', false), 'painel', '/painel'), {
      tipo: 'permitir',
    })
  })
})

describe('decidirAcesso: perfil indisponível', () => {
  for (const area of ['aluno', 'painel'] as AreaProtegida[]) {
    it(`/${area}: erro, sem permitir`, () => {
      assert.deepEqual(decidirAcesso({ tipo: 'perfil-indisponivel', usuario }, area, `/${area}`), {
        tipo: 'erro-de-perfil',
      })
    })
  }
})

describe('decidirAcesso: tabela completa (estado x área) só permite o par certo', () => {
  const estados: [string, EstadoDaSessao][] = [
    ['carregando', { tipo: 'carregando' }],
    ['sem sessão', { tipo: 'sem-sessao', motivo: 'inicial' }],
    ['saiu', { tipo: 'sem-sessao', motivo: 'saiu' }],
    ['perfil indisponível', { tipo: 'perfil-indisponivel', usuario }],
    ['admin', logado('admin')],
    ['aluno', logado('aluno')],
    ['aluno desativado', logado('aluno', false)],
  ]
  const permitidos = new Set(['admin/painel', 'aluno/aluno'])
  for (const [nome, estado] of estados) {
    for (const area of ['aluno', 'painel'] as AreaProtegida[]) {
      it(`${nome} em /${area}`, () => {
        const d = decidirAcesso(estado, area, `/${area}`)
        assert.equal(d.tipo === 'permitir', permitidos.has(`${nome}/${area}`))
      })
    }
  }
})

describe('decidirTelaDeLogin', () => {
  const destino = (p: 'admin' | 'aluno') => (p === 'admin' ? '/painel' : '/aluno')
  it('carregando: esqueleto', () => {
    assert.deepEqual(decidirTelaDeLogin({ tipo: 'carregando' }, destino), { tipo: 'carregando' })
  })
  it('sem sessão ou perfil indisponível: mostra o formulário', () => {
    assert.deepEqual(decidirTelaDeLogin({ tipo: 'sem-sessao', motivo: 'inicial' }, destino), {
      tipo: 'mostrar',
    })
    assert.deepEqual(decidirTelaDeLogin({ tipo: 'perfil-indisponivel', usuario }, destino), {
      tipo: 'mostrar',
    })
  })
  it('já logado: vai para a área do papel', () => {
    assert.deepEqual(decidirTelaDeLogin(logado('admin'), destino), {
      tipo: 'redirecionar',
      para: '/painel',
    })
    assert.deepEqual(decidirTelaDeLogin(logado('aluno'), destino), {
      tipo: 'redirecionar',
      para: '/aluno',
    })
  })
})
