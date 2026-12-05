import test from 'node:test'
import assert from 'node:assert/strict'
import { tratarExclusao, type Deps } from './handler.ts'

const origem = 'https://homologacao.example.test'
const chama = (dados: unknown, deps: Partial<Deps> = {}, token = 'sessao-validada') =>
  tratarExclusao(new Request(origem, {
    method: 'POST',
    headers: { Origin: origem, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  }), {
    origem,
    aluno: async () => ({ id: 'aluno-autenticado', email: 'aluno@example.test' }),
    podeTentar: async () => true,
    confirmarSenha: async (_id, _email, senha) => senha === 'correta',
    excluir: async (id, email) => {
      assert.equal(id, 'aluno-autenticado')
      assert.equal(email, 'aluno@example.test')
      return 'excluida'
    },
    ...deps,
  })
const dados = { confirmar: true, senha: 'correta' }
test('exige confirmação e não aceita identidade por dados do navegador', async () => {
  assert.equal((await chama({ senha: 'correta' })).status, 400)
  assert.equal((await chama({ ...dados, aluno: 'outro' })).status, 400)
  assert.equal((await chama(dados, { aluno: async () => null })).status, 403)
})
test('senha errada ou tentativa limitada não chama exclusão', async () => {
  const excluir = async () => { throw Error('Não deveria tentar excluir') }
  assert.equal((await chama({ ...dados, senha: 'errada' }, { excluir })).status, 403)
  assert.equal((await chama(dados, { podeTentar: async () => false, excluir })).status, 429)
})
test('retornos distinguem exclusão, pedido em análise e bloqueio por créditos', async () => {
  for (const [estado, status] of [['excluida', 200], ['em_analise', 200], ['creditos', 409]] as const) {
    const r = await chama(dados, { excluir: async () => estado })
    assert.equal(r.status, status)
    assert.deepEqual(await r.json(), { estado })
  }
})
