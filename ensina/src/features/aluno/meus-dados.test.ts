/** T-053: o arquivo "Baixar meus dados" só leva dados do próprio aluno e só metadados dos materiais. Sem rede. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  formatarNascimento,
  jsonDosMeusDados,
  MENSAGEM_DA_EXPORTACAO_FALHOU,
  nomeDoArquivoDeDados,
  reunirMeusDados,
  type ClienteDoAluno,
  type ConsultaDoAluno,
} from './meus-dados.ts'

const EU = 'aluno-eu'
const OUTRA = 'aluno-outra'
const tabelas: Record<string, Record<string, unknown>[]> = {
  alunos: [
    // cpf fica aqui só para provar que o arquivo não o leva mesmo se alguma linha o trouxesse (T-069)
    { id: EU, nome: 'Eu Mesmo', cpf: '12345678901', data_nascimento: '1990-03-05' },
    { id: OUTRA, nome: 'Outra Pessoa', cpf: '99999999999', data_nascimento: '1985-01-01' },
  ],
  contratacoes: [
    { id: 'c-eu', aluno_id: EU, encontros_total: 2 },
    { id: 'c-outra', aluno_id: OUTRA, encontros_total: 5 },
  ],
  encontros: [
    { id: 'e-eu', aluno_id: EU, contratacao_id: 'c-eu' },
    { id: 'e-outra', aluno_id: OUTRA, contratacao_id: 'c-outra' },
  ],
  materiais: [
    { id: 'm-eu', contratacao_id: 'c-eu', titulo: 'Resumo', nome_arquivo: 'resumo.pdf', arquivo_path: 'materiais/c-eu/resumo.pdf', conteudo: 'segredo' },
    { id: 'm-outra', contratacao_id: 'c-outra', titulo: 'Da outra', nome_arquivo: 'outra.pdf' },
  ],
  consentimentos: [
    { aluno_user_id: EU, tipo: 'privacidade', versao: 'v1', acao: 'aceito', origem: 'cadastro', criado_em: '2026-12-01T10:00:00Z' },
    { aluno_user_id: OUTRA, tipo: 'privacidade', versao: 'v1', acao: 'aceito', origem: 'cadastro', criado_em: '2026-12-01T11:00:00Z' },
  ],
}

/** Cliente falso que filtra como o PostgREST e devolve só as colunas pedidas (sem RLS: o filtro é do código). */
function clienteFalso(sobrescrever: Partial<Record<string, unknown>> = {}) {
  const pedidos: { tabela: string; colunas: string; filtros: string[] }[] = []
  const cliente: ClienteDoAluno = {
    from(tabela) {
      const pedido = { tabela, colunas: '', filtros: [] as string[] }
      pedidos.push(pedido)
      let linhas = tabelas[tabela] ?? []
      const consulta: ConsultaDoAluno = {
        select(colunas) { pedido.colunas = colunas; return consulta },
        eq(coluna, valor) { pedido.filtros.push(`${coluna}=${valor}`); linhas = linhas.filter((l) => l[coluna] === valor); return consulta },
        in(coluna, valores) { pedido.filtros.push(`${coluna} in ${valores.join(',')}`); linhas = linhas.filter((l) => valores.includes(String(l[coluna]))); return consulta },
        order() { return consulta },
        then(ok, erro) {
          const cols = pedido.colunas.split(',')
          const data = linhas.map((l) => Object.fromEntries(Object.entries(l).filter(([k]) => cols.includes(k))))
          const resposta = tabela in sobrescrever ? (sobrescrever[tabela] as { data: unknown; error: unknown }) : { data, error: null }
          return Promise.resolve(resposta).then(ok, erro)
        },
      }
      return consulta
    },
  }
  return { cliente, pedidos }
}

