import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { situacao, zoomDisponivel } from './situacao.ts'

test('escolhe o cartão correspondente ao próximo passo', () => {
  assert.equal(situacao(false, false, 'aguardando_agendamento'), 'agendar')
  assert.equal(situacao(true, true, 'em_andamento'), 'agendado')
  assert.equal(situacao(false, true, 'em_andamento'), 'material')
  assert.equal(situacao(false, false, 'concluida'), 'concluida')
})
test('libera o Zoom nos limites de 15 minutos antes até duas horas depois', () => {
  const inicio = Date.parse('2026-11-30T18:00:00Z')
  assert.equal(zoomDisponivel(inicio, inicio - 15 * 60000 - 1), false)
  assert.equal(zoomDisponivel(inicio, inicio - 15 * 60000), true)
  assert.equal(zoomDisponivel(inicio, inicio + 2 * 3600000), true)
  assert.equal(zoomDisponivel(inicio, inicio + 2 * 3600000 + 1), false)
})
