/** Testes da API real (com cliente falso) e da API simulada. Sem rede e sem Supabase. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { QueryClient } from '@tanstack/react-query'
import { ErroApiInteressados, mudancasPermitidas } from './api.ts'
import { COLUNAS_DOS_LEADS, criarApiReal, lerLead, type ClienteDeLeads } from './api-real.ts'
import { MARCA_DE_FALHA_SIMULADA, criarApiSimulada } from './api-simulada.ts'
import { fabricarLead } from './apoio-de-teste.ts'
import {
  CHAVE_DOS_INTERESSADOS,
  MudancaNaoPermitida,
  aplicarMudancas,
  criarOpcoesDeAtualizacao,
  type PedidoDeAtualizacao,
} from './atualizacao.ts'
import { gerarLeadsSimulados } from './dados-simulados.ts'
import type { Lead } from './tipos.ts'

type Chamada = { metodo: string; args: unknown[] }

function clienteFalso(resposta: {
  data: unknown
  error: { message: string; code?: string } | null
}) {
  const chamadas: Chamada[] = []
  const consulta: Record<string, unknown> = {}
  for (const metodo of ['select', 'update', 'eq', 'order', 'limit']) {
    consulta[metodo] = (...args: unknown[]) => {
      chamadas.push({ metodo, args })
      return consulta
    }
  }
  consulta.single = () => {
    chamadas.push({ metodo: 'single', args: [] })
    return Promise.resolve(resposta)
  }
  consulta.then = (ok: (r: typeof resposta) => unknown) => Promise.resolve(resposta).then(ok)
  const cliente = {
    from(tabela: string) {
      chamadas.push({ metodo: 'from', args: [tabela] })
      return consulta
    },
    rpc(funcao: string, args: object) {
      chamadas.push({ metodo: 'rpc', args: [funcao, args] })
      return Promise.resolve(resposta)
    },
  } as unknown as ClienteDeLeads
  return { cliente, chamadas }
}

describe('API real (cliente falso)', () => {
  it('lista da tabela leads, mais recentes primeiro, sem colunas internas', async () => {
    const linha = { ...fabricarLead(), utm: { utm_source: 'x', n: 1 } }
    const { cliente, chamadas } = clienteFalso({ data: [linha, { lixo: true }], error: null })
    const leads = await criarApiReal(cliente).listar()
    assert.equal(leads.length, 1)
    assert.deepEqual(leads[0]?.utm, { utm_source: 'x' })
    assert.deepEqual(chamadas[0], { metodo: 'from', args: ['leads'] })
    assert.deepEqual(chamadas[1], { metodo: 'select', args: [COLUNAS_DOS_LEADS] })
    assert.deepEqual(chamadas[2], { metodo: 'order', args: ['criado_em', { ascending: false }] })
    assert.doesNotMatch(COLUNAS_DOS_LEADS, /ip_hash|aceite_privacidade/)
  })

  it('atualiza só o id pedido e só os campos permitidos', async () => {
    const lead = fabricarLead({ status: 'em_conversa' })
    const { cliente, chamadas } = clienteFalso({ data: lead, error: null })
    const hackeado = { status: 'em_conversa', codigo: 'GE-ZZZZ', qualificado: false } as never
    const atualizado = await criarApiReal(cliente).atualizar(lead.id, hackeado)
    assert.equal(atualizado.status, 'em_conversa')
    assert.deepEqual(chamadas.find((c) => c.metodo === 'update')?.args, [{ status: 'em_conversa' }])
    assert.deepEqual(chamadas.find((c) => c.metodo === 'eq')?.args, ['id', lead.id])
  })

  it('traduz erros do banco para português, sem repassar o texto técnico', async () => {
    const { cliente } = clienteFalso({
      data: null,
      error: { message: 'new row violates row-level security policy', code: '42501' },
    })
    await assert.rejects(criarApiReal(cliente).listar(), (e: unknown) => {
      assert.ok(e instanceof ErroApiInteressados)
      assert.equal(e.codigo, 'permissao')
      assert.doesNotMatch(e.message, /row-level|policy/)
      return true
    })
  })

  it('exclui pela função excluir_lead, só com o id, e aceita só "excluido"', async () => {
    const { cliente, chamadas } = clienteFalso({ data: 'excluido', error: null })
    await criarApiReal(cliente).excluirDefinitivamente('id-1')
    assert.deepEqual(chamadas, [{ metodo: 'rpc', args: ['excluir_lead', { p_lead_id: 'id-1' }] }])
  })

  it('exclusão recusada traduz o motivo; erro de permissão e resposta estranha também', async () => {
    const recusa = (data: unknown) =>
      criarApiReal(clienteFalso({ data, error: null }).cliente).excluirDefinitivamente('x')
    await assert.rejects(recusa('aluno_ativo'), (e: unknown) => {
      assert.ok(e instanceof ErroApiInteressados)
      assert.equal(e.codigo, 'recusado')
      assert.match(e.message, /exclusão de conta do aluno/)
      return true
    })
    await assert.rejects(recusa('email_agendado'), /e-mail agendado/)
    await assert.rejects(recusa('algo_novo'), ErroApiInteressados)
    await assert.rejects(recusa(null), ErroApiInteressados)
    const negado = clienteFalso({ data: null, error: { message: 'Apenas o administrador', code: '42501' } })
    await assert.rejects(criarApiReal(negado.cliente).excluirDefinitivamente('x'), (e: unknown) => {
      assert.ok(e instanceof ErroApiInteressados)
      assert.equal(e.codigo, 'permissao')
      assert.match(e.message, /excluir/)
      return true
    })
  })

  it('lerLead descarta linha sem id/código/nome e corrige status desconhecido', () => {
    assert.equal(lerLead({ id: 'x' }), null)
    assert.equal(lerLead(null), null)
    assert.equal(lerLead({ ...fabricarLead(), status: 'inventado' })?.status, 'novo')
  })

  it('mudancasPermitidas descarta qualquer outro campo', () => {
    assert.deepEqual(mudancasPermitidas({ observacoes: 'a', visto_em: null, nome: 'x' } as never), {
      observacoes: 'a',
      visto_em: null,
    })
  })
})

describe('API simulada', () => {
  const agora = new Date('2026-11-21T15:00:00.000Z')
  const nova = () => criarApiSimulada({ atrasoMs: 0, agora: () => agora })

  it('lista só fichas fictícias, plausíveis e sem dado real', async () => {
    const leads = await nova().listar()
    assert.ok(leads.length >= 10)
    for (const l of leads) {
      assert.match(l.codigo, /^GE-[A-HJKMNP-Z2-9]{4}$/)
      assert.match(l.whatsapp, /^557990000\d{4}$/)
      assert.ok(l.email === null || /@example\.com$/.test(l.email))
    }
    assert.ok(leads.some((l) => l.visto_em === null))
    assert.equal(new Set(leads.map((l) => l.status)).size, 6)
  })

  it('grava e devolve a ficha atualizada (em memória)', async () => {
    const api = nova()
    const [primeira] = await api.listar()
    assert.ok(primeira)
    const depois = await api.atualizar(primeira.id, { status: 'perdido', observacoes: 'teste' })
    assert.equal(depois.status, 'perdido')
    const relida = (await api.listar()).find((l) => l.id === primeira.id)
    assert.equal(relida?.observacoes, 'teste')
  })

  it('exclui a ficha da lista (e recusa quem já se cadastrou)', async () => {
    const api = nova()
    const leads = await api.listar()
    const comum = leads.find((l) => l.status !== 'cadastrado')
    const cadastrado = leads.find((l) => l.status === 'cadastrado')
    assert.ok(comum && cadastrado)
    await api.excluirDefinitivamente(comum.id)
    const depois = await api.listar()
    assert.equal(depois.length, leads.length - 1)
    assert.ok(!depois.some((l) => l.id === comum.id))
    await assert.rejects(api.excluirDefinitivamente(cadastrado.id), ErroApiInteressados)
    await assert.rejects(api.excluirDefinitivamente(comum.id), ErroApiInteressados)
    assert.equal((await api.listar()).length, leads.length - 1)
  })

  it('a marca [falhar] faz a gravação falhar (para ver a reversão)', async () => {
    const api = nova()
    const [primeira] = await api.listar()
    await assert.rejects(
      api.atualizar(primeira?.id ?? '', { observacoes: `x ${MARCA_DE_FALHA_SIMULADA}` }),
      ErroApiInteressados,
    )
  })

  it('as datas são relativas a "agora": há ficha de hoje', () => {
    const leads = gerarLeadsSimulados(agora)
    assert.ok(leads.some((l) => agora.getTime() - Date.parse(l.criado_em) < 6 * 3_600_000))
  })
})

describe('atualização otimista (TanStack Query)', () => {
  function montar(api: { atualizar: (id: string, m: never) => Promise<Lead> }) {
    const cliente = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: Infinity } },
    })
    const a = fabricarLead({ id: 'a', codigo: 'GE-4F7K', status: 'novo', observacoes: null })
    const b = fabricarLead({ id: 'b', codigo: 'GE-9PX3', status: 'novo' })
    cliente.setQueryData<Lead[]>(CHAVE_DOS_INTERESSADOS, [a, b])
    const falhas: string[] = []
    const opcoes = criarOpcoesDeAtualizacao(
      cliente,
      () => Promise.resolve(api as never),
      (e) => falhas.push(e.message),
    )
    const executar = (pedido: PedidoDeAtualizacao) =>
      cliente.getMutationCache().build(cliente, opcoes).execute(pedido)
    const lista = () => cliente.getQueryData<Lead[]>(CHAVE_DOS_INTERESSADOS) ?? []
    return { cliente, executar, lista, falhas, a, b }
  }

  it('reflete na lista ANTES de o servidor responder', async () => {
    let liberar!: (l: Lead) => void
    const { executar, lista, a } = montar({
      atualizar: () => new Promise<Lead>((ok) => (liberar = ok)),
    })
    const pendente = executar({ id: 'a', mudancas: { status: 'em_conversa' } })
    await new Promise((ok) => setTimeout(ok, 5))
    assert.equal(lista()[0]?.status, 'em_conversa') // já mudou na tela
    liberar({ ...a, status: 'em_conversa' })
    await pendente
    assert.equal(lista()[0]?.status, 'em_conversa')
  })

  it('reverte só a ficha e os campos afetados quando o servidor falha', async () => {
    let falhar = true
    const { executar, lista, falhas } = montar({
      atualizar: (id, m: never) =>
        falhar
          ? Promise.reject(new Error('falhou de propósito'))
          : Promise.resolve({ ...fabricarLead({ id }), ...(m as object) } as Lead),
    })
    await assert.rejects(
      executar({ id: 'a', mudancas: { status: 'perdido', observacoes: 'nota' } }),
    )
    assert.equal(lista()[0]?.status, 'novo')
    assert.equal(lista()[0]?.observacoes, null)
    assert.equal(lista()[1]?.status, 'novo')
    assert.deepEqual(falhas, ['falhou de propósito'])
    falhar = false
  })

  it('uma falha não desfaz outra mudança já feita na mesma ficha (campos diferentes)', async () => {
    const pendentes: { ok: (l: Lead) => void; nok: (e: Error) => void }[] = []
    const { executar, lista } = montar({
      atualizar: () => new Promise<Lead>((ok, nok) => pendentes.push({ ok, nok })),
    })
    const p1 = executar({ id: 'a', mudancas: { status: 'em_conversa' } })
    await new Promise((ok) => setTimeout(ok, 5))
    const p2 = executar({ id: 'a', mudancas: { observacoes: 'nota' } })
    await new Promise((ok) => setTimeout(ok, 5))
    assert.equal(lista()[0]?.status, 'em_conversa')
    assert.equal(lista()[0]?.observacoes, 'nota')
    pendentes[1]?.nok(new Error('x'))
    await assert.rejects(p2)
    assert.equal(lista()[0]?.observacoes, null) // só a anotação voltou
    assert.equal(lista()[0]?.status, 'em_conversa') // o status continua
    pendentes[0]?.ok(fabricarLead({ id: 'a', status: 'em_conversa' }))
    await p1
    assert.equal(lista()[0]?.status, 'em_conversa')
  })

  it('recusa na hora uma transição que o sistema não permite, sem chamar o servidor', async () => {
    let chamou = false
    const { cliente, executar, lista } = montar({
      atualizar: () => ((chamou = true), Promise.resolve(fabricarLead())),
    })
    const [a, b] = lista()
    assert.ok(a && b)
    cliente.setQueryData<Lead[]>(CHAVE_DOS_INTERESSADOS, [{ ...a, status: 'cadastrado' }, b])
    await assert.rejects(
      executar({ id: 'a', mudancas: { status: 'perdido' } }),
      MudancaNaoPermitida,
    )
    assert.equal(chamou, false)
    assert.equal(lista()[0]?.status, 'cadastrado')
  })

  it('aplicarMudancas não altera a lista original', () => {
    const original = [fabricarLead({ id: 'a' })]
    const nova = aplicarMudancas(original, 'a', { status: 'perdido' })
    assert.equal(original[0]?.status, 'novo')
    assert.equal(nova[0]?.status, 'perdido')
  })
})
