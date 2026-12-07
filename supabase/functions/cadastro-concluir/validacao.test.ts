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
  declaracao_maioridade: true,
}
// Hoje, para estes testes: 07/12/2026 (a idade conta na data de hoje em America/Sao_Paulo).
const HOJE = new Date('2026-12-07T15:00:00Z')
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
    cpf: '12345678900', // T-069: o CPF não é mais coletado; se vier, é descartado
    data_nascimento: '2000-01-01',
    situacao: 'estudante',
    instituicao: 'Faculdade',
    crc: 'SE 123',
    expectativa: 'Aprender',
  })
  assert.equal(r.ok, true)
  if (r.ok) {
    assert.equal(r.dados.expectativa, 'Aprender')
    assert.equal('cpf' in r.dados, false)
    assert.equal(JSON.stringify(r.dados).includes('12345678900'), false)
  }
  assert.equal(validarDados({ ...valido, expectativa: 'a'.repeat(2001) }).ok, false)
})
it('rejeita data inexistente sem lançar exceção', () => {
  assert.equal(validarDados({ ...valido, data_nascimento: '2024-99-99' }).ok, false)
})
it('exige a declaração de maioridade (T-052): só true vale', () => {
  for (const declaracao_maioridade of [false, 'true', undefined, 1, null]) {
    const r = validarDados({ ...valido, declaracao_maioridade })
    assert.equal(r.ok, false)
    if (!r.ok) assert.match(r.erro ?? '', /18 anos ou mais/)
  }
})
it('recusa data de nascimento de menor de 18 na data de hoje (America/Sao_Paulo)', () => {
  const menor = (data_nascimento: string, agora = HOJE) => {
    const r = validarDados({ ...valido, data_nascimento }, agora)
    return !r.ok && /maiores de 18 anos/.test(r.erro ?? '')
  }
  assert.equal(menor('2008-12-08'), true) // faz 18 amanhã
  assert.equal(menor('2020-01-01'), true)
  assert.equal(menor('2027-01-01'), true) // futuro
  assert.equal(validarDados({ ...valido, data_nascimento: '2008-12-07' }, HOJE).ok, true) // faz 18 hoje
  assert.equal(validarDados({ ...valido, data_nascimento: '1990-05-20' }, HOJE).ok, true)
  assert.equal(validarDados({ ...valido, data_nascimento: '' }, HOJE).ok, true) // opcional
  // 08/12/2026 02:00 UTC ainda é 07/12 em São Paulo (UTC-3): quem faz 18 em 08/12 continua menor
  assert.equal(menor('2008-12-08', new Date('2026-12-08T02:00:00Z')), true)
  assert.equal(menor('2008-12-08', new Date('2026-12-08T03:00:00Z')), false)
})
