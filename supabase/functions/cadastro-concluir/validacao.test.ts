import assert from 'node:assert/strict'
import { it } from 'node:test'
import { validarDados } from './validacao.ts'
const valido = {
  token: 'a'.repeat(43),
  nome: 'Maria Silva',
  whatsapp: '5579999999999',
  email: 'maria@example.test',
  senha: 'senha123',
  aceite_regras: true,
  aceite_privacidade: true,
}
it('normaliza contato para o Auth e banco', () => {
  const r = validarDados({ ...valido, email: ' MARIA@EXAMPLE.TEST ', whatsapp: '(79) 99999-9999' })
  assert.equal(r.ok, true)
  if (r.ok) {
    assert.equal(r.dados.email, 'maria@example.test')
    assert.equal(r.dados.whatsapp, '5579999999999')
  }
})
it('recusa dados inválidos e não aceita só o aceite de um dos documentos', () => {
  for (const invalido of [
    { ...valido, token: 'abc' },
    { ...valido, email: 'x' },
    { ...valido, senha: 'curta' },
    { ...valido, aceite_regras: false },
    { ...valido, aceite_privacidade: false },
  ])
    assert.equal(validarDados(invalido).ok, false)
})
it('preserva informações opcionais do aluno e recusa textos excessivos', () => {
  const r = validarDados({
    ...valido,
    cpf: '12345678900',
    data_nascimento: '2000-01-01',
    situacao: 'estudante',
    instituicao: 'Faculdade',
    crc: 'SE 123',
    expectativa: 'Aprender',
  })
  assert.equal(r.ok, true)
  if (r.ok) assert.equal(r.dados.expectativa, 'Aprender')
  assert.equal(validarDados({ ...valido, expectativa: 'a'.repeat(2001) }).ok, false)
})
it('rejeita data inexistente sem lançar exceção', () => {
  assert.equal(validarDados({ ...valido, data_nascimento: '2024-99-99' }).ok, false)
})
