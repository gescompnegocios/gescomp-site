import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ErroApiAlunos } from './api.ts'
import { criarApiReal, type ClienteAlunos } from './api-real.ts'
import { gerarCsv } from './csv.ts'

test('lista alunos com os campos atuais do cadastro do interessado', async () => {
  let campos = ''
  const cliente = {
    from(tabela: string) {
      assert.equal(tabela, 'alunos')
      return {
        select(selecao: string) {
          campos = selecao
          return {
            order: async () => ({
              data: [
                {
                  id: 'aluno-teste',
                  nome: 'Aluno fictício',
                  email: 'aluno@example.invalid',
                  whatsapp: '11900000000',
                  ativo: true,
                  lead: { tema_slug: 'fiscal', perfil: 'estudante' },
                },
              ],
              error: null,
            }),
          }
        },
      }
    },
  } as unknown as ClienteAlunos

  const [aluno] = await criarApiReal(cliente).listar()
  const [selecaoLead] = (campos.match(/lead:leads\(([^)]+)\)/) ?? []).slice(1)
  const camposLead = selecaoLead?.split(',') ?? []
  assert.ok(camposLead.includes('perfil'))
  assert.ok(!camposLead.includes('situacao'))
  assert.ok(!camposLead.includes('expectativa'))
  assert.equal(aluno?.tema, 'fiscal')
  assert.equal(aluno?.respostas.perfil, 'estudante')
})

test('lista e exporta o progresso da contratacao mais recente, sem somar outra contratacao', async () => {
  const cliente = {
    from: () => ({
      select: () => ({
        order: async () => ({
          data: [
            {
              id: 'aluno-1',
              nome: 'Aluno de teste',
              email: 'aluno@example.invalid',
              whatsapp: '11900000000',
              ativo: true,
              contratacoes: [
                {
                  id: 'anterior',
                  tema_outro: 'Tema anterior',
                  criado_em: '2026-11-26T12:00:00+02:00',
                  encontros_total: 2,
                  valor: 150,
                  encontros: [
                    { id: '1', status: 'realizado' },
                    { id: '2', status: 'realizado' },
                  ],
                },
                {
                  id: 'recente',
                  tema_outro: 'Tema recente',
                  criado_em: '2026-11-26T11:00:00Z',
                  encontros_total: 2,
                  valor: 270,
                  pago_em: '2026-11-27',
                  encontros: [{ id: '3', status: 'realizado' }],
                },
              ],
            },
          ],
          error: null,
        }),
      }),
    }),
  } as unknown as ClienteAlunos

  const [aluno] = await criarApiReal(cliente).listar()
  assert.ok(aluno)
  assert.equal(aluno.tema, 'Tema recente')
  assert.equal(aluno.progresso, '1 de 2')
  assert.match(gerarCsv([aluno]), /Tema recente;2 encontros;270;27\/11\/2026;1 de 2;ativo/)
})

function clienteRpc(r: { data: unknown; error: { message: string; code?: string } | null }) {
  const chamadas: unknown[][] = []
  const cliente = {
    rpc: async (...args: unknown[]) => {
      chamadas.push(args)
      return r
    },
  } as unknown as ClienteAlunos
  return { cliente, chamadas }
}

test('conclui a exclusão pela função concluir_exclusao_aluno, só com id e modo', async () => {
  const exclui = clienteRpc({ data: 'excluido', error: null })
  await criarApiReal(exclui.cliente).concluirExclusao('aluno-1', 'excluir')
  assert.deepEqual(exclui.chamadas, [['concluir_exclusao_aluno', { p_pedido: 'aluno-1', p_modo: 'excluir' }]])
  const anonimiza = clienteRpc({ data: 'anonimizado', error: null })
  await criarApiReal(anonimiza.cliente).concluirExclusao('aluno-2', 'anonimizar')
  assert.deepEqual(anonimiza.chamadas, [['concluir_exclusao_aluno', { p_pedido: 'aluno-2', p_modo: 'anonimizar' }]])
})

test('exclusão recusada mostra o motivo em português; resposta de outro modo, estranha ou sem permissão também falham', async () => {
  const tenta = (data: unknown, modo: 'excluir' | 'anonimizar' = 'excluir') =>
    criarApiReal(clienteRpc({ data, error: null }).cliente).concluirExclusao('x', modo)
  await assert.rejects(tenta('creditos'), /encontros pagos/)
  await assert.rejects(tenta('encontro_agendado'), /encontro marcado/)
  await assert.rejects(tenta('tem_historico'), /Anonimizar/)
  await assert.rejects(tenta('anonimizado'), ErroApiAlunos) // resposta do outro modo não conta como sucesso
  await assert.rejects(tenta('algo_novo'), /Tente novamente/)
  await assert.rejects(tenta(null), ErroApiAlunos)
  const negado = clienteRpc({ data: null, error: { message: 'Apenas o administrador', code: '42501' } })
  await assert.rejects(criarApiReal(negado.cliente).concluirExclusao('x', 'excluir'), /Sem permissão/)
})

