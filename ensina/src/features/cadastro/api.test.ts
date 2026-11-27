import assert from 'node:assert/strict'
import { it } from 'node:test'
import { criarApiCadastro } from './api.ts'
it('consulta o convite usando o token sem colocá-lo na URL', async () => {
  let nome = ''
  let corpo: unknown
  const api = criarApiCadastro(async (n, dados) => {
    nome = n
    corpo = dados
    return { estado: 'usado', mensagem: 'Este link já foi usado.' }
  })
  assert.equal((await api.validar('token')).estado, 'usado')
  assert.equal(nome, 'convite-validar')
  assert.deepEqual(corpo, { token: 'token' })
})
it('recusa resposta desconhecida do servidor', async () => {
  const api = criarApiCadastro(async () => ({ estado: 'inesperado' }))
  await assert.rejects(api.validar('token'))
})
it('informa se o e-mail de boas-vindas foi aceito', async () => {
  for (const emailEnviado of [true, false]) {
    const api = criarApiCadastro(async () => ({ estado: 'concluido', emailEnviado }))
    assert.deepEqual(await api.concluir({}), { estado: 'concluido', emailEnviado })
  }
})
it('mensagem de sucesso menciona e-mail somente quando aceito', async () => {
  const { mensagemCadastro } = await import('./api.ts')
  assert.equal(
    mensagemCadastro(true),
    'Cadastro concluído! Enviamos um e-mail com o passo a passo.',
  )
  assert.equal(mensagemCadastro(false), 'Cadastro concluído!')
})
