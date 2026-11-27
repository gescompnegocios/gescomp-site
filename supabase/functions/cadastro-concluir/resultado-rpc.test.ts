import assert from 'node:assert/strict'
import { it } from 'node:test'
import { resultadoRpc } from './resultado-rpc.ts'

it('preserva falhas da RPC como incertas mesmo com codigo de cinco caracteres', () => {
  assert.throws(() => resultadoRpc(null, { code: '23505' }))
  assert.throws(() => resultadoRpc(null, { code: 'FETCH' }))
  assert.equal(resultadoRpc({ estado: 'usado' }, null), 'usado')
})
