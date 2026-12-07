/** T-053: a planilha de alunos registra a ação no servidor ANTES de gerar o arquivo. Sem rede. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA } from '../interessados/api.ts'
import { ErroApiAlunos } from './api.ts'
import { criarApiReal, type ClienteAlunos } from './api-real.ts'
import { criarApiSimulada } from './api-simulada.ts'
import { gerarAlunosSimulados } from './dados-simulados.ts'
import { exportarAlunos, nomeDoArquivoCsvDeAlunos } from './exportar.ts'

const alunos = gerarAlunosSimulados().slice(0, 2)

function clienteComRpc(resposta: { data: unknown; error: { message: string; code?: string } | null }) {
  const rpcs: { funcao: string; args: object }[] = []
  const cliente = {
    rpc(funcao: string, args: object) {
      rpcs.push({ funcao, args })
      return Promise.resolve(resposta)
    },
  } as unknown as ClienteAlunos
  return { cliente, rpcs }
}

describe('exportarAlunos', () => {
  it('registra a ação (só a quantidade) e depois baixa o arquivo', async () => {
    const ordem: string[] = []
    const baixados: { nome: string; conteudo: string; tipo: string }[] = []
    await exportarAlunos(
      { registrarExportacao: async (n) => void ordem.push(`registro:${n}`) },
      alunos,
      (nome, conteudo, tipo) => {
        ordem.push('download')
        baixados.push({ nome, conteudo, tipo })
      },
      new Date('2026-12-07T15:00:00Z'),
    )
    assert.deepEqual(ordem, ['registro:2', 'download'])
    assert.equal(baixados[0]?.nome, 'alunos-2026-12-07.csv')
    assert.equal(baixados[0]?.tipo, 'text/csv;charset=utf-8')
    assert.match(baixados[0]?.conteudo ?? '', new RegExp(alunos[0]!.nome))
  })

  it('se o registro falha, nada é gerado e o erro (em português) sobe', async () => {
    let baixou = false
    const erro = new ErroApiAlunos(MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA)
    await assert.rejects(
      exportarAlunos({ registrarExportacao: () => Promise.reject(erro) }, alunos, () => void (baixou = true)),
      (e: unknown) => e === erro,
    )
    assert.equal(baixou, false)
  })

  it('lista vazia: não registra nem baixa', async () => {
    let chamadas = 0
    await exportarAlunos({ registrarExportacao: async () => void chamadas++ }, [], () => void chamadas++)
    assert.equal(chamadas, 0)
  })

  it('nome do arquivo usa a data de Brasília', () => {
    assert.equal(nomeDoArquivoCsvDeAlunos(new Date('2026-12-08T01:30:00Z')), 'alunos-2026-12-07.csv')
  })
})

describe('registrarExportacao (alunos)', () => {
  it('API real chama registrar_acao_admin só com ação, sem alvo e a quantidade de linhas', async () => {
    const { cliente, rpcs } = clienteComRpc({ data: 'uuid', error: null })
    await criarApiReal(cliente).registrarExportacao(7)
    assert.deepEqual(rpcs, [
      { funcao: 'registrar_acao_admin', args: { p_acao: 'exportar_csv_alunos', p_alvo: null, p_detalhes: { linhas: 7 } } },
    ])
    assert.doesNotMatch(JSON.stringify(rpcs), /@|whatsapp/i)
  })

  it('API real: erro do servidor vira a frase da exportação não registrada', async () => {
    const { cliente } = clienteComRpc({ data: null, error: { message: 'Apenas o administrador', code: '42501' } })
    await assert.rejects(criarApiReal(cliente).registrarExportacao(1), (e: unknown) => {
      assert.ok(e instanceof ErroApiAlunos)
      assert.equal(e.message, MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA)
      return true
    })
  })

  it('API simulada: não faz nada e não falha', async () => {
    await criarApiSimulada({}).registrarExportacao(3)
  })
})