describe('reunirMeusDados', () => {
  it('leva só os dados do próprio aluno, nunca os de outra pessoa', async () => {
    const { cliente } = clienteFalso()
    const dados = await reunirMeusDados(cliente, EU, new Date('2026-12-07T15:00:00Z'))
    assert.equal(dados.perfil.nome, 'Eu Mesmo')
    assert.equal('cpf' in dados.perfil, false)
    assert.equal(dados.perfil.data_nascimento, '1990-03-05')
    assert.deepEqual(dados.contratacoes.map((c) => c.id), ['c-eu'])
    assert.deepEqual(dados.encontros.map((e) => e.id), ['e-eu'])
    assert.deepEqual(dados.materiais.map((m) => m.id), ['m-eu'])
    assert.equal(dados.consentimentos.length, 1)
    assert.equal(dados.gerado_em, '2026-12-07T15:00:00.000Z')
    const texto = jsonDosMeusDados(dados)
    assert.doesNotMatch(texto, /Outra Pessoa|99999999999|c-outra|e-outra|m-outra|aluno-outra/)
  })

  it('cada consulta filtra pelo id do aluno (segunda barreira além da RLS)', async () => {
    const { cliente, pedidos } = clienteFalso()
    await reunirMeusDados(cliente, EU)
    const filtro = (t: string) => pedidos.find((p) => p.tabela === t)?.filtros
    assert.deepEqual(filtro('alunos'), [`id=${EU}`])
    assert.deepEqual(filtro('contratacoes'), [`aluno_id=${EU}`])
    assert.deepEqual(filtro('encontros'), [`aluno_id=${EU}`])
    assert.deepEqual(filtro('consentimentos'), [`aluno_user_id=${EU}`])
    assert.deepEqual(filtro('materiais'), ['contratacao_id in c-eu'])
  })

  it('materiais saem só com metadados: sem caminho nem conteúdo do arquivo', async () => {
    const { cliente, pedidos } = clienteFalso()
    const dados = await reunirMeusDados(cliente, EU)
    assert.deepEqual(Object.keys(dados.materiais[0] ?? {}).sort(), ['contratacao_id', 'id', 'nome_arquivo', 'titulo'])
    assert.doesNotMatch(JSON.stringify(dados.materiais), /arquivo_path|materiais\/c-eu|segredo/)
    assert.doesNotMatch(pedidos.find((p) => p.tabela === 'materiais')?.colunas ?? '', /arquivo_path/)
  })

  it('aviso do arquivo diz o que não está nele', async () => {
    const { cliente } = clienteFalso()
    const { aviso } = await reunirMeusDados(cliente, EU)
    assert.match(aviso, /Anotações internas/)
    assert.match(aviso, /seus-direitos/)
  })

  it('sem contratação, não consulta materiais', async () => {
    const { cliente, pedidos } = clienteFalso({ contratacoes: { data: [], error: null } })
    const dados = await reunirMeusDados(cliente, EU)
    assert.deepEqual(dados.materiais, [])
    assert.equal(pedidos.some((p) => p.tabela === 'materiais'), false)
  })

  it('erro em qualquer consulta, ou perfil não encontrado, vira a mensagem em português', async () => {
    for (const tabela of ['alunos', 'contratacoes', 'encontros', 'consentimentos']) {
      const { cliente } = clienteFalso({ [tabela]: { data: null, error: { message: 'permission denied for ...' } } })
      await assert.rejects(reunirMeusDados(cliente, EU), (e: unknown) => e instanceof Error && e.message === MENSAGEM_DA_EXPORTACAO_FALHOU, tabela)
    }
    const { cliente } = clienteFalso({ alunos: { data: [], error: null } })
    await assert.rejects(reunirMeusDados(cliente, EU), { message: MENSAGEM_DA_EXPORTACAO_FALHOU })
  })
})

describe('formatos', () => {
  it('nome do arquivo com a data de Brasília', () => {
    assert.equal(nomeDoArquivoDeDados(new Date('2026-12-07T15:00:00Z')), 'meus-dados-gescomp-2026-12-07.json')
    assert.equal(nomeDoArquivoDeDados(new Date('2026-12-08T01:30:00Z')), 'meus-dados-gescomp-2026-12-07.json')
  })
  it('nascimento em leitura', () => {
    assert.equal(formatarNascimento('1990-03-05'), '05/03/1990')
    assert.equal(formatarNascimento('lixo'), '')
  })
})