test('lista os inativos pela função alunos_inativos e ignora linhas sem id ou nome', async () => {
  const r = clienteRpc({
    data: [
      { aluno_id: 'a1', nome: 'Aluno Um', ultima_atividade: '2026-07-01T10:00:00Z', dias_sem_atividade: 159 },
      { aluno_id: '', nome: 'Sem id', ultima_atividade: null, dias_sem_atividade: 100 },
    ],
    error: null,
  })
  const inativos = await criarApiReal(r.cliente).listarInativos()
  assert.deepEqual(r.chamadas, [['alunos_inativos', {}]])
  assert.deepEqual(inativos, [{ id: 'a1', nome: 'Aluno Um', ultima_atividade: '2026-07-01T10:00:00Z', dias_sem_atividade: 159 }])
})

test('exclui inativo pela função excluir_aluno_inativo, só com o id; recusas viram frase em português', async () => {
  const ok = clienteRpc({ data: 'anonimizado', error: null })
  assert.equal(await criarApiReal(ok.cliente).excluirInativo('a1'), 'anonimizado')
  assert.deepEqual(ok.chamadas, [['excluir_aluno_inativo', { p_aluno: 'a1' }]])
  const tenta = (data: unknown) => criarApiReal(clienteRpc({ data, error: null }).cliente).excluirInativo('x')
  await assert.rejects(tenta('nao_inativo'), /voltou a ter acesso/)
  await assert.rejects(tenta('creditos'), /encontros pagos/)
  await assert.rejects(tenta('nao_encontrado'), /não existe mais/)
  await assert.rejects(tenta('algo_novo'), /Tente novamente/)
  const negado = clienteRpc({ data: null, error: { message: 'Apenas o administrador', code: '42501' } })
  await assert.rejects(criarApiReal(negado.cliente).excluirInativo('x'), /Sem permissão/)
})

test('a lista de alunos pede a data de nascimento (para idade e faixa) e a planilha não leva CPF nem nascimento', async () => {
  let campos = ''
  const cliente = {
    from: () => ({
      select: (s: string) => {
        campos = s
        return { order: async () => ({ data: [{ id: 'a', nome: 'N', email: 'e@example.test', whatsapp: '1', data_nascimento: '1990-03-05', ativo: true }], error: null }) }
      },
    }),
  } as unknown as ClienteAlunos
  const [aluno] = await criarApiReal(cliente).listar()
  assert.ok(campos.split(',').includes('data_nascimento'))
  assert.ok(!/cpf/i.test(campos))
  assert.equal(aluno?.data_nascimento, '1990-03-05')
  const csv = gerarCsv([aluno!])
  assert.doesNotMatch(csv, /cpf|1990|05\/03/i)
})

test('marca o reembolso pela função marcar_reembolso_exclusao, só com id e data; recusas viram frase pronta', async () => {
  const ok = clienteRpc({ data: 'ok', error: null })
  await criarApiReal(ok.cliente).marcarReembolso('aluno-1', '2026-12-07')
  assert.deepEqual(ok.chamadas, [['marcar_reembolso_exclusao', { p_pedido: 'aluno-1', p_data: '2026-12-07' }]])
  const tenta = (data: unknown) => criarApiReal(clienteRpc({ data, error: null }).cliente).marcarReembolso('x', '2026-12-07')
  await assert.rejects(tenta('data_invalida'), /não pode ser futura/)
  await assert.rejects(tenta('ja_marcado'), /já foi marcado/)
  await assert.rejects(tenta('sem_reembolso'), /não é de desistência/)
  await assert.rejects(tenta('algo_novo'), /Tente novamente/)
  await assert.rejects(tenta(null), ErroApiAlunos)
  const negado = clienteRpc({ data: null, error: { message: 'Apenas o administrador', code: '42501' } })
  await assert.rejects(criarApiReal(negado.cliente).marcarReembolso('x', '2026-12-07'), /Sem permissão/)
})

test('concluir pedido de desistência sem reembolso marcado mostra o motivo', async () => {
  const tenta = criarApiReal(clienteRpc({ data: 'reembolso_pendente', error: null }).cliente).concluirExclusao('x', 'anonimizar')
  await assert.rejects(tenta, /Reembolso feito/)
})
