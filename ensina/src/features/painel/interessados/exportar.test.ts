/** T-056: a exportação da planilha registra a ação no servidor ANTES de gerar o arquivo. Sem rede. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ErroApiInteressados, MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA } from './api.ts'
import { criarApiReal, type ClienteDeLeads } from './api-real.ts'
import { criarApiSimulada } from './api-simulada.ts'
import { fabricarLead } from './apoio-de-teste.ts'
import { exportarInteressados } from './exportar.ts'

const leads = [fabricarLead({ id: 'a', nome: 'Ana Souza' }), fabricarLead({ id: 'b', nome: 'Bia Lima' })]

function clienteComRpc(resposta: { data: unknown; error: { message: string; code?: string } | null }) {
  const rpcs: { funcao: string; args: object }[] = []
  const cliente = {
    rpc(funcao: string, args: object) {
      rpcs.push({ funcao, args })
      return Promise.resolve(resposta)
    },
  } as unknown as ClienteDeLeads
  return { cliente, rpcs }
}

describe('exportarInteressados', () => {
  it('registra a ação (só a quantidade) e depois baixa o arquivo', async () => {
    const ordem: string[] = []
    const baixados: { nome: string; conteudo: string; tipo: string }[] = []
    await exportarInteressados(
      { registrarExportacao: async (n) => void ordem.push(`registro:${n}`) },
      leads,
      (nome, conteudo, tipo) => {
        ordem.push('download')
        baixados.push({ nome, conteudo, tipo })
      },
      new Date('2026-12-07T15:00:00Z'),
    )
    assert.deepEqual(ordem, ['registro:2', 'download'])
    assert.equal(baixados[0]?.nome, 'interessados-2026-12-07.csv')
    assert.match(baixados[0]?.conteudo ?? '', /Ana Souza/)
  })

  it('se o registro falha, nada é gerado e o erro (em português) sobe', async () => {
    let baixou = false
    const erro = new ErroApiInteressados('sem_conexao', MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA)
    await assert.rejects(
      exportarInteressados(
        { registrarExportacao: () => Promise.reject(erro) },
        leads,
        () => void (baixou = true),
      ),
      (e: unknown) => e === erro,
    )
    assert.equal(baixou, false)
  })

  it('lista vazia: não registra nem baixa', async () => {
    let chamadas = 0
    await exportarInteressados({ registrarExportacao: async () => void chamadas++ }, [], () => void chamadas++)
    assert.equal(chamadas, 0)
  })
})

describe('registrarExportacao', () => {
  it('API real chama registrar_acao_admin só com ação, sem alvo e a quantidade de linhas', async () => {
    const { cliente, rpcs } = clienteComRpc({ data: 'uuid', error: null })
    await criarApiReal(cliente).registrarExportacao(7)
    assert.deepEqual(rpcs, [
      {
        funcao: 'registrar_acao_admin',
        args: { p_acao: 'exportar_csv_leads', p_alvo: null, p_detalhes: { linhas: 7 } },
      },
    ])
    assert.doesNotMatch(JSON.stringify(rpcs), /Ana|@|whatsapp/i)
  })

  it('API real: erro do servidor vira a frase da exportação não registrada', async () => {
    const { cliente } = clienteComRpc({ data: null, error: { message: 'Apenas o administrador', code: '42501' } })
    await assert.rejects(criarApiReal(cliente).registrarExportacao(1), (e: unknown) => {
      assert.ok(e instanceof ErroApiInteressados)
      assert.equal(e.message, MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA)
      assert.doesNotMatch(e.message, /Apenas o administrador/)
      return true
    })
  })

  it('API simulada: não faz nada (no-op) e não falha', async () => {
    await criarApiSimulada({ atrasoMs: 0 }).registrarExportacao(3)
  })
})
