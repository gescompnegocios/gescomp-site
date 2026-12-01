/**
 * Testes do link de cadastro no painel: regras do formulário, leitura das respostas, API real (cliente
 * falso, sem rede) e API simulada. A paridade com o servidor fica em
 * `supabase/functions/convite-gerar/convite-gerar.test.ts`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ErroApiInteressados } from './api.ts'
import { COLUNAS_DOS_CONVITES, criarApiReal, type ClienteDeLeads } from './api-real.ts'
import { criarApiSimulada, SITE_DA_SIMULACAO } from './api-simulada.ts'
import { fabricarLead } from './apoio-de-teste.ts'
import {
  ENCONTROS_VALIDOS,
  formatarReais,
  formularioAPartirDoConvite,
  formularioInicial,
  lerConviteDoLead,
  lerConviteGerado,
  lerResultadoDoCancelamento,
  mascararValor,
  mensagemDoErroDaFuncao,
  montarPedidoDeConvite,
  situacaoDoConvite,
  temaDoConvite,
  textoDoLembrete,
  trocarFormato,
  validarFormulario,
  valorPadraoDoFormato,
  type ConviteDoLead,
} from './convite.ts'

const AGORA = new Date('2026-11-25T15:00:00Z')
const HOJE = '2026-11-25'
const LEAD = fabricarLead()

const CONVITE: ConviteDoLead = {
  id: 'c1',
  status: 'ativo',
  expira_em: '2026-12-02T15:00:00.000Z',
  criado_em: '2026-11-25T15:00:00.000Z',
  tema_slug: 'simples-nacional',
  tema_outro: null,
  encontros_total: 2,
  valor_centavos: 25000,
  forma_pagamento: 'Pix',
  pago_em: '2026-11-24',
}

describe('formulário do link de cadastro', () => {
  it('começa com o tema do funil, 1 encontro, valor do encarte, InfinitePay e a data de hoje (Brasília)', () => {
    const f = formularioInicial(LEAD, AGORA)
    assert.equal(f.temaId, 'mei-na-pratica')
    assert.equal(f.encontros, 1)
    assert.equal(f.valorCentavos, 15000)
    assert.equal(f.formaDePagamento, 'InfinitePay')
    assert.equal(f.pagoEm, HOJE)
    assert.deepEqual(validarFormulario(f, HOJE), {})
    // 01h30 em UTC ainda é "ontem" em Brasília
    assert.equal(formularioInicial(LEAD, new Date('2026-11-26T01:30:00Z')).pagoEm, HOJE)
  })

  it('ficha com tema livre ou sem tema vira "outro assunto" com o texto da ficha', () => {
    const livre = formularioInicial(
      fabricarLead({ tema_slug: null, tema_outro: 'Reforma tributária' }),
      AGORA,
    )
    assert.equal(livre.temaId, 'outro')
    assert.equal(livre.temaOutro, 'Reforma tributária')
    assert.ok(validarFormulario({ ...livre, temaOutro: '' }, HOJE).temaOutro)
    const desconhecido = formularioInicial(
      fabricarLead({ tema_slug: 'nao-existe', tema_outro: null }),
      AGORA,
    )
    assert.equal(desconhecido.temaId, 'outro')
  })

  it('o valor acompanha o formato até a Gabriela editar à mão', () => {
    let f = formularioInicial(LEAD, AGORA)
    f = trocarFormato(f, 2)
    assert.equal(f.valorCentavos, 27000)
    f = trocarFormato(f, 4)
    assert.equal(f.valorCentavos, 50000)
    f = { ...f, valorCentavos: 45000 } // editado à mão
    f = trocarFormato(f, 1)
    assert.equal(f.valorCentavos, 45000)
    assert.equal(f.encontros, 1)
    assert.deepEqual([...ENCONTROS_VALIDOS], [1, 2, 4])
    assert.equal(valorPadraoDoFormato(3), 0)
  })

  it('máscara de valor: dígitos entram pela direita, lixo some e o teto é R$ 10.000,00', () => {
    assert.deepEqual(mascararValor('15000'), { centavos: 15000, texto: 'R$ 150,00' })
    assert.equal(mascararValor('1').centavos, 1)
    assert.equal(mascararValor('abc').centavos, 0)
    assert.equal(mascararValor('R$ 270,50').centavos, 27050)
    assert.equal(mascararValor('99999999').centavos, 1_000_000)
    assert.equal(mascararValor('0001').centavos, 1)
    assert.equal(formatarReais(Number.NaN), 'R$ 0,00')
    assert.equal(formatarReais(27050), 'R$ 270,50')
  })

  it('o formulário recusa o que o servidor recusa', () => {
    const base = formularioInicial(LEAD, AGORA)
    const ruins = [
      { encontros: 3 },
      { valorCentavos: -1 },
      { valorCentavos: 1_000_001 },
      { valorCentavos: 1.5 },
      { pagoEm: '2026-11-26' },
      { pagoEm: '2026-02-31' },
      { pagoEm: '2025-11-23' },
      { formaDePagamento: 'x'.repeat(61) },
      { observacao: 'x'.repeat(501) },
      { temaId: 'tema-inventado' },
    ]
    for (const r of ruins) {
      assert.notDeepEqual(validarFormulario({ ...base, ...r }, HOJE), {}, JSON.stringify(r))
    }
    assert.deepEqual(
      validarFormulario({ ...base, valorCentavos: 0, pagoEm: '2025-11-24' }, HOJE),
      {},
    )
  })

  it('o pedido leva só os campos do servidor, com textos limpos e valor em centavos', () => {
    const f = {
      ...formularioInicial(fabricarLead({ tema_slug: null, tema_outro: 'x' }), AGORA),
      temaId: 'outro',
      temaOutro: '  Reforma \n tributária ',
      formaDePagamento: '   ',
      observacao: '   ',
      valorCentavos: 27050,
    }
    assert.deepEqual(montarPedidoDeConvite(LEAD.id, f), {
      acao: 'gerar',
      lead_id: LEAD.id,
      tema_id: 'outro',
      tema_outro: 'Reforma tributária',
      encontros: 1,
      valor_centavos: 27050,
      forma_pagamento: 'InfinitePay',
      pago_em: HOJE,
      observacao: null,
    })
    const catalogo = montarPedidoDeConvite(LEAD.id, formularioInicial(LEAD, AGORA))
    assert.equal(catalogo.tema_outro, null)
    assert.ok(!('token' in catalogo))
  })

  it('"gerar novo link" já vem com o que foi combinado no link anterior', () => {
    const f = formularioAPartirDoConvite(CONVITE, LEAD, AGORA)
    assert.equal(f.temaId, 'simples-nacional')
    assert.equal(f.encontros, 2)
    assert.equal(f.valorCentavos, 25000)
    assert.equal(f.formaDePagamento, 'Pix')
    assert.equal(f.pagoEm, '2026-11-24')
    assert.deepEqual(validarFormulario(f, HOJE), {})
    const outro = formularioAPartirDoConvite(
      { ...CONVITE, tema_slug: null, tema_outro: 'Folha', pago_em: '2030-01-01' },
      LEAD,
      AGORA,
    )
    assert.equal(outro.temaId, 'outro')
    assert.equal(outro.temaOutro, 'Folha')
    assert.equal(outro.pagoEm, HOJE, 'data futura nunca é reaproveitada')
  })
})

describe('leitura das respostas e textos', () => {
  it('lerConviteGerado exige url, validade e id; corrige lembrete e avisos estranhos', () => {
    const ok = lerConviteGerado({
      url: 'https://x.example/cadastro/abc',
      expira_em: '2026-12-02T15:00:00.000Z',
      whatsapp_url: 'https://wa.me/5579900000012?text=oi',
      convite_id: 'c1',
      lembrete: 'agendado',
      avisos: ['a', 3, ''],
    })
    assert.equal(ok?.lembrete, 'agendado')
    assert.deepEqual(ok?.avisos, ['a'])
    assert.equal(lerConviteGerado({ url: 'u', expira_em: 'lixo', convite_id: 'c' }), null)
    assert.equal(lerConviteGerado(null), null)
    const minimo = { url: 'u', expira_em: '2026-12-02T15:00:00Z', convite_id: 'c' }
    assert.equal(lerConviteGerado({ ...minimo, lembrete: '?' })?.lembrete, 'sem_email')
    assert.equal(lerConviteGerado(minimo)?.whatsapp_url, null)
    assert.equal(ok?.whatsapp_url, 'https://wa.me/5579900000012?text=oi')
    for (const ruim of ['javascript:alert(1)', 'https://golpe.test/55', 'http://wa.me/55']) {
      assert.equal(lerConviteGerado({ ...minimo, whatsapp_url: ruim })?.whatsapp_url, null, ruim)
    }
  })

  it('lerResultadoDoCancelamento', () => {
    assert.deepEqual(lerResultadoDoCancelamento({ cancelados: 1, avisos: [] }), {
      cancelados: 1,
      avisos: [],
    })
    assert.equal(lerResultadoDoCancelamento({ cancelados: -1 }), null)
    assert.equal(lerResultadoDoCancelamento({ cancelados: '1' }), null)
  })

  it('lerConviteDoLead converte reais (número ou texto) em centavos sem erro de ponto flutuante', () => {
    const linha = { ...CONVITE, valor: 270.5 }
    assert.equal(lerConviteDoLead(linha)?.valor_centavos, 27050)
    assert.equal(lerConviteDoLead({ ...linha, valor: '499.99' })?.valor_centavos, 49999)
    assert.equal(lerConviteDoLead({ ...linha, valor: 0.29 })?.valor_centavos, 29)
    assert.equal(lerConviteDoLead({ id: 'x' }), null)
    const comHash = lerConviteDoLead({ ...linha, token_hash: 'zzz' })
    assert.ok(comHash)
    assert.ok(!('token_hash' in comHash), 'o hash nunca chega à tela')
  })

  it('erro da função: 401/403 permissão; 400/404/409 mostram a frase do servidor; o resto é genérico', () => {
    assert.equal(mensagemDoErroDaFuncao(403, { erro: 'Sem permissão.' }).tipo, 'permissao')
    assert.equal(mensagemDoErroDaFuncao(401, null).tipo, 'permissao')
    assert.deepEqual(mensagemDoErroDaFuncao(409, { erro: 'Já cadastrado.' }), {
      tipo: 'recusado',
      mensagem: 'Já cadastrado.',
    })
    assert.equal(mensagemDoErroDaFuncao(400, { erro: 'x'.repeat(400) }).mensagem, null)
    assert.equal(mensagemDoErroDaFuncao(500, { erro: 'detalhe técnico' }).mensagem, null)
    assert.equal(mensagemDoErroDaFuncao(500, null).tipo, 'desconhecido')
  })

  it('validade, tema e lembrete em português', () => {
    assert.equal(situacaoDoConvite(CONVITE, AGORA), 'ativo')
    assert.equal(situacaoDoConvite(CONVITE, new Date('2026-12-02T15:00:00Z')), 'expirado')
    assert.equal(situacaoDoConvite({ expira_em: 'lixo' }, AGORA), 'expirado')
    assert.equal(temaDoConvite(CONVITE), 'Simples Nacional')
    assert.equal(temaDoConvite({ tema_slug: null, tema_outro: 'Folha' }), 'Outro assunto: Folha')
    assert.equal(temaDoConvite({ tema_slug: null, tema_outro: null }), 'Outro assunto')
    for (const s of ['agendado', 'sem_email', 'expira_antes', 'falhou'] as const) {
      assert.ok(textoDoLembrete(s).length > 10)
    }
    assert.match(textoDoLembrete('agendado'), /48 horas/)
  })
})

type Chamada = { metodo: string; args: unknown[] }
type RespostaDaFuncao = { data: unknown; error: unknown }

function clienteFalso(opcoes: {
  linhas?: unknown
  invocar?: (nome: string, body: object) => RespostaDaFuncao | Error
}) {
  const chamadas: Chamada[] = []
  const consulta: Record<string, unknown> = {}
  for (const metodo of ['select', 'update', 'eq', 'order', 'limit']) {
    consulta[metodo] = (...args: unknown[]) => (chamadas.push({ metodo, args }), consulta)
  }
  consulta.then = (ok: (r: unknown) => unknown) =>
    Promise.resolve({ data: opcoes.linhas ?? [], error: null }).then(ok)
  const cliente = {
    from: (tabela: string) => (chamadas.push({ metodo: 'from', args: [tabela] }), consulta),
    functions: {
      invoke: async (nome: string, o: { body: object }) => {
        chamadas.push({ metodo: 'invoke', args: [nome, o.body] })
        const r = opcoes.invocar?.(nome, o.body) ?? { data: null, error: null }
        if (r instanceof Error) throw r
        return r
      },
    },
  } as unknown as ClienteDeLeads
  return { cliente, chamadas }
}

const erroHttp = (status: number, corpo: unknown): RespostaDaFuncao => ({
  data: null,
  error: { name: 'FunctionsHttpError', context: { status, json: async () => corpo } },
})

describe('API real do link de cadastro (cliente falso)', () => {
  const pedido = montarPedidoDeConvite(LEAD.id, formularioInicial(LEAD, AGORA))
  const resposta = {
    url: `https://ensina.example/cadastro/${'A'.repeat(43)}`,
    expira_em: '2026-12-02T15:00:00.000Z',
    whatsapp_url: 'https://wa.me/5579900000012?text=oi',
    convite_id: 'c1',
    lembrete: 'agendado',
    avisos: [],
  }

  it('gera chamando SÓ a função convite-gerar (sem gravar convites pelo navegador)', async () => {
    const { cliente, chamadas } = clienteFalso({ invocar: () => ({ data: resposta, error: null }) })
    const gerado = await criarApiReal(cliente).gerarConvite(pedido)
    assert.equal(gerado.url, resposta.url)
    const invocacao = chamadas.find((c) => c.metodo === 'invoke')
    assert.equal(invocacao?.args[0], 'convite-gerar')
    assert.deepEqual(invocacao?.args[1], pedido)
    assert.equal(
      chamadas.some((c) => c.metodo === 'from'),
      false,
    )
    assert.equal(
      chamadas.some((c) => c.metodo === 'update'),
      false,
    )
  })

  it('cancela pela mesma função, com a ação "cancelar"', async () => {
    const { cliente, chamadas } = clienteFalso({
      invocar: () => ({ data: { cancelados: 1, avisos: [] }, error: null }),
    })
    const r = await criarApiReal(cliente).cancelarConvite(LEAD.id)
    assert.equal(r.cancelados, 1)
    assert.deepEqual(chamadas.find((c) => c.metodo === 'invoke')?.args, [
      'convite-gerar',
      { acao: 'cancelar', lead_id: LEAD.id },
    ])
  })

  it('403 vira erro de permissão; 409 mostra a frase do servidor; 500 e rede caída ficam genéricos', async () => {
    const tentar = async (r: RespostaDaFuncao | Error) => {
      const { cliente } = clienteFalso({ invocar: () => r })
      try {
        await criarApiReal(cliente).gerarConvite(pedido)
      } catch (e) {
        return e as ErroApiInteressados
      }
      throw new Error('deveria falhar')
    }
    const negado = await tentar(erroHttp(403, { erro: 'Você não tem permissão para esta ação.' }))
    assert.equal(negado.codigo, 'permissao')
    assert.doesNotMatch(negado.message, /Edge|JWT/)
    const jaCadastrado = await tentar(
      erroHttp(409, { erro: 'Este interessado já concluiu o cadastro.' }),
    )
    assert.equal(jaCadastrado.codigo, 'recusado')
    assert.match(jaCadastrado.message, /já concluiu/)
    const interno = await tentar(erroHttp(500, { erro: 'relation "convites" does not exist' }))
    assert.equal(interno.codigo, 'desconhecido')
    assert.doesNotMatch(interno.message, /relation/)
    assert.equal((await tentar(new Error('Failed to fetch'))).codigo, 'sem_conexao')
    const semResposta = await tentar({ data: null, error: { name: 'FunctionsFetchError' } })
    assert.equal(semResposta.codigo, 'sem_conexao')
  })

  it('resposta que não parece a esperada vira erro genérico', async () => {
    const { cliente } = clienteFalso({ invocar: () => ({ data: { url: 1 }, error: null }) })
    await assert.rejects(criarApiReal(cliente).gerarConvite(pedido), /Não foi possível concluir/)
  })

  it('lê o convite ativo só com colunas seguras (sem token_hash, observação nem criado_por)', async () => {
    const { cliente, chamadas } = clienteFalso({ linhas: [{ ...CONVITE, valor: 250 }] })
    const c = await criarApiReal(cliente).conviteAtivo(LEAD.id)
    assert.equal(c?.valor_centavos, 25000)
    assert.doesNotMatch(COLUNAS_DOS_CONVITES, /token|observacao|criado_por|aluno_id/)
    assert.deepEqual(chamadas.find((x) => x.metodo === 'from')?.args, ['convites'])
    assert.deepEqual(
      chamadas.filter((x) => x.metodo === 'eq').map((x) => x.args),
      [
        ['lead_id', LEAD.id],
        ['status', 'ativo'],
      ],
    )
    const vazio = clienteFalso({ linhas: [] })
    assert.equal(await criarApiReal(vazio.cliente).conviteAtivo(LEAD.id), null)
  })
})

describe('API simulada do link de cadastro', () => {
  const nova = () => criarApiSimulada({ atrasoMs: 0, agora: () => AGORA })
  const pedidoDe = (id: string, extra: object = {}) => ({
    ...montarPedidoDeConvite(id, formularioInicial(LEAD, AGORA)),
    ...extra,
  })

  async function umLeadComEmail(api: ReturnType<typeof nova>) {
    const lead = (await api.listar()).find((l) => l.email && l.status !== 'cadastrado')
    assert.ok(lead)
    return lead
  }

  it('gera link com token de 43 caracteres, muda a ficha e deixa o convite ativo sem o token', async () => {
    const api = nova()
    const lead = await umLeadComEmail(api)
    const gerado = await api.gerarConvite(pedidoDe(lead.id))
    assert.match(gerado.url, new RegExp(`^${SITE_DA_SIMULACAO}/cadastro/[A-Za-z0-9_-]{43}$`))
    assert.equal(gerado.expira_em, '2026-12-02T15:00:00.000Z')
    assert.equal(gerado.lembrete, 'agendado')
    assert.match(gerado.whatsapp_url ?? '', /^https:\/\/wa\.me\/55/)
    assert.equal((await api.listar()).find((l) => l.id === lead.id)?.status, 'convite_enviado')
    const ativo = await api.conviteAtivo(lead.id)
    assert.equal(ativo?.encontros_total, 1)
    assert.ok(!JSON.stringify(ativo).includes(gerado.url.split('/').pop() ?? 'x'))
  })

  it('gerar de novo invalida o anterior (só um ativo) e sorteia outro token', async () => {
    const api = nova()
    const lead = await umLeadComEmail(api)
    const a = await api.gerarConvite(pedidoDe(lead.id))
    const antigo = await api.conviteAtivo(lead.id)
    const b = await api.gerarConvite(pedidoDe(lead.id, { encontros: 2, valor_centavos: 27000 }))
    assert.notEqual(a.url, b.url)
    const ativo = await api.conviteAtivo(lead.id)
    assert.notEqual(ativo?.id, antigo?.id)
    assert.equal(ativo?.encontros_total, 2)
  })

  it('cancelar devolve a ficha para "em conversa" e some com o convite ativo', async () => {
    const api = nova()
    const lead = await umLeadComEmail(api)
    await api.gerarConvite(pedidoDe(lead.id))
    const r = await api.cancelarConvite(lead.id)
    assert.equal(r.cancelados, 1)
    assert.equal(await api.conviteAtivo(lead.id), null)
    assert.equal((await api.listar()).find((l) => l.id === lead.id)?.status, 'em_conversa')
    assert.equal((await api.cancelarConvite(lead.id)).cancelados, 0)
  })

  it('ficha já cadastrada é recusada com a frase do servidor; ficha inexistente também', async () => {
    const api = nova()
    const cadastrado = (await api.listar()).find((l) => l.status === 'cadastrado')
    assert.ok(cadastrado)
    await assert.rejects(api.gerarConvite(pedidoDe(cadastrado.id)), /já concluiu o cadastro/)
    await assert.rejects(api.gerarConvite(pedidoDe('nao-existe')), ErroApiInteressados)
  })

  it('sem e-mail não há lembrete; a marca [falhar] simula erro', async () => {
    const api = nova()
    const semEmail = (await api.listar()).find((l) => !l.email && l.status !== 'cadastrado')
    assert.ok(semEmail)
    assert.equal((await api.gerarConvite(pedidoDe(semEmail.id))).lembrete, 'sem_email')
    await assert.rejects(
      api.gerarConvite(pedidoDe(semEmail.id, { observacao: 'x [falhar]' })),
      ErroApiInteressados,
    )
  })
})
