import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { criarApiSimulada as criarApiAlunos } from '../painel/alunos/api-simulada.ts'
import {
  CHAVE_DOS_ALUNOS_SIMULADOS,
  lerAlunoSimuladoPorEmail,
  type ArmazenamentoDosAlunos,
} from '../painel/alunos/estado-simulado.ts'
import { criarApiSimulada, SENHA_DE_TESTE } from './api-simulada.ts'

function armazenamento(): ArmazenamentoDosAlunos {
  const valores = new Map<string, string>()
  return {
    getItem: (chave) => valores.get(chave) ?? null,
    setItem: (chave, valor) => {
      valores.set(chave, valor)
    },
    removeItem: (chave) => {
      valores.delete(chave)
    },
  }
}

describe('estado compartilhado das contas simuladas', () => {
  it('compartilha contratação, desativação e exclusão fictícias entre painel e auth', async () => {
    const dados = armazenamento()
    const auth = criarApiSimulada({ atrasoMs: 0, armazenamentoDosAlunos: dados })
    const painel = criarApiAlunos({ atrasoMs: 0, armazenamento: dados })
    const usuario = await auth.entrar('aluna@ensina.test', SENHA_DE_TESTE)
    const aluno = await painel.buscar(usuario.id)
    assert.equal(aluno?.contratacoes[0]?.id, 'simulado')
    assert.equal((await auth.carregarPerfil(usuario)).ativo, true)

    await painel.adicionarContratacao(usuario.id, {
      tema_slug: null,
      tema_outro: 'EFD-Reinf',
      encontros_total: 2,
      valor: 270,
      forma_pagamento: 'Pix',
      pago_em: null,
    })
    const novaSessao = criarApiAlunos({ atrasoMs: 0, armazenamento: dados })
    assert.equal(
      (await novaSessao.buscar(usuario.id))?.contratacoes[0]?.status,
      'aguardando_agendamento',
    )
    await painel.definirAcesso(usuario.id, false)
    assert.equal((await auth.carregarPerfil(usuario)).ativo, false)
    await painel.excluirLocal(usuario.id)
    assert.equal(lerAlunoSimuladoPorEmail('aluna@ensina.test', dados), null)
    await assert.rejects(() => auth.carregarPerfil(usuario), /perfil/i)
    assert.equal(dados.getItem(CHAVE_DOS_ALUNOS_SIMULADOS)?.includes('aluna@ensina.test'), false)
  })

  it('avisa a sessão simulada quando outra aba altera o estado do aluno', async () => {
    const anterior = Object.getOwnPropertyDescriptor(globalThis, 'window')
    const ouvintes = new Set<(evento: StorageEvent) => void>()
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        addEventListener: (_tipo: string, ouvir: (evento: StorageEvent) => void) =>
          ouvintes.add(ouvir),
        removeEventListener: (_tipo: string, ouvir: (evento: StorageEvent) => void) =>
          ouvintes.delete(ouvir),
      },
    })
    try {
      const dados = armazenamento()
      const auth = criarApiSimulada({ atrasoMs: 0, armazenamentoDosAlunos: dados })
      const painel = criarApiAlunos({ atrasoMs: 0, armazenamento: dados })
      const eventos: string[] = []
      const cancelar = auth.aoMudar((evento) => eventos.push(evento))
      const usuario = await auth.entrar('aluna@ensina.test', SENHA_DE_TESTE)
      await painel.definirAcesso(usuario.id, false)
      for (const ouvir of ouvintes) ouvir({ key: CHAVE_DOS_ALUNOS_SIMULADOS } as StorageEvent)
      assert.ok(eventos.includes('aluno_alterado'))
      assert.equal((await auth.carregarPerfil(usuario)).ativo, false)
      cancelar()
    } finally {
      if (anterior) Object.defineProperty(globalThis, 'window', anterior)
      else delete (globalThis as { window?: unknown }).window
    }
  })
})
