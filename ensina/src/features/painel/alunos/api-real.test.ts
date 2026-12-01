import assert from 'node:assert/strict'
import { test } from 'node:test'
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
