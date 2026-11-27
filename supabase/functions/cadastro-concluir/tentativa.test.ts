import assert from 'node:assert/strict'
import { it } from 'node:test'
import { obterContaDaTentativa } from './tentativa.ts'

it('retoma criação aceita sem resposta usando marcador e confirma a senha', async () => {
  let conta: string | null = null
  let criacoes = 0
  const deps = {
    reservar: async () => 'marcador',
    localizar: async () => conta,
    criar: async () => { criacoes++; conta = 'u'; throw new Error('timeout') },
    autenticar: async (_id: string) => true,
  }
  await assert.rejects(() => obterContaDaTentativa(deps))
  assert.deepEqual(await obterContaDaTentativa(deps), { estado: 'criado', id: 'u' })
  assert.equal(criacoes, 1)
})
it('não recupera conta quando a senha não confere', async () => {
  const r = await obterContaDaTentativa({
    reservar: async () => 'marcador', localizar: async () => 'u',
    criar: async () => { throw new Error('não deve criar') }, autenticar: async () => false,
  })
  assert.deepEqual(r, { estado: 'email_existente' })
})
it('falha de reserva para e-mail diferente não procura, cria ou altera contas', async () => {
  let acessouConta = false
  await assert.rejects(() => obterContaDaTentativa({
    reservar: async () => { throw new Error('e-mail divergente') },
    localizar: async () => { acessouConta = true; return null },
    criar: async () => { acessouConta = true; return { estado: 'email_existente' } },
    autenticar: async () => { acessouConta = true; return false },
  }))
  assert.equal(acessouConta, false)
})
