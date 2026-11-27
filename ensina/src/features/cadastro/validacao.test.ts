import assert from 'node:assert/strict'
import { it } from 'node:test'
import { validarCadastro } from './validacao.ts'

const valido = {
  nome: 'Maria Silva',
  whatsapp: '(79) 99999-9999',
  email: 'maria@example.test',
  senha: 'senha123',
  confirmacao: 'senha123',
  aceiteRegras: true,
  aceitePrivacidade: true,
}

it('exige ambos os aceites e senhas iguais', () => {
  assert.deepEqual(validarCadastro(valido), {})
  const erros = validarCadastro({
    ...valido,
    aceiteRegras: false,
    aceitePrivacidade: false,
    confirmacao: 'outra',
  })
  assert.ok(erros.aceiteRegras)
  assert.ok(erros.aceitePrivacidade)
  assert.ok(erros.confirmacao)
})

it('recusa contato inválido e senha curta', () => {
  const erros = validarCadastro({
    ...valido,
    nome: '',
    whatsapp: '1',
    email: 'invalido',
    senha: '123',
    confirmacao: '123',
  })
  for (const campo of ['nome', 'whatsapp', 'email', 'senha']) assert.ok(erros[campo], campo)
})
