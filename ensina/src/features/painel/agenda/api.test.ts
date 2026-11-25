/** Testes da API real (com cliente falso) e da API simulada da agenda. Sem rede e sem Supabase. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ErroApiAgenda, mudancasPermitidas } from './api.ts'
import {
  COLUNAS_DAS_CONFIGURACOES,
  COLUNAS_DOS_BLOQUEIOS,
  criarApiReal,
  lerBloqueio,
  lerConfiguracoes,
  lerFaixa,
  lerFormato,
  traduzirErro,
  type ClienteDaAgenda,
} from './api-real.ts'
import { criarApiSimulada, MARCA_DE_FALHA_SIMULADA } from './api-simulada.ts'
import { gerarDadosSimulados } from './dados-simulados.ts'
import { horariosLivres } from './horarios.ts'
import { CONFIGURACOES_PADRAO } from './tipos.ts'

type Chamada = { metodo: string; args: unknown[] }
type Resposta = { data: unknown; error: { message: string; code?: string } | null }

function clienteFalso(resposta: Resposta | ((chamadas: Chamada[]) => Resposta)) {
  const chamadas: Chamada[] = []
  const responder = () => (typeof resposta === 'function' ? resposta(chamadas) : resposta)
  const consulta: Record<string, unknown> = {}
  for (const metodo of ['select', 'insert', 'update', 'delete', 'eq', 'in', 'gte', 'order']) {
    consulta[metodo] = (...args: unknown[]) => {
      chamadas.push({ metodo, args })
      return consulta
    }
  }
  consulta.single = () => {
    chamadas.push({ metodo: 'single', args: [] })
    return Promise.resolve(responder())
  }
  consulta.then = (ok: (r: Resposta) => unknown, falha?: (e: unknown) => unknown) =>
    Promise.resolve(responder()).then(ok, falha)
  const cliente = {
    from(tabela: string) {
      chamadas.push({ metodo: 'from', args: [tabela] })
      return consulta
    },
  } as unknown as ClienteDaAgenda
  return { cliente, chamadas }
}

const AGORA = new Date('2026-11-25T15:00:00Z')

describe('API real da agenda (cliente falso)', () => {
  it('lê a linha única das configurações', async () => {
    const { cliente, chamadas } = clienteFalso({
      data: { ...CONFIGURACOES_PADRAO, whatsapp_mentorias: '5579911112222', janela_dias: 14 },
      error: null,
    })
    const config = await criarApiReal(cliente).lerConfiguracoes()
    assert.equal(config.whatsapp_mentorias, '5579911112222')
    assert.equal(config.janela_dias, 14)
    assert.deepEqual(chamadas[0], { metodo: 'from', args: ['configuracoes'] })
    assert.deepEqual(chamadas[1], { metodo: 'select', args: [COLUNAS_DAS_CONFIGURACOES] })
    assert.deepEqual(chamadas[2], { metodo: 'eq', args: ['id', 1] })
  })

  it('salva só os campos permitidos nas configurações', async () => {
    const { cliente, chamadas } = clienteFalso({ data: CONFIGURACOES_PADRAO, error: null })
    await criarApiReal(cliente).salvarConfiguracoes({
      email_avisos: 'a@b.com',
      // @ts-expect-error campos que o painel nunca altera
      whatsapp_escritorio: '5500000000000',
      id: 2,
    })
    const update = chamadas.find((c) => c.metodo === 'update')
    assert.deepEqual(update?.args[0], { email_avisos: 'a@b.com' })
    assert.deepEqual(chamadas.find((c) => c.metodo === 'eq')?.args, ['id', 1])
  })

  it('mudancasPermitidas descarta o que não é editável', () => {
    assert.deepEqual(mudancasPermitidas({ janela_dias: 10, zoom_link_padrao: null }), {
      janela_dias: 10,
      zoom_link_padrao: null,
    })
  })

  it('lê as faixas normalizando a hora do Postgres', async () => {
    const { cliente, chamadas } = clienteFalso({
      data: [
        { id: 'x', dia_semana: 1, hora_inicio: '19:00:00', hora_fim: '22:00:00' },
        { lixo: true },
      ],
      error: null,
    })
    const faixas = await criarApiReal(cliente).listarDisponibilidade()
    assert.deepEqual(faixas, [{ id: 'x', dia_semana: 1, hora_inicio: '19:00', hora_fim: '22:00' }])
    assert.deepEqual(chamadas[0], { metodo: 'from', args: ['disponibilidade'] })
  })

  it('salva a semana: cria, depois altera, depois remove, e devolve a lista nova', async () => {
    const { cliente, chamadas } = clienteFalso({ data: [], error: null })
    await criarApiReal(cliente).salvarDisponibilidade({
      criar: [{ dia_semana: 4, hora_inicio: '19:00', hora_fim: '21:00' }],
      atualizar: [{ id: 'a', dia_semana: 1, hora_inicio: '18:00', hora_fim: '22:00' }],
      remover: ['b', 'c'],
    })
    const metodos = chamadas.map((c) => c.metodo)
    assert.ok(metodos.indexOf('insert') < metodos.indexOf('update'))
    assert.ok(metodos.indexOf('update') < metodos.indexOf('delete'))
    assert.deepEqual(chamadas.find((c) => c.metodo === 'insert')?.args[0], [
      { dia_semana: 4, hora_inicio: '19:00', hora_fim: '21:00' },
    ])
    assert.deepEqual(chamadas.find((c) => c.metodo === 'in')?.args, ['id', ['b', 'c']])
    assert.deepEqual(chamadas.find((c) => c.metodo === 'update')?.args[0], {
      dia_semana: 1,
      hora_inicio: '18:00',
      hora_fim: '22:00',
    })
  })

  it('sem mudanças não escreve nada, só relê', async () => {
    const { cliente, chamadas } = clienteFalso({ data: [], error: null })
    await criarApiReal(cliente).salvarDisponibilidade({ criar: [], atualizar: [], remover: [] })
    assert.deepEqual(
      chamadas.map((c) => c.metodo).filter((m) => ['insert', 'update', 'delete'].includes(m)),
      [],
    )
  })

  it('lista os bloqueios dos últimos 90 dias em diante, na ordem do início', async () => {
    const { cliente, chamadas } = clienteFalso({
      data: [
        {
          id: 'b',
          inicio: '2026-11-26T22:00:00Z',
          fim: '2026-11-27T01:00:00Z',
          motivo: '',
          criado_em: null,
        },
      ],
      error: null,
    })
    const lista = await criarApiReal(cliente, () => AGORA).listarBloqueios()
    assert.equal(lista[0]?.motivo, null)
    assert.deepEqual(chamadas.find((c) => c.metodo === 'gte')?.args, [
      'fim',
      '2026-08-27T15:00:00.000Z',
    ])
    assert.deepEqual(chamadas.find((c) => c.metodo === 'order')?.args, [
      'inicio',
      { ascending: true },
    ])
  })

  it('cria um bloqueio só com início, fim e motivo', async () => {
    const { cliente, chamadas } = clienteFalso({
      data: { id: 'n', inicio: 'a', fim: 'b', motivo: 'Folga', criado_em: 'c' },
      error: null,
    })
    const criado = await criarApiReal(cliente).criarBloqueio({
      inicio: '2026-11-26T22:00:00Z',
      fim: '2026-11-27T01:00:00Z',
      motivo: 'Folga',
    })
    assert.equal(criado.id, 'n')
    assert.deepEqual(chamadas.find((c) => c.metodo === 'insert')?.args[0], {
      inicio: '2026-11-26T22:00:00Z',
      fim: '2026-11-27T01:00:00Z',
      motivo: 'Folga',
    })
    assert.deepEqual(chamadas.find((c) => c.metodo === 'select')?.args, [COLUNAS_DOS_BLOQUEIOS])
  })

  it('remover um bloqueio que não existe mais dá erro claro', async () => {
    const { cliente } = clienteFalso({ data: [], error: null })
    await assert.rejects(
      () => criarApiReal(cliente).removerBloqueio('x'),
      (e: unknown) => e instanceof ErroApiAgenda && e.codigo === 'nao_encontrado',
    )
    const { cliente: ok, chamadas } = clienteFalso({ data: [{ id: 'x' }], error: null })
    await criarApiReal(ok).removerBloqueio('x')
    assert.deepEqual(chamadas.find((c) => c.metodo === 'eq')?.args, ['id', 'x'])
  })

  it('lê os formatos com o valor em centavos, mesmo quando o numeric chega como texto', async () => {
    const { cliente, chamadas } = clienteFalso({
      data: [
        {
          encontros: 1,
          nome: 'Mentoria individual',
          valor: '150.00',
          destaque: false,
          ativo: true,
        },
        { encontros: 4, nome: 'Pacote de mentoria', valor: 500, destaque: true, ativo: true },
        { encontros: 9, nome: '', valor: 1 },
        { encontros: 3, nome: 'Sem valor', valor: 'abc' },
      ],
      error: null,
    })
    const formatos = await criarApiReal(cliente).listarFormatos()
    assert.deepEqual(
      formatos.map((f) => [f.encontros, f.valor_centavos, f.destaque]),
      [
        [1, 15000, false],
        [4, 50000, true],
      ],
    )
    assert.deepEqual(chamadas.find((c) => c.metodo === 'order')?.args, [
      'ordem',
      { ascending: true },
    ])
    assert.equal(lerFormato({ encontros: 2, nome: 'x', valor: 270.1 })?.valor_centavos, 27010)
  })

  it('salva o valor de cada formato alterado em reais, só na linha do formato', async () => {
    const { cliente, chamadas } = clienteFalso({
      data: [
        { encontros: 2, nome: 'Treinamento específico', valor: 280, destaque: false, ativo: true },
      ],
      error: null,
    })
    await criarApiReal(cliente).salvarFormatos([{ encontros: 2, valor_centavos: 28000 }])
    assert.deepEqual(chamadas.find((c) => c.metodo === 'update')?.args[0], { valor: 280 })
    assert.deepEqual(chamadas.find((c) => c.metodo === 'eq')?.args, ['encontros', 2])
  })

  it('formato que não foi alterado no banco (RLS ou removido) dá erro claro', async () => {
    const { cliente } = clienteFalso({ data: [], error: null })
    await assert.rejects(
      () => criarApiReal(cliente).salvarFormatos([{ encontros: 2, valor_centavos: 28000 }]),
      (e: unknown) => e instanceof ErroApiAgenda && e.codigo === 'nao_encontrado',
    )
  })

  it('busca só encontros que ocupam a agenda e ainda não terminaram', async () => {
    const { cliente, chamadas } = clienteFalso({
      data: [
        { inicio: '2026-11-26T22:00:00Z', fim: '2026-11-26T23:30:00Z', status: 'agendado' },
        {},
      ],
      error: null,
    })
    const r = await criarApiReal(cliente, () => AGORA).listarEncontrosOcupados()
    assert.equal(r.length, 1)
    assert.deepEqual(chamadas.find((c) => c.metodo === 'in')?.args, [
      'status',
      ['agendado', 'realizado'],
    ])
    assert.deepEqual(chamadas.find((c) => c.metodo === 'gte')?.args, [
      'fim',
      '2026-11-24T15:00:00.000Z',
    ])
  })

  it('traduz erros do banco para mensagens em português, sem repassar o texto técnico', async () => {
    const permissao = clienteFalso({
      data: null,
      error: { message: 'new row violates row-level security policy', code: '42501' },
    })
    await assert.rejects(
      () => criarApiReal(permissao.cliente).listarDisponibilidade(),
      (e: unknown) =>
        e instanceof ErroApiAgenda && e.codigo === 'permissao' && !/row-level/.test(e.message),
    )
    assert.equal(traduzirErro({ message: 'x', code: '23514' }).codigo, 'valor_recusado')
    assert.equal(traduzirErro({ message: 'TypeError: Failed to fetch' }).codigo, 'sem_conexao')
    assert.equal(traduzirErro({ message: 'boom', code: 'XX000' }).codigo, 'desconhecido')
    const caiu = {
      from() {
        throw new Error('rede caiu')
      },
    } as unknown as ClienteDaAgenda
    await assert.rejects(
      () => criarApiReal(caiu).listarBloqueios(),
      (e: unknown) => e instanceof Error && e.name === 'ErroApiAgenda',
    )
  })

  it('descarta linhas incompletas e usa o padrão do pacote nos campos que faltam', () => {
    assert.equal(lerFaixa({ id: 'x' }), null)
    assert.equal(lerBloqueio({ id: 'x', inicio: 'a' }), null)
    assert.equal(lerConfiguracoes(null), null)
    const c = lerConfiguracoes({})
    assert.equal(c?.duracao_minutos, 90)
    assert.equal(c?.email_avisos, 'escritoriogescomp@gmail.com')
    assert.equal(c?.whatsapp_escritorio, '5579988771430')
  })
})

describe('API simulada da agenda', () => {
  const nova = (op: Parameters<typeof criarApiSimulada>[0] = {}) =>
    criarApiSimulada({ atrasoMs: 0, agora: () => AGORA, ...op })

  it('começa com o exemplo do pacote: segunda a sexta, 19h às 22h, e os valores padrão', async () => {
    const api = nova()
    const faixas = await api.listarDisponibilidade()
    assert.equal(faixas.length, 5)
    assert.ok(faixas.every((f) => f.hora_inicio === '19:00' && f.hora_fim === '22:00'))
    const config = await api.lerConfiguracoes()
    assert.deepEqual({ ...config, atualizado_em: null }, CONFIGURACOES_PADRAO)
  })

  it('mudar a disponibilidade muda o resultado de horariosLivres (critério da T14)', async () => {
    const api = nova()
    const config = await api.lerConfiguracoes()
    const calcular = async () =>
      horariosLivres({
        agora: AGORA,
        disponibilidade: await api.listarDisponibilidade(),
        bloqueios: await api.listarBloqueios(),
        encontros: await api.listarEncontrosOcupados(),
        regras: config,
      })
    const antes = await calcular()
    const faixas = await api.listarDisponibilidade()
    const sexta = faixas.find((f) => f.dia_semana === 5)!
    assert.ok(antes.some((h) => h.inicio.toISOString() === '2026-11-27T22:00:00.000Z'))
    await api.salvarDisponibilidade({ criar: [], atualizar: [], remover: [sexta.id] })
    const depois = await calcular()
    assert.ok(depois.length < antes.length)
    assert.ok(!depois.some((h) => h.inicio.toISOString() === '2026-11-27T22:00:00.000Z'))
  })

  it('um bloqueio criado some com os horários do período; removido, voltam', async () => {
    const api = nova()
    const config = await api.lerConfiguracoes()
    const sem = await api.listarBloqueios()
    const calcular = async () =>
      horariosLivres({
        agora: AGORA,
        disponibilidade: await api.listarDisponibilidade(),
        bloqueios: await api.listarBloqueios(),
        encontros: [],
        regras: config,
      }).map((h) => h.inicio.toISOString())
    assert.ok(sem.length >= 1)
    const base = await calcular()
    // Sexta 27/11 das 18:00 às 23:00 locais.
    const criado = await api.criarBloqueio({
      inicio: '2026-11-27T21:00:00Z',
      fim: '2026-11-28T02:00:00Z',
      motivo: 'Teste',
    })
    const comBloqueio = await calcular()
    assert.ok(base.includes('2026-11-27T22:00:00.000Z'))
    assert.ok(!comBloqueio.includes('2026-11-27T22:00:00.000Z'))
    await api.removerBloqueio(criado.id)
    assert.ok((await calcular()).includes('2026-11-27T22:00:00.000Z'))
  })

  it('salva configurações e as devolve na leitura seguinte', async () => {
    const api = nova()
    const salvo = await api.salvarConfiguracoes({
      whatsapp_mentorias: '5579911112222',
      janela_dias: 14,
    })
    assert.equal(salvo.whatsapp_mentorias, '5579911112222')
    const lido = await api.lerConfiguracoes()
    assert.equal(lido.janela_dias, 14)
    assert.equal(lido.whatsapp_escritorio, '5579988771430')
  })

  it('formatos simulados: começam com o encarte e guardam o novo valor', async () => {
    const api = nova()
    const antes = await api.listarFormatos()
    assert.deepEqual(
      antes.map((f) => [f.encontros, f.valor_centavos]),
      [
        [1, 15000],
        [2, 27000],
        [4, 50000],
      ],
    )
    const depois = await api.salvarFormatos([{ encontros: 2, valor_centavos: 29000 }])
    assert.equal(depois.find((f) => f.encontros === 2)?.valor_centavos, 29000)
    assert.equal((await api.listarFormatos()).find((f) => f.encontros === 1)?.valor_centavos, 15000)
    await assert.rejects(
      () => api.salvarFormatos([{ encontros: 3, valor_centavos: 100 }]),
      (e: unknown) => e instanceof ErroApiAgenda && e.codigo === 'nao_encontrado',
    )
  })

  it('cria, altera e remove faixas', async () => {
    const api = nova()
    const lista = await api.salvarDisponibilidade({
      criar: [{ dia_semana: 6, hora_inicio: '09:00', hora_fim: '12:00' }],
      atualizar: [{ id: 'sim-faixa-1', dia_semana: 1, hora_inicio: '18:00', hora_fim: '21:00' }],
      remover: ['sim-faixa-2'],
    })
    assert.equal(lista.length, 5)
    assert.ok(lista.some((f) => f.dia_semana === 6 && f.hora_inicio === '09:00'))
    assert.equal(lista.find((f) => f.id === 'sim-faixa-1')?.hora_inicio, '18:00')
    assert.equal(
      lista.find((f) => f.id === 'sim-faixa-2'),
      undefined,
    )
  })

  it('o motivo [falhar] faz a criação do bloqueio falhar, e remover o que não existe também', async () => {
    const api = nova()
    await assert.rejects(
      () => api.criarBloqueio({ inicio: 'a', fim: 'b', motivo: `x ${MARCA_DE_FALHA_SIMULADA}` }),
      (e: unknown) => e instanceof ErroApiAgenda,
    )
    await assert.rejects(
      () => api.removerBloqueio('nao-existe'),
      (e: unknown) => e instanceof ErroApiAgenda && e.codigo === 'nao_encontrado',
    )
  })

  it('modos vazio e erro', async () => {
    const vazio = nova({ vazio: true })
    assert.deepEqual(await vazio.listarDisponibilidade(), [])
    assert.deepEqual(await vazio.listarBloqueios(), [])
    const erro = nova({ falharAoCarregar: true })
    await assert.rejects(() => erro.listarDisponibilidade(), ErroApiAgenda)
    await assert.rejects(() => erro.lerConfiguracoes(), ErroApiAgenda)
  })

  it('os dados fictícios têm um bloqueio passado, um futuro e encontros à frente', () => {
    const d = gerarDadosSimulados(AGORA)
    const fins = d.bloqueios.map((b) => new Date(b.fim).getTime())
    assert.ok(fins.some((f) => f < AGORA.getTime()))
    assert.ok(fins.some((f) => f > AGORA.getTime()))
    assert.ok(d.encontros.every((e) => new Date(e.inicio).getTime() > AGORA.getTime()))
  })
})
