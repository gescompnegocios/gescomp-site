/**
 * Fluxo de login com a API SIMULADA e o controlador da sessão (o mesmo que o app usa):
 * entra, persiste ao "recarregar", sai, redefine a senha, bloqueia por tentativas.
 * Sem rede e sem React.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ErroApiAuth } from './api.ts'
import {
  CONTAS_SIMULADAS,
  SENHA_DE_TESTE,
  criarApiSimulada,
  type ArmazenamentoSimulado,
} from './api-simulada.ts'
import { ControladorDeSessao } from './controlador.ts'
import { decidirAcesso } from './guardas.ts'

function armazenamentoEmMemoria(): ArmazenamentoSimulado & { dados: Map<string, string> } {
  const dados = new Map<string, string>()
  return {
    dados,
    getItem: (c) => dados.get(c) ?? null,
    setItem: (c, v) => void dados.set(c, v),
    removeItem: (c) => void dados.delete(c),
  }
}

function montar(armazenamento = armazenamentoEmMemoria()) {
  let encerramentos = 0
  const api = criarApiSimulada({ atrasoMs: 0, armazenamento })
  const controlador = new ControladorDeSessao(api, { aoEncerrar: () => encerramentos++ })
  return { api, controlador, armazenamento, encerramentos: () => encerramentos }
}

const esperar = (ms = 5) => new Promise((ok) => setTimeout(ok, ms))

describe('contas simuladas', () => {
  it('só existem contas fictícias do domínio .test', () => {
    for (const c of CONTAS_SIMULADAS) assert.match(c.email, /@ensina\.test$/)
  })
})

describe('fluxo: entrar, persistir, sair', () => {
  it('estado inicial é "carregando" e vira "sem sessão" sem login anterior', async () => {
    const { controlador } = montar()
    assert.equal(controlador.obterEstado().tipo, 'carregando')
    await controlador.iniciar()
    assert.deepEqual(controlador.obterEstado(), { tipo: 'sem-sessao', motivo: 'inicial' })
  })

  it('a Gabriela (admin) entra e o papel é admin', async () => {
    const { controlador } = montar()
    await controlador.iniciar()
    const r = await controlador.entrar('admin@ensina.test', SENHA_DE_TESTE)
    assert.ok(r.ok)
    assert.equal(r.perfil.papel, 'admin')
    const estado = controlador.obterEstado()
    assert.equal(estado.tipo, 'autenticado')
    assert.deepEqual(decidirAcesso(estado, 'painel', '/painel'), { tipo: 'permitir' })
  })

  it('o aluno de teste entra; /painel o redireciona e /aluno é permitido', async () => {
    const { controlador } = montar()
    await controlador.iniciar()
    const r = await controlador.entrar('  ALUNA@ensina.test ', SENHA_DE_TESTE)
    assert.ok(r.ok)
    assert.equal(r.perfil.papel, 'aluno')
    const estado = controlador.obterEstado()
    assert.deepEqual(decidirAcesso(estado, 'painel', '/painel'), {
      tipo: 'redirecionar',
      para: '/aluno',
    })
    assert.deepEqual(decidirAcesso(estado, 'aluno', '/aluno'), { tipo: 'permitir' })
  })

  it('senha errada e e-mail inexistente dão a mesma mensagem e não abrem sessão', async () => {
    const { controlador } = montar()
    await controlador.iniciar()
    const a = await controlador.entrar('aluna@ensina.test', 'errada-errada')
    const b = await controlador.entrar('ninguem@ensina.test', 'errada-errada')
    assert.ok(!a.ok && !b.ok)
    assert.equal(a.erro.codigo, 'credenciais')
    assert.equal(a.erro.message, b.erro.message)
    assert.equal(controlador.obterEstado().tipo, 'sem-sessao')
  })

  it('a sessão persiste ao recarregar (novo controlador, mesmo armazenamento)', async () => {
    const armazenamento = armazenamentoEmMemoria()
    const primeira = montar(armazenamento)
    await primeira.controlador.iniciar()
    await primeira.controlador.entrar('aluna@ensina.test', SENHA_DE_TESTE)
    primeira.controlador.encerrar()

    const recarregada = montar(armazenamento)
    assert.equal(recarregada.controlador.obterEstado().tipo, 'carregando')
    await recarregada.controlador.iniciar()
    const estado = recarregada.controlador.obterEstado()
    assert.equal(estado.tipo, 'autenticado')
    assert.equal(estado.tipo === 'autenticado' && estado.perfil.papel, 'aluno')
  })

  it('só o e-mail fictício é guardado: nada de senha ou token', async () => {
    const { controlador, armazenamento } = montar()
    await controlador.iniciar()
    await controlador.entrar('admin@ensina.test', SENHA_DE_TESTE)
    const guardado = [...armazenamento.dados.values()].join('|')
    assert.equal(guardado, 'admin@ensina.test')
    assert.ok(!guardado.includes(SENHA_DE_TESTE))
  })

  it('Sair encerra a sessão, limpa o armazenamento e o cache, e não volta ao recarregar', async () => {
    const armazenamento = armazenamentoEmMemoria()
    const { controlador, encerramentos } = montar(armazenamento)
    await controlador.iniciar()
    await controlador.entrar('admin@ensina.test', SENHA_DE_TESTE)
    await controlador.sair()
    assert.deepEqual(controlador.obterEstado(), { tipo: 'sem-sessao', motivo: 'saiu' })
    assert.equal(armazenamento.dados.size, 0)
    assert.equal(encerramentos(), 1)
    // quem acabou de sair vai a /entrar puro
    assert.deepEqual(decidirAcesso(controlador.obterEstado(), 'painel', '/painel'), {
      tipo: 'redirecionar',
      para: '/entrar',
    })

    controlador.encerrar()
    const recarregada = montar(armazenamento)
    await recarregada.controlador.iniciar()
    assert.equal(recarregada.controlador.obterEstado().tipo, 'sem-sessao')
  })

  it('o estado muda na hora ao sair, antes de a rede responder', async () => {
    const api = criarApiSimulada({ atrasoMs: 0 })
    let resolver: () => void = () => undefined
    const lenta: typeof api = {
      ...api,
      sair: () => new Promise<void>((ok) => (resolver = ok)).then(() => api.sair()),
    }
    const controlador = new ControladorDeSessao(lenta)
    await controlador.iniciar()
    await controlador.entrar('admin@ensina.test', SENHA_DE_TESTE)
    const saindo = controlador.sair()
    assert.equal(controlador.obterEstado().tipo, 'sem-sessao') // já sem dados na tela
    resolver()
    await saindo
  })

  it('falha de rede ao sair não prende a pessoa dentro', async () => {
    const api = criarApiSimulada({ atrasoMs: 0 })
    const controlador = new ControladorDeSessao({
      ...api,
      sair: () => Promise.reject(new TypeError('Failed to fetch')),
    })
    await controlador.iniciar()
    await controlador.entrar('admin@ensina.test', SENHA_DE_TESTE)
    await controlador.sair()
    assert.equal(controlador.obterEstado().tipo, 'sem-sessao')
  })

  it('quem assina é avisado a cada mudança de estado', async () => {
    const { controlador } = montar()
    const vistos: string[] = []
    controlador.assinar(() => vistos.push(controlador.obterEstado().tipo))
    await controlador.iniciar()
    await controlador.entrar('aluna@ensina.test', SENHA_DE_TESTE)
    await controlador.sair()
    assert.deepEqual(vistos, ['sem-sessao', 'autenticado', 'sem-sessao'])
  })
})

describe('aluno desativado e perfil indisponível', () => {
  it('aluno desativado entra, mas vê o aviso em /aluno e nada em /painel', async () => {
    const { controlador } = montar()
    await controlador.iniciar()
    const r = await controlador.entrar('desativada@ensina.test', SENHA_DE_TESTE)
    assert.ok(r.ok)
    assert.equal(r.perfil.ativo, false)
    const estado = controlador.obterEstado()
    assert.deepEqual(decidirAcesso(estado, 'aluno', '/aluno'), { tipo: 'desativado' })
    assert.deepEqual(decidirAcesso(estado, 'painel', '/painel'), {
      tipo: 'redirecionar',
      para: '/aluno',
    })
  })

  it('login sem perfil legível não deixa sessão pela metade', async () => {
    const { controlador, armazenamento } = montar()
    await controlador.iniciar()
    const r = await controlador.entrar('semperfil@ensina.test', SENHA_DE_TESTE)
    assert.ok(!r.ok)
    assert.equal(r.erro.codigo, 'perfil_indisponivel')
    assert.equal(controlador.obterEstado().tipo, 'sem-sessao')
    assert.equal(armazenamento.dados.size, 0)
  })

  it('ao recarregar com sessão sem perfil, o estado é "perfil indisponível" e há nova tentativa', async () => {
    const armazenamento = armazenamentoEmMemoria()
    armazenamento.setItem('ensina:auth-simulada', 'semperfil@ensina.test')
    const { controlador } = montar(armazenamento)
    await controlador.iniciar()
    assert.equal(controlador.obterEstado().tipo, 'perfil-indisponivel')
    assert.deepEqual(decidirAcesso(controlador.obterEstado(), 'aluno', '/aluno'), {
      tipo: 'erro-de-perfil',
    })
    await controlador.recarregarPerfil()
    assert.equal(controlador.obterEstado().tipo, 'perfil-indisponivel')
  })
})

describe('sessão que expira ou termina em outra aba', () => {
  it('evento de saída leva a "expirou" e limpa o cache', async () => {
    const { api, controlador, encerramentos } = montar()
    await controlador.iniciar()
    await controlador.entrar('aluna@ensina.test', SENHA_DE_TESTE)
    await api.sair() // outra aba sai: só o evento chega ao controlador
    assert.deepEqual(controlador.obterEstado(), { tipo: 'sem-sessao', motivo: 'expirou' })
    assert.equal(encerramentos(), 1)
    assert.deepEqual(decidirAcesso(controlador.obterEstado(), 'aluno', '/aluno/materiais'), {
      tipo: 'redirecionar',
      para: '/entrar?voltar=%2Faluno%2Fmateriais',
    })
  })

  it('evento de renovação do mesmo usuário não pisca o estado nem repete a leitura do perfil', async () => {
    const api = criarApiSimulada({ atrasoMs: 0 })
    let leituras = 0
    let emitir: (e: 'renovou') => void = () => undefined
    const controlador = new ControladorDeSessao({
      ...api,
      carregarPerfil: (u) => (leituras++, api.carregarPerfil(u)),
      aoMudar: (ouvinte) => {
        emitir = (e) =>
          ouvinte(e, { id: CONTAS_SIMULADAS[1]?.id ?? '', email: 'aluna@ensina.test' })
        return api.aoMudar(ouvinte)
      },
    })
    await controlador.iniciar()
    await controlador.entrar('aluna@ensina.test', SENHA_DE_TESTE)
    const antes = controlador.obterEstado()
    const leiturasAntes = leituras
    emitir('renovou')
    await esperar()
    assert.equal(controlador.obterEstado(), antes)
    assert.equal(leituras, leiturasAntes)
  })
})

describe('bloqueio por tentativas (simulado)', () => {
  it('após 5 erros seguidos responde "muitas tentativas" até passar 1 minuto', async () => {
    let agora = 1_000_000
    const api = criarApiSimulada({ atrasoMs: 0, agora: () => agora })
    const controlador = new ControladorDeSessao(api)
    await controlador.iniciar()
    for (let i = 0; i < 5; i++) {
      const r = await controlador.entrar('aluna@ensina.test', `errada-${i}`)
      assert.ok(!r.ok && r.erro.codigo === 'credenciais')
    }
    const bloqueada = await controlador.entrar('aluna@ensina.test', SENHA_DE_TESTE)
    assert.ok(!bloqueada.ok)
    assert.equal(bloqueada.erro.codigo, 'muitas_tentativas')
    agora += 61_000
    const liberada = await controlador.entrar('aluna@ensina.test', SENHA_DE_TESTE)
    assert.ok(liberada.ok)
  })
})

describe('esqueci a senha, link e nova senha (simulado)', () => {
  it('resposta idêntica para e-mail existente e inexistente', async () => {
    const { controlador } = montar()
    await controlador.iniciar()
    assert.equal(await controlador.recuperarSenha('aluna@ensina.test'), undefined)
    assert.equal(await controlador.recuperarSenha('ninguem@ensina.test'), undefined)
  })

  it('link só abre depois de pedido para uma conta existente', async () => {
    const { controlador } = montar()
    await controlador.iniciar()
    assert.equal(await controlador.abrirLinkDeRecuperacaoSimulado(), false)
    await controlador.recuperarSenha('ninguem@ensina.test')
    assert.equal(await controlador.abrirLinkDeRecuperacaoSimulado(), false)
  })

  it('link abre sessão, define a nova senha, e o login passa a exigir a nova', async () => {
    const armazenamento = armazenamentoEmMemoria()
    const { controlador } = montar(armazenamento)
    await controlador.iniciar()
    await controlador.recuperarSenha('aluna@ensina.test')
    assert.equal(await controlador.abrirLinkDeRecuperacaoSimulado(), true)
    await esperar()
    assert.equal(controlador.obterEstado().tipo, 'autenticado')

    await assert.rejects(
      controlador.definirNovaSenha('curta'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'senha_fraca',
    )
    await assert.rejects(
      controlador.definirNovaSenha(SENHA_DE_TESTE),
      (e) => e instanceof ErroApiAuth && e.codigo === 'senha_igual',
    )
    await controlador.definirNovaSenha('NovaSenha-2026')
    await assert.rejects(
      controlador.definirNovaSenha('OutraSenha-2026'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'link_expirado',
    )

    await controlador.sair()
    assert.ok(!(await controlador.entrar('aluna@ensina.test', SENHA_DE_TESTE)).ok)
    assert.ok((await controlador.entrar('aluna@ensina.test', 'NovaSenha-2026')).ok)
    // o link foi consumido pela troca
    await controlador.sair()
    assert.equal(await controlador.abrirLinkDeRecuperacaoSimulado(), false)
  })

  it('sessão comum não autoriza redefinir senha, mesmo após pedir um link', async () => {
    const { controlador } = montar()
    await controlador.iniciar()
    assert.ok((await controlador.entrar('aluna@ensina.test', SENHA_DE_TESTE)).ok)
    await controlador.recuperarSenha('aluna@ensina.test')
    await assert.rejects(
      controlador.definirNovaSenha('OutraSenha-2026'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'link_expirado',
    )
  })

  it('reconhece a recuperação na sessão existente e encerra o modo após novo login', async () => {
    const { api, controlador } = montar()
    await controlador.iniciar()
    assert.ok((await controlador.entrar('aluna@ensina.test', SENHA_DE_TESTE)).ok)
    await controlador.recuperarSenha('aluna@ensina.test')
    assert.equal(await controlador.abrirLinkDeRecuperacaoSimulado(), true)
    const emRecuperacao = controlador.obterEstado()
    assert.ok(emRecuperacao.tipo === 'autenticado' && emRecuperacao.recuperacaoConfirmada)

    await api.entrar('aluna@ensina.test', SENHA_DE_TESTE)
    await assert.rejects(
      controlador.definirNovaSenha('OutraSenha-2026'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'link_expirado',
    )
  })

  it('definir nova senha sem sessão falha com "sem sessão"', async () => {
    const { controlador } = montar()
    await controlador.iniciar()
    await assert.rejects(
      controlador.definirNovaSenha('NovaSenha-2026'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'sem_sessao',
    )
  })
})

describe('trocar senha em "Meus dados" (simulado)', () => {
  it('confere a senha atual, exige senha nova válida e diferente', async () => {
    const { controlador } = montar()
    await controlador.iniciar()
    await controlador.entrar('admin@ensina.test', SENHA_DE_TESTE)
    await assert.rejects(
      controlador.trocarSenha('errada', 'NovaSenha-2026'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'senha_atual_incorreta',
    )
    await assert.rejects(
      controlador.trocarSenha(SENHA_DE_TESTE, 'curta'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'senha_fraca',
    )
    await assert.rejects(
      controlador.trocarSenha(SENHA_DE_TESTE, SENHA_DE_TESTE),
      (e) => e instanceof ErroApiAuth && e.codigo === 'senha_igual',
    )
    await controlador.trocarSenha(SENHA_DE_TESTE, 'NovaSenha-2026')
    assert.equal(controlador.obterEstado().tipo, 'autenticado') // continua logada
    await controlador.sair()
    assert.ok((await controlador.entrar('admin@ensina.test', 'NovaSenha-2026')).ok)
  })

  it('sem sessão, não troca', async () => {
    const { controlador } = montar()
    await controlador.iniciar()
    await assert.rejects(
      controlador.trocarSenha(SENHA_DE_TESTE, 'NovaSenha-2026'),
      (e) => e instanceof ErroApiAuth && e.codigo === 'sem_sessao',
    )
  })
})
