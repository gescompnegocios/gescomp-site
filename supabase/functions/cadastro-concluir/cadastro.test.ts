import assert from 'node:assert/strict'
import { it } from 'node:test'
import { concluirCadastro } from './cadastro.ts'

it('recusa convite usado antes de criar conta', async () => {
  const usuarios = new Set<string>()
  const r = await concluirCadastro({
    validar: async () => 'usado',
    criarUsuario: async () => {
      usuarios.add('u')
      return 'u'
    },
    gravar: async () => 'concluido',
    consultar: async () => 'invalido',
    excluirUsuario: async (id: string) => {
      usuarios.delete(id)
    },
  })
  assert.equal(r, 'usado')
  assert.equal(usuarios.size, 0)
})
it('remove usuário se convite foi consumido durante o cadastro', async () => {
  const usuarios = new Set<string>()
  const r = await concluirCadastro({
    validar: async () => 'valido',
    criarUsuario: async () => {
      usuarios.add('u')
      return 'u'
    },
    gravar: async () => 'usado',
    consultar: async () => 'invalido',
    excluirUsuario: async (id: string) => {
      usuarios.delete(id)
    },
  })
  assert.equal(r, 'usado')
  assert.equal(usuarios.size, 0)
})
it('preserva usuário se não souber se a transação foi concluída', async () => {
  const usuarios = new Set<string>()
  const r = await concluirCadastro({
    validar: async () => 'valido',
    criarUsuario: async () => {
      usuarios.add('u')
      return 'u'
    },
    gravar: async () => {
      throw new Error('timeout')
    },
    consultar: async () => {
      throw new Error('indisponível')
    },
    excluirUsuario: async (id: string) => {
      usuarios.delete(id)
    },
  })
  assert.equal(r, 'incerto')
  assert.equal(usuarios.size, 1)
})
it('remove usuário após erro confirmado da transação', async () => {
  const usuarios = new Set<string>()
  const r = await concluirCadastro({
    validar: async () => 'valido',
    criarUsuario: async () => {
      usuarios.add('u')
      return 'u'
    },
    gravar: async () => 'erro',
    consultar: async () => 'invalido',
    excluirUsuario: async (id: string) => {
      usuarios.delete(id)
    },
  })
  assert.equal(r, 'erro')
  assert.equal(usuarios.size, 0)
})
it('confirma transação concluída após perda da resposta sem excluir a conta', async () => {
  let excluiu = false
  const resultado = await concluirCadastro({
    validar: async () => 'valido',
    criarUsuario: async () => 'u',
    gravar: async () => { throw new Error('timeout') },
    consultar: async () => 'concluido',
    excluirUsuario: async () => { excluiu = true },
  })
  assert.equal(resultado, 'concluido')
  assert.equal(excluiu, false)
})
it('não exclui conta compartilhada quando outra chamada consome o convite', async () => {
  let excluiu = false
  const r = await concluirCadastro({
    validar: async () => 'valido', criarUsuario: async () => 'conta-compartilhada',
    gravar: async () => 'usado', consultar: async () => 'concluido',
    excluirUsuario: async () => { excluiu = true },
  })
  assert.equal(r, 'ja_concluido')
  assert.equal(excluiu, false)
})
it('não exclui conta já vinculada mesmo com resultado expirado ou inválido', async () => {
  for (const estado of ['expirado', 'invalido', 'erro'] as const) {
    let excluiu = false
    const resultado = await concluirCadastro({
      validar: async () => 'valido', criarUsuario: async () => 'u',
      gravar: async () => estado, consultar: async () => 'concluido',
      excluirUsuario: async () => { excluiu = true },
    })
    assert.equal(resultado, 'ja_concluido')
    assert.equal(excluiu, false)
  }
})
