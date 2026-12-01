import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { criarLimitadorNoBanco } from './limite-banco.ts'

// Banco simulado: guarda as tentativas como a tabela faria, compartilhadas entre "instâncias".
function bancoSimulado(falhar = false) {
  const linhas: { chave: string; em: number }[] = []
  return {
    linhas,
    async rpc(nome: string, a: Record<string, unknown>) {
      if (falhar) return { data: null, error: { message: 'fora do ar' } }
      if (nome === 'tentativas_registrar') {
        linhas.push({ chave: String(a.p_chave), em: Date.now() })
        return { data: null, error: null }
      }
      const desde = Date.parse(String(a.p_desde))
      return {
        data: linhas.filter((l) => l.chave === a.p_chave && l.em >= desde).length,
        error: null,
      }
    },
  }
}

describe('criarLimitadorNoBanco', () => {
  it('conta as tentativas de todas as instâncias juntas e por chave', async () => {
    const banco = bancoSimulado()
    const instanciaA = criarLimitadorNoBanco(banco)
    const instanciaB = criarLimitadorNoBanco(banco)
    await instanciaA.registrar('hash-do-ip-1-aaaaaaaa')
    await instanciaB.registrar('hash-do-ip-1-aaaaaaaa')
    await instanciaB.registrar('hash-do-ip-2-bbbbbbbb')
    assert.equal(await instanciaA.contar('hash-do-ip-1-aaaaaaaa', Date.now() - 60_000), 2)
    assert.equal(await instanciaB.contar('hash-do-ip-2-bbbbbbbb', Date.now() - 60_000), 1)
    assert.equal(await instanciaA.contar('hash-do-ip-1-aaaaaaaa', Date.now() + 60_000), 0)
  })

  it('falha fechada: se o banco não responde, a requisição não passa', async () => {
    const limite = criarLimitadorNoBanco(bancoSimulado(true))
    await assert.rejects(limite.contar('hash-do-ip-1-aaaaaaaa', 0))
    await assert.rejects(limite.registrar('hash-do-ip-1-aaaaaaaa'))
  })
})
