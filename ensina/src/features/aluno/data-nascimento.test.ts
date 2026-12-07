import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  apagarDataDeNascimento,
  MENSAGEM_DE_NASCIMENTO_FALHOU,
  TEXTO_FINALIDADE_NASCIMENTO,
  type ClienteDeNascimento,
} from './data-nascimento.ts'

const cliente = (r: { data: unknown; error: unknown } | 'cai'): { c: ClienteDeNascimento; chamadas: unknown[][] } => {
  const chamadas: unknown[][] = []
  return {
    chamadas,
    c: {
      rpc: async (...args: unknown[]) => {
        chamadas.push(args)
        if (r === 'cai') throw new Error('rede')
        return r
      },
    },
  }
}

describe('apagarDataDeNascimento', () => {
  it('chama só a função que apaga a própria data, sem argumentos', async () => {
    const { c, chamadas } = cliente({ data: true, error: null })
    await apagarDataDeNascimento(c)
    assert.deepEqual(chamadas, [['apagar_minha_data_nascimento']])
    await apagarDataDeNascimento(cliente({ data: false, error: null }).c) // já estava vazia: não é erro
  })
  it('erro do servidor ou de rede vira a mensagem em português', async () => {
    await assert.rejects(apagarDataDeNascimento(cliente({ data: null, error: { message: 'x' } }).c), { message: MENSAGEM_DE_NASCIMENTO_FALHOU })
    await assert.rejects(apagarDataDeNascimento(cliente('cai').c), { message: MENSAGEM_DE_NASCIMENTO_FALHOU })
  })
})

it('o texto diz as duas finalidades, que é opcional e que dá para apagar', () => {
  assert.match(TEXTO_FINALIDADE_NASCIMENTO, /Opcional/)
  assert.match(TEXTO_FINALIDADE_NASCIMENTO, /idade mínima de 18 anos/)
  assert.match(TEXTO_FINALIDADE_NASCIMENTO, /estatística interna de faixa etária/)
  assert.match(TEXTO_FINALIDADE_NASCIMENTO, /apagar quando quiser/)
})
