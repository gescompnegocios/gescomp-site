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
  declaracaoMaioridade: true,
}
const HOJE = '2026-12-07'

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

it('exige a declaração de maioridade e orienta quem tem menos de 18 anos (T-052)', () => {
  const erros = validarCadastro({ ...valido, declaracaoMaioridade: false }, HOJE)
  assert.match(erros.declaracaoMaioridade ?? '', /maiores de 18 anos/)
  assert.match(erros.declaracaoMaioridade ?? '', /junto com o responsável/)
  assert.deepEqual(validarCadastro(valido, HOJE), {})
})

it('data de nascimento de menor de 18 é recusada; vazia ou de maior passa', () => {
  const com = (data_nascimento: string) => validarCadastro({ ...valido, data_nascimento }, HOJE)
  assert.match(com('2008-12-08').data_nascimento ?? '', /maiores de 18 anos/)
  assert.equal(com('2008-12-07').data_nascimento, undefined) // faz 18 hoje
  assert.equal(com('1995-03-10').data_nascimento, undefined)
  assert.equal(com('').data_nascimento, undefined)
})
