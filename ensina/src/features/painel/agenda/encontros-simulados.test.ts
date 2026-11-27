import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { criarEncontro, moverEncontro } from './encontros-simulados.ts'

test('impede horários sobrepostos e permite horários consecutivos', () => {
  const primeiro = criarEncontro([], 'simulado', '2026-12-01T12:00:00.000Z')
  assert.throws(() => criarEncontro([primeiro], 'outro', '2026-12-01T13:00:00.000Z'), /ocupado/)
  assert.doesNotThrow(() => criarEncontro([primeiro], 'outro', '2026-12-01T13:30:00.000Z'))
})
test('remarcação incrementa contador e rejeita conflito', () => {
  const a = criarEncontro([], 'simulado', '2026-12-01T12:00:00.000Z')
  const b = criarEncontro([a], 'outro', '2026-12-02T12:00:00.000Z')
  assert.throws(() => moverEncontro([a, b], a.id, b.inicio), /ocupado/)
  assert.equal(moverEncontro([a, b], a.id, '2026-12-03T12:00:00.000Z')[0].remarcacoes, 1)
})
