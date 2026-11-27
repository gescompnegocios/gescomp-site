import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { lerBloqueios, salvarBloqueios } from './bloqueios-simulados.ts'

test('bloqueios fictícios persistem entre leituras e mantêm lista vazia', () => {
  const dados = new Map<string, string>()
  const armazenamento = {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => {
      dados.set(k, v)
    },
  }
  const inicial = [
    {
      id: '1',
      inicio: '2026-12-01T12:00:00Z',
      fim: '2026-12-01T13:00:00Z',
      motivo: null,
      criado_em: '2026-12-01T00:00:00Z',
    },
  ]
  assert.deepEqual(lerBloqueios(armazenamento, inicial), inicial)
  salvarBloqueios([], armazenamento)
  assert.deepEqual(lerBloqueios(armazenamento, inicial), [])
})

test('API simulada compartilha bloqueios entre instâncias', async () => {
  const { criarApiSimulada } = await import('./api-simulada.ts')
  const dados = new Map<string, string>()
  const armazenamento = {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => {
      dados.set(k, v)
    },
  }
  const primeira = criarApiSimulada({ atrasoMs: 0, armazenamento })
  const segunda = criarApiSimulada({ atrasoMs: 0, armazenamento })
  const criado = await primeira.criarBloqueio({
    inicio: '2027-01-01T12:00:00Z',
    fim: '2027-01-01T13:00:00Z',
    motivo: 'teste',
  })
  assert.ok((await segunda.listarBloqueios()).some((b) => b.id === criado.id))
  await segunda.removerBloqueio(criado.id)
  assert.ok(!(await primeira.listarBloqueios()).some((b) => b.id === criado.id))
})
