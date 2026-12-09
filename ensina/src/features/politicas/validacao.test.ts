import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PRIVACIDADE, REGRAS } from '../../config/textos.ts'
import { PRIVACIDADE_INSTITUCIONAL } from '../../config/privacidade-institucional.ts'
import { documentoValido } from './validacao.ts'
test('os três documentos são editáveis; só o institucional identifica o CNPJ do escritório', () => {
  for (const doc of [PRIVACIDADE, REGRAS, PRIVACIDADE_INSTITUCIONAL])
    assert.ok(documentoValido(doc))
  assert.match(JSON.stringify(PRIVACIDADE_INSTITUCIONAL), /67\.569\.857/)
  assert.doesNotMatch(JSON.stringify(PRIVACIDADE), /67\.569\.857/)
})
test('rejeita documento incompleto, seção duplicada ou texto final com pendências', () => {
  for (const doc of [
    null,
    {},
    { ...PRIVACIDADE, introducao: [] },
    { ...PRIVACIDADE, secoes: [] },
    { ...PRIVACIDADE, secoes: [PRIVACIDADE.secoes[0], PRIVACIDADE.secoes[0]] },
    { ...REGRAS, situacao: 'final' },
  ])
    assert.equal(documentoValido(doc), false)
})

test('minutas aceitam [A DEFINIR] e o texto final exige preencher os campos', () => {
  for (const doc of [PRIVACIDADE, PRIVACIDADE_INSTITUCIONAL]) {
    assert.ok(JSON.stringify(doc).includes('[A DEFINIR]'))
    assert.equal(documentoValido({ ...doc, situacao: 'final' }), false)
  }
})
