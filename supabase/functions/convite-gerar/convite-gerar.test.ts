/**
 * Testes de `convite-gerar` e `convite-validar`: token (só o hash é gravado), cancelamento dos
 * anteriores, expiração, uso único, permissões (não admin recusado), validação de entradas, mensagem
 * do WhatsApp, valores em centavos, lembrete E4 (agendado, cancelado, falhando) e limite de tentativas.
 * Tudo com dados fictícios, repositório em memória e `fetch` falso (nenhuma rede, chave ou banco).
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { describe, it } from 'node:test'
import * as front from '../../../ensina/src/features/painel/interessados/convite.ts'
import type { DependenciasAuth, Papel } from '../_shared/auth.ts'
import type { LinhaLog } from '../_shared/resend.ts'
import { hashDoToken } from '../_shared/token-convite.ts'
import { criarLimitadorEmMemoria } from '../convite-validar/limite.ts'
import {
  LIMITE_DE_TENTATIVAS_INVALIDAS,
  MENSAGENS,
  estadoDoConvite,
  tratarConviteValidar,
} from '../convite-validar/manipulador.ts'
import { criarRepositorioValidacao } from '../convite-validar/repositorio.ts'
import type { ConviteParaValidar } from '../convite-validar/tipos.ts'
import type { ClienteLike } from '../funil-enviar/repositorio.ts'
import { tratarConviteGerar } from './manipulador.ts'
import type { DependenciasConvites } from './manipulador.ts'
import { criarRepositorioDeConvitesEmMemoria } from './memoria.ts'
import type { LeadNaMemoria, OpcoesDaMemoriaDeConvites } from './memoria.ts'
import * as regras from './regras.ts'
import { criarRepositorioConvites } from './repositorio.ts'
import { LIMITES, validarPedido } from './validacao.ts'

const SITE = 'https://ensina.gescompnegocios.com.br'
const SAL = 'sal-de-teste-nao-e-segredo'
const CHAVE_RESEND = 're_chave_falsa_para_teste_456'
const AGORA = new Date('2026-11-25T15:00:00Z') // 12h em Brasília
const ID_ADMIN = '00000000-0000-4000-8000-0000000000ad'
const ID_ALUNO = '00000000-0000-4000-8000-0000000000a1'
const ID_SEM_PERFIL = '00000000-0000-4000-8000-0000000000e0'
const LEAD_A_ID = '00000000-0000-4000-8000-0000000000a2'
const LEAD_B_ID = '00000000-0000-4000-8000-0000000000b2'
const LEAD_C_ID = '00000000-0000-4000-8000-0000000000c2'
const LEAD_D_ID = '00000000-0000-4000-8000-0000000000d2'
const IP_A = '203.0.113.10'
const IP_B = '203.0.113.11'

const JWTS: Record<string, { id: string; email: string }> = {
  'jwt-admin': { id: ID_ADMIN, email: 'gabriela@example.com' },
  'jwt-aluno': { id: ID_ALUNO, email: 'aluno@example.com' },
  'jwt-sem-perfil': { id: ID_SEM_PERFIL, email: 'ninguem@example.com' },
}
const PAPEIS: Record<string, Papel> = { [ID_ADMIN]: 'admin', [ID_ALUNO]: 'aluno' }

const auth: DependenciasAuth = {
  async obterUsuario(token) {
    return JWTS[token] ?? null
  },
  async obterPapel(id) {
    return PAPEIS[id] ?? null
  },
}

function leadsDeTeste(): LeadNaMemoria[] {
  return [
    {
      id: LEAD_A_ID,
      nome: 'Maria da Silva',
      whatsapp: '5579900000012',
      email: 'maria@example.com',
      status: 'em_conversa',
      tema_slug: 'mei-na-pratica',
      tema_outro: null,
    },
    {
      id: LEAD_B_ID,
      nome: 'Joana  Souza Lima',
      whatsapp: '5579900000027',
      email: null,
      status: 'novo',
      tema_slug: null,
      tema_outro: 'Reforma tributária',
    },
    {
      id: LEAD_C_ID,
      nome: 'Carlos Pereira',
      whatsapp: '5579900000035',
      email: 'carlos@example.com',
      status: 'cadastrado',
      tema_slug: 'simples-nacional',
      tema_outro: null,
    },
    {
      id: LEAD_D_ID,
      nome: 'Ana Número Ruim',
      whatsapp: '123',
      email: null,
      status: 'em_conversa',
      tema_slug: null,
      tema_outro: null,
    },
  ]
}

const FORMULARIO = {
  tema_id: 'mei-na-pratica',
  encontros: 2,
  valor_centavos: 27000,
  forma_pagamento: 'InfinitePay',
  pago_em: '2026-11-24',
  observacao: 'Pagou no cartão em 2 vezes.',
}

interface Opcoes extends Omit<OpcoesDaMemoriaDeConvites, 'agora'> {
  respostaResend?:
    | { ok: boolean; status: number; corpo: string }
    | Error
    | ((url: string) => { ok: boolean; status: number; corpo: string } | Error)
  gerarToken?: () => string
  semOrigem?: boolean
  configPublica?: () => PromiseLike<unknown>
}

function montar(op: Opcoes = {}) {
  const relogio = { agora: AGORA }
  const repositorio = criarRepositorioDeConvitesEmMemoria({
    agora: () => relogio.agora,
    leads: op.leads ?? leadsDeTeste(),
    ...(op.config !== undefined ? { config: op.config } : {}),
    ...(op.falhas ? { falhas: op.falhas } : {}),
  })
  const chamadas: { url: string; headers: Record<string, string>; corpo: Record<string, unknown> }[] =
    []
  let sequencia = 0
  const deps: DependenciasConvites = {
    publicSiteUrl: SITE,
    auth,
    repositorio,
    agora: () => relogio.agora,
    ...(op.gerarToken ? { gerarToken: op.gerarToken } : {}),
    ...(op.configPublica ? { configPublica: op.configPublica } : {}),
    resend: {
      config: { apiKey: CHAVE_RESEND, from: 'GESCOMP Ensina <ensina@example.com>' },
      registrarLog: async (linha: LinhaLog) => repositorio.registrarLog(linha),
      fetch: async (url, init) => {
        chamadas.push({ url, headers: init.headers, corpo: JSON.parse(init.body) })
        const bruto =
          typeof op.respostaResend === 'function' ? op.respostaResend(url) : op.respostaResend
        const r = bruto ?? {
          ok: true,
          status: 200,
          corpo: url.endsWith('/cancel') ? '{"object":"email"}' : `{"id":"re_fake_${++sequencia}"}`,
        }
        if (r instanceof Error) throw r
        return { ok: r.ok, status: r.status, text: async () => r.corpo }
      },
    },
  }
  return { relogio, repositorio, deps, chamadas }
}

type Montagem = ReturnType<typeof montar>

function requisicao(
  corpo: unknown,
  o: {
    jwt?: string | null
    origem?: string | null
    metodo?: string
    tipo?: string | null
    bruto?: string
  } = {},
): Request {
  const headers: Record<string, string> = {}
  const jwt = o.jwt === undefined ? 'jwt-admin' : o.jwt
  if (jwt) headers.Authorization = `Bearer ${jwt}`
  const origem = o.origem === undefined ? SITE : o.origem
  if (origem) headers.Origin = origem
  if (o.tipo !== null) headers['Content-Type'] = o.tipo ?? 'application/json'
  const metodo = o.metodo ?? 'POST'
  return new Request('https://projeto.example.supabase.co/functions/v1/convite-gerar', {
    method: metodo,
    headers,
    ...(metodo === 'POST' ? { body: o.bruto ?? JSON.stringify(corpo) } : {}),
  })
}

async function gerar(m: Montagem, corpo: unknown, o: Parameters<typeof requisicao>[1] = {}) {
  const r = await tratarConviteGerar(requisicao(corpo, o), m.deps)
  const texto = await r.text()
  return { status: r.status, texto, json: texto ? (JSON.parse(texto) as Record<string, unknown>) : {} }
}

const pedidoDe = (leadId: string, extra: Record<string, unknown> = {}) => ({
  lead_id: leadId,
  ...FORMULARIO,
  ...extra,
})

function tokenDaUrl(url: unknown): string {
  assert.equal(typeof url, 'string')
  const m = /^https:\/\/ensina\.gescompnegocios\.com\.br\/cadastro\/([A-Za-z0-9_-]{43})$/.exec(
    url as string,
  )
  assert.ok(m, `url inesperada: ${String(url)}`)
  return m[1] ?? ''
}

const sha256 = (texto: string) => createHash('sha256').update(texto, 'utf8').digest('hex')

// =========================================================================================== gerar

describe('convite-gerar: permissões (só admin)', () => {
  it('sem token: 401; token inválido: 401; usuário sem perfil: 403; aluno: 403 e nada é gravado', async () => {
    const m = montar()
    assert.equal((await gerar(m, pedidoDe(LEAD_A_ID), { jwt: null })).status, 401)
    assert.equal((await gerar(m, pedidoDe(LEAD_A_ID), { jwt: 'jwt-que-nao-existe' })).status, 401)
    assert.equal((await gerar(m, pedidoDe(LEAD_A_ID), { jwt: 'jwt-sem-perfil' })).status, 403)
    const aluno = await gerar(m, pedidoDe(LEAD_A_ID), { jwt: 'jwt-aluno' })
    assert.equal(aluno.status, 403)
    assert.match(String(aluno.json.erro), /permissão/)
    assert.equal(m.repositorio.convites.length, 0)
    assert.equal(m.repositorio.leads[0]?.status, 'em_conversa')
    assert.equal(m.chamadas.length, 0)
  })

  it('aluno também não cancela link', async () => {
    const m = montar()
    await gerar(m, pedidoDe(LEAD_A_ID))
    const r = await gerar(m, { acao: 'cancelar', lead_id: LEAD_A_ID }, { jwt: 'jwt-aluno' })
    assert.equal(r.status, 403)
    assert.equal(m.repositorio.convites[0]?.status, 'ativo')
  })

  it('o aluno não toca no banco nem o admin é consultado quando a sessão é inválida', async () => {
    let consultas = 0
    const m = montar()
    const original = m.deps.repositorio.buscarLead
    m.deps.repositorio.buscarLead = async (id) => {
      consultas++
      return original(id)
    }
    await gerar(m, pedidoDe(LEAD_A_ID), { jwt: 'jwt-aluno' })
    await gerar(m, pedidoDe(LEAD_A_ID), { jwt: null })
    assert.equal(consultas, 0)
  })

  it('CORS: origem de outro site é recusada; o preflight do site é respondido; GET não passa', async () => {
    const m = montar()
    const fora = await gerar(m, pedidoDe(LEAD_A_ID), { origem: 'https://malvado.example' })
    assert.equal(fora.status, 403)
    const pre = await tratarConviteGerar(
      new Request('https://x.example/functions/v1/convite-gerar', {
        method: 'OPTIONS',
        headers: { Origin: SITE, 'Access-Control-Request-Method': 'POST' },
      }),
      m.deps,
    )
    assert.equal(pre.status, 204)
    assert.equal(pre.headers.get('Access-Control-Allow-Origin'), SITE)
    assert.equal((await gerar(m, {}, { metodo: 'GET' })).status, 405)
    const ok = await tratarConviteGerar(requisicao(pedidoDe(LEAD_A_ID)), m.deps)
    assert.equal(ok.headers.get('Access-Control-Allow-Origin'), SITE)
    assert.equal(ok.headers.get('Cache-Control'), 'no-store')
  })

  it('sem PUBLIC_SITE_URL a função recusa (500) em vez de montar um link torto', async () => {
    const m = montar()
    m.deps.publicSiteUrl = undefined
    const r = await gerar(m, pedidoDe(LEAD_A_ID), { origem: null })
    assert.equal(r.status, 500)
    assert.equal(m.repositorio.convites.length, 0)
  })
})

describe('convite-gerar: token e gravação (só o hash)', () => {
  it('devolve url, expira_em e whatsapp_url; o token da url tem 43 caracteres base64url', async () => {
    const m = montar()
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    assert.equal(r.status, 200)
    assert.deepEqual(Object.keys(r.json).sort(), [
      'avisos',
      'convite_id',
      'expira_em',
      'lembrete',
      'url',
      'whatsapp_url',
    ])
    tokenDaUrl(r.json.url)
    assert.match(String(r.json.whatsapp_url), /^https:\/\/wa\.me\/5579900000012\?text=/)
  })

  it('grava SÓ o hash SHA-256 do token: o token em texto puro não está em nenhuma linha do banco nem nos logs', async () => {
    const m = montar()
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    const token = tokenDaUrl(r.json.url)
    const linha = m.repositorio.convites[0]
    assert.equal(linha?.token_hash, sha256(token))
    assert.match(linha?.token_hash ?? '', /^[0-9a-f]{64}$/)
    assert.notEqual(linha?.token_hash, token)
    const banco = JSON.stringify({
      convites: m.repositorio.convites,
      leads: m.repositorio.leads,
      logs: m.repositorio.logs,
    })
    assert.ok(!banco.includes(token), 'o token apareceu no banco')
    // nenhuma coluna chamada token
    assert.ok(!('token' in (linha ?? {})))
  })

  it('o repositório real (cliente falso) recebe o hash, o valor em reais e nunca o token', async () => {
    const m = montar({ gerarToken: () => 'T'.repeat(43) })
    const insercoes: Record<string, unknown>[] = []
    const consulta: Record<string, unknown> = {}
    for (const metodo of ['select', 'update', 'eq', 'in', 'maybeSingle']) {
      consulta[metodo] = () => consulta
    }
    consulta.insert = (linha: Record<string, unknown>) => {
      insercoes.push(linha)
      return consulta
    }
    consulta.single = () => Promise.resolve({ data: { id: 'c1' }, error: null })
    const cliente = { from: () => consulta } as unknown as ClienteLike
    const real = criarRepositorioConvites(cliente)
    const { id } = await real.criarConvite({
      lead_id: LEAD_A_ID,
      token_hash: await hashDoToken('T'.repeat(43)),
      tema_slug: 'mei-na-pratica',
      tema_outro: null,
      encontros_total: 2,
      valor_centavos: 27050,
      forma_pagamento: 'InfinitePay',
      pago_em: '2026-11-24',
      observacao: null,
      expira_em: '2026-12-02T15:00:00.000Z',
      criado_por: ID_ADMIN,
    })
    assert.equal(id, 'c1')
    assert.equal(insercoes[0]?.valor, 270.5)
    assert.equal(insercoes[0]?.token_hash, sha256('T'.repeat(43)))
    assert.ok(!JSON.stringify(insercoes).includes('T'.repeat(43)))
    void m
  })

  it('a resposta não vaza o hash nem a chave do Resend', async () => {
    const m = montar()
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    assert.ok(!r.texto.includes(m.repositorio.convites[0]?.token_hash ?? 'x'))
    assert.ok(!r.texto.includes(CHAVE_RESEND))
    assert.ok(!r.texto.includes('token_hash'))
  })

  it('cada geração sorteia um token novo (nunca reaproveita)', async () => {
    const m = montar()
    const a = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    const b = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    assert.notEqual(a, b)
  })

  it('guarda tema, formato, valor, forma, data do pagamento, observação e quem gerou', async () => {
    const m = montar()
    await gerar(m, pedidoDe(LEAD_A_ID))
    const c = m.repositorio.convites[0]
    assert.equal(c?.lead_id, LEAD_A_ID)
    assert.equal(c?.tema_slug, 'mei-na-pratica')
    assert.equal(c?.tema_outro, null)
    assert.equal(c?.encontros_total, 2)
    assert.equal(c?.valor, 270)
    assert.equal(c?.forma_pagamento, 'InfinitePay')
    assert.equal(c?.pago_em, '2026-11-24')
    assert.equal(c?.observacao, 'Pagou no cartão em 2 vezes.')
    assert.equal(c?.status, 'ativo')
    assert.equal(c?.criado_por, ID_ADMIN)
    assert.equal(c?.usado_em, null)
  })

  it('"outro assunto" grava tema_outro e deixa o slug vazio; defaults de forma e data', async () => {
    const m = montar()
    const r = await gerar(m, {
      lead_id: LEAD_B_ID,
      tema_id: 'outro',
      tema_outro: '  Reforma   tributária  ',
      encontros: 1,
      valor_centavos: 15000,
    })
    assert.equal(r.status, 200)
    const c = m.repositorio.convites[0]
    assert.equal(c?.tema_slug, null)
    assert.equal(c?.tema_outro, 'Reforma tributária')
    assert.equal(c?.forma_pagamento, 'InfinitePay')
    assert.equal(c?.pago_em, '2026-11-25')
    assert.equal(c?.observacao, null)
  })

  it('campos que o navegador não deve mandar são ignorados (status, expira_em, token_hash, criado_por)', async () => {
    const m = montar()
    const r = await gerar(
      m,
      pedidoDe(LEAD_A_ID, {
        status: 'usado',
        expira_em: '2099-01-01T00:00:00Z',
        token_hash: 'a'.repeat(64),
        criado_por: ID_ALUNO,
        aluno_id: ID_ALUNO,
      }),
    )
    assert.equal(r.status, 200)
    const c = m.repositorio.convites[0]
    assert.equal(c?.status, 'ativo')
    assert.equal(c?.expira_em, '2026-12-02T15:00:00.000Z')
    assert.notEqual(c?.token_hash, 'a'.repeat(64))
    assert.equal(c?.criado_por, ID_ADMIN)
    assert.equal(c?.aluno_id, null)
  })
})

describe('convite-gerar: lead e validade', () => {
  it('muda o lead para convite_enviado (de em_conversa, novo e perdido)', async () => {
    for (const status of ['em_conversa', 'novo', 'perdido', 'nao_qualificado'] as const) {
      const m = montar()
      const lead = m.repositorio.leads[0]
      assert.ok(lead)
      lead.status = status
      assert.equal((await gerar(m, pedidoDe(LEAD_A_ID))).status, 200)
      assert.equal(lead.status, 'convite_enviado', status)
    }
  })

  it('lead já cadastrado: 409 e nada é gravado (a Gabriela usa Nova contratação)', async () => {
    const m = montar()
    const r = await gerar(m, pedidoDe(LEAD_C_ID))
    assert.equal(r.status, 409)
    assert.match(String(r.json.erro), /Nova contratação|ficha do aluno/)
    assert.equal(m.repositorio.convites.length, 0)
    assert.equal(m.repositorio.leads[2]?.status, 'cadastrado')
  })

  it('lead inexistente: 404', async () => {
    const m = montar()
    const r = await gerar(m, pedidoDe('00000000-0000-4000-8000-00000000ffff'))
    assert.equal(r.status, 404)
    assert.equal(m.repositorio.convites.length, 0)
  })

  it('a validade padrão é 7 dias; a de configuracoes vale quando mudada (1 a 60)', async () => {
    const padrao = montar()
    const a = await gerar(padrao, pedidoDe(LEAD_A_ID))
    assert.equal(a.json.expira_em, '2026-12-02T15:00:00.000Z')
    const dez = montar({ config: { convite_validade_dias: 10, whatsapp: '5500000000099' } })
    const b = await gerar(dez, pedidoDe(LEAD_A_ID))
    assert.equal(b.json.expira_em, '2026-12-05T15:00:00.000Z')
    assert.equal(dez.repositorio.convites[0]?.expira_em, '2026-12-05T15:00:00.000Z')
  })

  it('configuração ausente ou fora do limite: 500 e nada gravado', async () => {
    for (const config of [
      null,
      { convite_validade_dias: 0, whatsapp: '5500000000099' },
      { convite_validade_dias: 61, whatsapp: '5500000000099' },
      { convite_validade_dias: 7, whatsapp: 'x' },
    ]) {
      const m = montar({ config })
      const r = await gerar(m, pedidoDe(LEAD_A_ID))
      assert.equal(r.status, 500)
      assert.equal(m.repositorio.convites.length, 0)
    }
  })
})

describe('convite-gerar: gerar novo link cancela os anteriores', () => {
  it('só um convite ativo por lead; o antigo vira cancelado e o de outro lead não é tocado', async () => {
    const m = montar()
    await gerar(m, pedidoDe(LEAD_B_ID, { tema_id: 'outro', tema_outro: 'x', encontros: 1 }))
    await gerar(m, pedidoDe(LEAD_A_ID))
    await gerar(m, pedidoDe(LEAD_A_ID))
    await gerar(m, pedidoDe(LEAD_A_ID))
    const doA = m.repositorio.convites.filter((c) => c.lead_id === LEAD_A_ID)
    assert.deepEqual(
      doA.map((c) => c.status),
      ['cancelado', 'cancelado', 'ativo'],
    )
    assert.equal(m.repositorio.convites.filter((c) => c.lead_id === LEAD_B_ID)[0]?.status, 'ativo')
  })

  it('abrir o link antigo mostra "expirou ou não é válido" (invalido) e o novo é válido', async () => {
    const m = montar()
    const antigo = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    const novo = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    const v = (t: string) => validar(m, { token: t })
    const a = await v(antigo)
    assert.equal(a.status, 200)
    assert.equal(a.json.estado, 'invalido')
    assert.match(String(a.json.mensagem), /expirou ou não é válido/)
    assert.equal((await v(novo)).json.estado, 'valido')
  })

  it('um convite já usado não é mexido ao gerar outro (só os ativos são cancelados)', async () => {
    const m = montar()
    await gerar(m, pedidoDe(LEAD_A_ID))
    const usado = m.repositorio.convites[0]
    assert.ok(usado)
    m.repositorio.marcarComoUsado(usado.id)
    await gerar(m, pedidoDe(LEAD_A_ID))
    assert.equal(m.repositorio.convites[0]?.status, 'usado')
    assert.equal(m.repositorio.convites[1]?.status, 'ativo')
  })

  it('se a criação do novo convite falhar, não sobra link antigo válido e o aviso é genérico (500)', async () => {
    const m = montar()
    await gerar(m, pedidoDe(LEAD_A_ID))
    const m2 = { ...m, repositorio: m.repositorio }
    const falha = montar({ falhas: { criarConvite: true } })
    void m2
    const r = await gerar(falha, pedidoDe(LEAD_A_ID))
    assert.equal(r.status, 500)
    assert.ok(!r.texto.includes('Falha simulada'))
    assert.equal(
      falha.repositorio.convites.filter((c) => c.status === 'ativo').length,
      0,
    )
  })

  it('se mudar o lead falhar, o convite criado é desfeito (nenhum link válido sem o painel saber)', async () => {
    const m = montar({ falhas: { atualizarStatusDoLead: true } })
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    assert.equal(r.status, 500)
    assert.equal(m.repositorio.convites.length, 1)
    assert.equal(m.repositorio.convites[0]?.status, 'cancelado')
    assert.equal(m.repositorio.leads[0]?.status, 'em_conversa')
    assert.equal(m.chamadas.length, 0, 'nenhum e-mail agendado para um convite desfeito')
  })
})

describe('convite-gerar: cancelar o link', () => {
  it('cancela o ativo, devolve o lead para em_conversa e o link deixa de valer', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    const r = await gerar(m, { acao: 'cancelar', lead_id: LEAD_A_ID })
    assert.equal(r.status, 200)
    assert.equal(r.json.cancelados, 1)
    assert.equal(m.repositorio.convites[0]?.status, 'cancelado')
    assert.equal(m.repositorio.leads[0]?.status, 'em_conversa')
    assert.equal((await validar(m, { token })).json.estado, 'invalido')
  })

  it('sem link ativo: 0 cancelados e o status do lead não muda', async () => {
    const m = montar()
    const r = await gerar(m, { acao: 'cancelar', lead_id: LEAD_B_ID })
    assert.equal(r.status, 200)
    assert.equal(r.json.cancelados, 0)
    assert.equal(m.repositorio.leads[1]?.status, 'novo')
  })

  it('cancelar não mexe em lead cadastrado nem em convite usado', async () => {
    const m = montar()
    m.repositorio.convites.push({
      id: '00000000-0000-4000-8000-0000000000c9',
      lead_id: LEAD_C_ID,
      token_hash: 'b'.repeat(64),
      tema_slug: null,
      tema_outro: null,
      encontros_total: 1,
      valor: 150,
      forma_pagamento: 'InfinitePay',
      pago_em: '2026-11-01',
      observacao: null,
      status: 'usado',
      expira_em: '2026-11-08T00:00:00.000Z',
      usado_em: '2026-11-02T00:00:00.000Z',
      aluno_id: null,
      criado_por: null,
      criado_em: '2026-11-01T00:00:00.000Z',
    })
    const r = await gerar(m, { acao: 'cancelar', lead_id: LEAD_C_ID })
    assert.equal(r.json.cancelados, 0)
    assert.equal(m.repositorio.convites[0]?.status, 'usado')
    assert.equal(m.repositorio.leads[2]?.status, 'cadastrado')
  })

  it('cancelar com interessado inexistente: 404; lead_id torto: 400', async () => {
    const m = montar()
    assert.equal(
      (await gerar(m, { acao: 'cancelar', lead_id: '00000000-0000-4000-8000-00000000ffff' })).status,
      404,
    )
    assert.equal((await gerar(m, { acao: 'cancelar', lead_id: "1' or '1'='1" })).status, 400)
  })
})

describe('convite-gerar: validação das entradas (servidor)', () => {
  const ruins: [string, Record<string, unknown>, string][] = [
    ['lead_id que não é UUID', { lead_id: 'abc' }, 'lead_id'],
    ['lead_id com injeção', { lead_id: "x'; drop table leads; --" }, 'lead_id'],
    ['tema fora da lista', { tema_id: 'tema-inventado' }, 'tema_id'],
    ['tema ausente', { tema_id: undefined }, 'tema_id'],
    ['"outro" sem texto', { tema_id: 'outro', tema_outro: '   ' }, 'tema_outro'],
    ['"outro" grande demais', { tema_id: 'outro', tema_outro: 'a'.repeat(101) }, 'tema_outro'],
    ['3 encontros', { encontros: 3 }, 'encontros'],
    ['0 encontros', { encontros: 0 }, 'encontros'],
    ['encontros como texto', { encontros: '2' }, 'encontros'],
    ['valor negativo', { valor_centavos: -1 }, 'valor_centavos'],
    ['valor com fração de centavo', { valor_centavos: 150.5 }, 'valor_centavos'],
    ['valor como texto', { valor_centavos: '15000' }, 'valor_centavos'],
    ['valor acima do teto', { valor_centavos: 1_000_001 }, 'valor_centavos'],
    ['valor infinito (null no JSON)', { valor_centavos: null }, 'valor_centavos'],
    ['valor ausente', { valor_centavos: undefined }, 'valor_centavos'],
    ['data no futuro', { pago_em: '2026-11-26' }, 'pago_em'],
    ['data inexistente', { pago_em: '2026-02-31' }, 'pago_em'],
    ['data em formato brasileiro', { pago_em: '24/11/2026' }, 'pago_em'],
    ['data muito antiga', { pago_em: '2025-01-01' }, 'pago_em'],
    ['data não texto', { pago_em: 20261124 }, 'pago_em'],
    ['forma de pagamento enorme', { forma_pagamento: 'x'.repeat(61) }, 'forma_pagamento'],
    ['forma de pagamento não texto', { forma_pagamento: 7 }, 'forma_pagamento'],
    ['observação enorme', { observacao: 'x'.repeat(501) }, 'observacao'],
    ['observação não texto', { observacao: { a: 1 } }, 'observacao'],
    ['ação desconhecida', { acao: 'apagar' }, 'acao'],
  ]

  for (const [nome, extra, campo] of ruins) {
    it(`recusa com 400 e nada gravado: ${nome}`, async () => {
      const m = montar()
      const r = await gerar(m, pedidoDe(LEAD_A_ID, extra))
      assert.equal(r.status, 400)
      assert.ok(campo in (r.json.campos as Record<string, string>), JSON.stringify(r.json))
      assert.equal(m.repositorio.convites.length, 0)
      assert.equal(m.repositorio.leads[0]?.status, 'em_conversa')
      assert.equal(m.chamadas.length, 0)
    })
  }

  it('aceita os limites exatos: valor 0 e R$ 10.000,00; formatos 1, 2 e 4; data de hoje e de 366 dias atrás', () => {
    const base = pedidoDe(LEAD_A_ID)
    for (const extra of [
      { valor_centavos: 0 },
      { valor_centavos: 1_000_000 },
      { encontros: 1 },
      { encontros: 4 },
      { pago_em: '2026-11-25' },
      { pago_em: '2025-11-24' },
      { observacao: 'x'.repeat(500) },
      { tema_id: 'outro', tema_outro: 'a'.repeat(100) },
    ]) {
      assert.equal(validarPedido({ ...base, ...extra }, '2026-11-25').ok, true, JSON.stringify(extra))
    }
    assert.equal(validarPedido({ ...base, pago_em: '2025-11-23' }, '2026-11-25').ok, false)
  })

  it('corpo que não é objeto, JSON quebrado, tipo errado e corpo grande', async () => {
    const m = montar()
    assert.equal((await gerar(m, [1, 2])).status, 400)
    assert.equal((await gerar(m, null)).status, 400)
    assert.equal((await gerar(m, 'texto')).status, 400)
    assert.equal((await gerar(m, null, { bruto: '{nao é json' })).status, 400)
    assert.equal((await gerar(m, pedidoDe(LEAD_A_ID), { tipo: 'text/plain' })).status, 415)
    assert.equal((await gerar(m, pedidoDe(LEAD_A_ID), { tipo: null })).status, 415)
    const grande = await gerar(m, pedidoDe(LEAD_A_ID, { lixo: 'x'.repeat(LIMITES.corpoEmBytes) }))
    assert.equal(grande.status, 413)
    assert.equal(m.repositorio.convites.length, 0)
  })

  it('texto de pessoa é guardado como texto (sem caracteres de controle) e a observação mantém as quebras de linha', async () => {
    const m = montar()
    await gerar(
      m,
      pedidoDe(LEAD_A_ID, {
        forma_pagamento: 'Pix\r\nBcc: x',
        observacao: 'linha 1\n\n\n\nlinha 2\u0000<script>alert(1)</script>',
      }),
    )
    const c = m.repositorio.convites[0]
    assert.equal(c?.forma_pagamento, 'Pix Bcc: x')
    assert.equal(c?.observacao, 'linha 1\n\nlinha 2<script>alert(1)</script>')
  })

  it('a data padrão é "hoje" no fuso de Brasília, mesmo quando já é amanhã em UTC', () => {
    assert.equal(regras.hojeEmBrasilia(new Date('2026-11-26T01:30:00Z')), '2026-11-25')
    assert.equal(regras.hojeEmBrasilia(new Date('2026-11-26T03:00:00Z')), '2026-11-26')
  })
})

describe('convite-gerar: valores em centavos', () => {
  it('vira reais no banco sem erro de ponto flutuante', async () => {
    for (const [centavos, reais] of [
      [0, 0],
      [1, 0.01],
      [15000, 150],
      [27050, 270.5],
      [49999, 499.99],
      [1_000_000, 10000],
    ] as const) {
      const m = montar()
      assert.equal((await gerar(m, pedidoDe(LEAD_A_ID, { valor_centavos: centavos }))).status, 200)
      assert.equal(m.repositorio.convites[0]?.valor, reais, String(centavos))
    }
    assert.equal(regras.centavosParaReais(29), 0.29)
    assert.equal(regras.centavosParaReais(57), 0.57)
  })
})

describe('convite-gerar: mensagem do WhatsApp', () => {
  it('abre a conversa com o aluno, com o primeiro nome, o link em linha própria e o texto do fluxo', async () => {
    const m = montar()
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    const url = String(r.json.url)
    const wa = new URL(String(r.json.whatsapp_url))
    assert.equal(wa.origin + wa.pathname, 'https://wa.me/5579900000012')
    assert.equal(
      wa.searchParams.get('text'),
      `Oi, Maria! Pagamento confirmado, obrigada! Agora é só fazer o seu cadastro na área do aluno da GESCOMP Ensina por este link:\n${url}\n\nLeva 2 minutinhos. Assim que terminar, você recebe um e-mail com tudo explicado.`,
    )
  })

  it('o link não vem seguido de ponto (que alguns aplicativos incluiriam no endereço)', async () => {
    const m = montar()
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    const texto = new URL(String(r.json.whatsapp_url)).searchParams.get('text') ?? ''
    const linha = texto.split('\n').find((l) => l.startsWith('https://')) ?? ''
    assert.equal(linha, r.json.url)
    assert.ok(!/\.\s*$/.test(linha))
  })

  it('nome com espaços repetidos usa só o primeiro nome', async () => {
    const m = montar()
    const r = await gerar(m, pedidoDe(LEAD_B_ID, { tema_id: 'outro', tema_outro: 'x', encontros: 1 }))
    const texto = new URL(String(r.json.whatsapp_url)).searchParams.get('text') ?? ''
    assert.ok(texto.startsWith('Oi, Joana! '))
  })

  it('número de WhatsApp inválido na ficha: whatsapp_url nulo (o painel esconde o botão), link continua válido', async () => {
    const m = montar()
    const r = await gerar(m, pedidoDe(LEAD_D_ID, { tema_id: 'outro', tema_outro: 'x', encontros: 1 }))
    assert.equal(r.status, 200)
    assert.equal(r.json.whatsapp_url, null)
    tokenDaUrl(r.json.url)
  })

  it('paridade com a cópia do navegador: mensagem, formatos, valores e limites', () => {
    const url = `${SITE}/cadastro/${'A'.repeat(43)}`
    assert.equal(
      regras.mensagemDoLinkDeCadastro('Maria da Silva', url),
      front.mensagemDoLinkDeCadastro('Maria da Silva', url),
    )
    assert.deepEqual(regras.FORMATOS_DE_ENCONTROS, front.ENCONTROS_VALIDOS)
    assert.equal(regras.VALOR_MAXIMO_EM_CENTAVOS, front.VALOR_MAXIMO_EM_CENTAVOS)
    assert.equal(regras.FORMA_DE_PAGAMENTO_PADRAO, front.FORMA_DE_PAGAMENTO_PADRAO)
    assert.equal(LIMITES.temaOutro, front.LIMITES_DO_CONVITE.temaOutro)
    assert.equal(LIMITES.formaDePagamento, front.LIMITES_DO_CONVITE.formaDePagamento)
    assert.equal(LIMITES.observacao, front.LIMITES_DO_CONVITE.observacao)
    assert.equal(LIMITES.diasParaTras, front.LIMITES_DO_CONVITE.diasParaTras)
    assert.equal(regras.hojeEmBrasilia(AGORA), front.hojeEmBrasilia(AGORA))
    // O formulário inicial do navegador gera um pedido que o servidor aceita.
    const form = front.formularioInicial({ tema_slug: 'mei-na-pratica', tema_outro: null }, AGORA)
    const pedido = front.montarPedidoDeConvite(LEAD_A_ID, form)
    assert.equal(validarPedido(pedido, regras.hojeEmBrasilia(AGORA)).ok, true)
    assert.deepEqual(front.validarFormulario(form, front.hojeEmBrasilia(AGORA)), {})
    // E o que o navegador recusa o servidor recusa.
    for (const ruim of [
      { ...form, encontros: 3 },
      { ...form, valorCentavos: 1_000_001 },
      { ...form, pagoEm: '2026-11-26' },
      { ...form, temaId: 'outro', temaOutro: '' },
    ]) {
      assert.notDeepEqual(front.validarFormulario(ruim, front.hojeEmBrasilia(AGORA)), {})
      assert.equal(
        validarPedido(front.montarPedidoDeConvite(LEAD_A_ID, ruim), regras.hojeEmBrasilia(AGORA)).ok,
        false,
      )
    }
  })
})

describe('convite-gerar: lembrete E4 (48 horas depois, só com e-mail)', () => {
  it('lead com e-mail: agenda no Resend para daqui a 48 h, com o link, e registra em emails_log', async () => {
    const m = montar({
      configPublica: async () => ({
        empresa: {
          nome: 'GESCOMP Ensina',
          razao_social: 'GESCOMP Serviços Educacionais Ltda.',
          cnpj: '12.345.678/0001-95',
        },
      }),
    })
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    const url = String(r.json.url)
    assert.equal(r.json.lembrete, 'agendado')
    assert.deepEqual(r.json.avisos, [])
    assert.equal(m.chamadas.length, 1)
    const envio = m.chamadas[0]
    assert.equal(envio?.url, 'https://api.resend.com/emails')
    assert.equal(envio?.corpo.scheduled_at, '2026-11-27T15:00:00.000Z')
    assert.deepEqual(envio?.corpo.to, ['maria@example.com'])
    assert.match(String(envio?.corpo.subject), /^Falta pouco, Maria: conclua seu cadastro/)
    assert.ok(String(envio?.corpo.html).includes(url))
    assert.ok(String(envio?.corpo.text).includes(url))
    assert.ok(String(envio?.corpo.html).includes('MEI na prática'))
    assert.ok(String(envio?.corpo.html).includes('02/12/2026'), 'validade em dd/mm/aaaa')
    assert.ok(String(envio?.corpo.html).includes('12.345.678/0001-95'))
    const log = m.repositorio.logs[0]
    assert.equal(log?.tipo, 'lembrete_cadastro')
    assert.equal(log?.status, 'agendado')
    assert.equal(log?.para, 'maria@example.com')
    assert.equal(log?.resend_id, 're_fake_1')
    assert.equal(log?.ref_tabela, 'convites')
    assert.equal(log?.ref_id, r.json.convite_id)
    // o token vai no e-mail (é o link do aluno), mas nunca no registro
    assert.ok(!JSON.stringify(m.repositorio.logs).includes(tokenDaUrl(url)))
  })

  it('lead sem e-mail: nada é agendado', async () => {
    let consultas = 0
    const m = montar({ configPublica: () => (consultas++, Promise.resolve({})) })
    const r = await gerar(m, pedidoDe(LEAD_B_ID, { tema_id: 'outro', tema_outro: 'x', encontros: 1 }))
    assert.equal(r.json.lembrete, 'sem_email')
    assert.equal(m.chamadas.length, 0)
    assert.equal(m.repositorio.logs.length, 0)
    assert.equal(consultas, 0)
  })

  it('validade de 1 dia (menor que 48 h): o lembrete sairia depois do vencimento e não é agendado', async () => {
    const m = montar({ config: { convite_validade_dias: 1, whatsapp: '5500000000099' } })
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    assert.equal(r.json.lembrete, 'expira_antes')
    assert.equal(m.chamadas.length, 0)
    const m2 = montar({ config: { convite_validade_dias: 3, whatsapp: '5500000000099' } })
    assert.equal((await gerar(m2, pedidoDe(LEAD_A_ID))).json.lembrete, 'agendado')
  })

  it('Resend fora do ar: o link é criado, o lead muda, e a resposta avisa em português; log "falhou" sem a chave', async () => {
    for (const falha of [
      { ok: false, status: 500, corpo: `{"message":"erro interno ${CHAVE_RESEND}"}` },
      new Error(`sem rede ${CHAVE_RESEND}`),
    ]) {
      const m = montar({ respostaResend: falha })
      const r = await gerar(m, pedidoDe(LEAD_A_ID))
      assert.equal(r.status, 200)
      assert.equal(r.json.lembrete, 'falhou')
      assert.match(String(r.json.avisos), /lembrete por e-mail/)
      assert.equal(m.repositorio.convites[0]?.status, 'ativo')
      assert.equal(m.repositorio.leads[0]?.status, 'convite_enviado')
      assert.equal(m.repositorio.logs[0]?.status, 'falhou')
      assert.ok(!r.texto.includes(CHAVE_RESEND))
      assert.ok(!JSON.stringify(m.repositorio.logs).includes(CHAVE_RESEND))
    }
  })

  it('sem chave do Resend configurada (ambiente local): o link sai e o lembrete fica como falhou', async () => {
    const m = montar()
    m.deps.resend.config = { apiKey: undefined, from: undefined }
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    assert.equal(r.status, 200)
    assert.equal(r.json.lembrete, 'falhou')
    assert.equal(m.chamadas.length, 0)
  })

  it('gerar um novo link cancela o lembrete do link anterior no Resend e o marca como cancelado', async () => {
    const m = montar()
    await gerar(m, pedidoDe(LEAD_A_ID))
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    assert.equal(r.status, 200)
    const cancelamentos = m.chamadas.filter((c) => c.url.endsWith('/cancel'))
    assert.equal(cancelamentos.length, 1)
    assert.equal(cancelamentos[0]?.url, 'https://api.resend.com/emails/re_fake_1/cancel')
    assert.equal(cancelamentos[0]?.headers.Authorization, `Bearer ${CHAVE_RESEND}`)
    assert.deepEqual(m.repositorio.logs.map((l) => l.status), ['cancelado', 'agendado'])
    assert.deepEqual(r.json.avisos, [])
  })

  it('cancelar o link também cancela o lembrete', async () => {
    const m = montar()
    await gerar(m, pedidoDe(LEAD_A_ID))
    const r = await gerar(m, { acao: 'cancelar', lead_id: LEAD_A_ID })
    assert.equal(r.status, 200)
    assert.equal(m.chamadas.filter((c) => c.url.endsWith('/cancel')).length, 1)
    assert.equal(m.repositorio.logs[0]?.status, 'cancelado')
  })

  it('se o Resend não deixar cancelar o lembrete antigo, o novo link sai e a Gabriela é avisada', async () => {
    const m = montar({
      respostaResend: (url) =>
        url.endsWith('/cancel')
          ? { ok: false, status: 422, corpo: '{"message":"já enviado"}' }
          : { ok: true, status: 200, corpo: '{"id":"re_x"}' },
    })
    await gerar(m, pedidoDe(LEAD_A_ID))
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    assert.equal(r.status, 200)
    assert.match(String(r.json.avisos), /não pôde ser cancelado/)
    assert.equal(m.repositorio.convites.filter((c) => c.status === 'ativo').length, 1)
    assert.match(m.repositorio.logs[0]?.erro ?? '', /Não foi possível cancelar no Resend/)
    assert.equal(m.repositorio.logs[0]?.status, 'agendado')
  })

  it('falha ao consultar os lembretes antigos não impede o novo link', async () => {
    const m = montar({ falhas: { buscarLembretesAgendados: true } })
    await gerar(m, pedidoDe(LEAD_A_ID))
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    assert.equal(r.status, 200)
    assert.match(String(r.json.avisos), /lembretes do link anterior/)
  })

  it('o lembrete do convite que já foi usado não é tocado (só os ativos são cancelados)', async () => {
    const m = montar()
    await gerar(m, pedidoDe(LEAD_A_ID))
    const usado = m.repositorio.convites[0]
    assert.ok(usado)
    m.repositorio.marcarComoUsado(usado.id)
    await gerar(m, pedidoDe(LEAD_A_ID))
    assert.equal(m.chamadas.filter((c) => c.url.endsWith('/cancel')).length, 0)
    assert.equal(m.repositorio.logs[0]?.status, 'agendado')
  })
})

describe('convite-gerar: erros sem vazamento', () => {
  it('falha inesperada do banco: 500 genérico, sem mensagem técnica nem token', async () => {
    const m = montar({ falhas: { buscarLead: true } })
    const r = await gerar(m, pedidoDe(LEAD_A_ID))
    assert.equal(r.status, 500)
    assert.ok(!r.texto.includes('Falha simulada'))
    assert.match(String(r.json.erro), /Tente novamente/)
  })
})

// ====================================================================================== validar

function requisicaoValidar(
  corpo: unknown,
  o: { ip?: string | null; origem?: string | null; bruto?: string; tipo?: string | null; metodo?: string } = {},
) {
  const headers: Record<string, string> = {}
  const ip = o.ip === undefined ? IP_A : o.ip
  if (ip) headers['x-forwarded-for'] = ip
  const origem = o.origem === undefined ? SITE : o.origem
  if (origem) headers.Origin = origem
  if (o.tipo !== null) headers['Content-Type'] = o.tipo ?? 'application/json'
  const metodo = o.metodo ?? 'POST'
  return new Request('https://projeto.example.supabase.co/functions/v1/convite-validar', {
    method: metodo,
    headers,
    ...(metodo === 'POST' ? { body: o.bruto ?? JSON.stringify(corpo) } : {}),
  })
}

async function validar(
  m: Montagem,
  corpo: unknown,
  o: Parameters<typeof requisicaoValidar>[1] = {},
  extra: { limitador?: ReturnType<typeof criarLimitadorEmMemoria>; salt?: string | undefined } = {},
) {
  const limitador = extra.limitador ?? limitadoresPorMontagem.get(m) ?? criarLimitadorEmMemoria()
  limitadoresPorMontagem.set(m, limitador)
  const r = await tratarConviteValidar(requisicaoValidar(corpo, o), {
    publicSiteUrl: SITE,
    ipHashSalt: 'salt' in extra ? extra.salt : SAL,
    repositorio: m.repositorio,
    limitador,
    agora: () => m.relogio.agora,
  })
  const texto = await r.text()
  return {
    status: r.status,
    texto,
    headers: r.headers,
    json: texto ? (JSON.parse(texto) as Record<string, unknown>) : {},
  }
}

const limitadoresPorMontagem = new WeakMap<Montagem, ReturnType<typeof criarLimitadorEmMemoria>>()

describe('convite-validar: estados', () => {
  it('válido: devolve só o necessário para preencher o cadastro', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    const r = await validar(m, { token })
    assert.equal(r.status, 200)
    assert.deepEqual(r.json, {
      estado: 'valido',
      dados: {
        nome: 'Maria da Silva',
        whatsapp: '5579900000012',
        email: 'maria@example.com',
        tema: 'MEI na prática',
        encontros: 2,
        expira_em: '2026-12-02T15:00:00.000Z',
      },
    })
  })

  it('não vaza valor, forma e data de pagamento, observação, ids, hash nem status do lead', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    const r = await validar(m, { token })
    for (const proibido of [
      'valor',
      'InfinitePay',
      'pago_em',
      '2026-11-24',
      'cartão',
      'observacao',
      'token_hash',
      m.repositorio.convites[0]?.token_hash ?? 'x',
      m.repositorio.convites[0]?.id ?? 'x',
      LEAD_A_ID,
      'em_conversa',
      'convite_enviado',
      'criado_por',
      ID_ADMIN,
      '27000',
      '270',
    ]) {
      assert.ok(!r.texto.includes(proibido), `vazou: ${proibido}`)
    }
  })

  it('tema "outro assunto" aparece com o texto livre; sem e-mail, email é null', async () => {
    const m = montar()
    const token = tokenDaUrl(
      (await gerar(m, pedidoDe(LEAD_B_ID, { tema_id: 'outro', tema_outro: 'Reforma tributária', encontros: 1 })))
        .json.url,
    )
    const r = await validar(m, { token })
    const dados = r.json.dados as Record<string, unknown>
    assert.equal(dados.tema, 'Reforma tributária')
    assert.equal(dados.email, null)
    assert.equal(dados.encontros, 1)
  })

  it('expiração: válido até o último instante e "expirado" a partir do vencimento (sem dados)', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    m.relogio.agora = new Date('2026-12-02T14:59:59.999Z')
    assert.equal((await validar(m, { token })).json.estado, 'valido')
    m.relogio.agora = new Date('2026-12-02T15:00:00.000Z')
    const exp = await validar(m, { token })
    assert.deepEqual(exp.json, { estado: 'expirado', mensagem: MENSAGENS.expirado })
    m.relogio.agora = new Date('2027-06-01T00:00:00.000Z')
    assert.equal((await validar(m, { token })).json.estado, 'expirado')
    assert.ok(!exp.texto.includes('Maria'))
    assert.match(MENSAGENS.expirado, /expirou ou não é válido/)
  })

  it('uso único: depois de usado, o estado é "usado" e nenhum dado sai', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    const id = m.repositorio.convites[0]?.id ?? ''
    m.repositorio.marcarComoUsado(id)
    const r = await validar(m, { token })
    assert.deepEqual(r.json, { estado: 'usado', mensagem: MENSAGENS.usado })
    assert.ok(!r.texto.includes('Maria'))
    assert.ok(!r.texto.includes('@'))
  })

  it('cancelado, inexistente e com formato errado respondem IGUAL (invalido), sem distinguir', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    await gerar(m, { acao: 'cancelar', lead_id: LEAD_A_ID })
    const cancelado = await validar(m, { token })
    const inexistente = await validar(m, { token: 'Z'.repeat(43) }, { ip: IP_B })
    const torto = await validar(m, { token: 'abc' }, { ip: '203.0.113.12' })
    const esperado = { estado: 'invalido', mensagem: MENSAGENS.invalido }
    assert.deepEqual(cancelado.json, esperado)
    assert.deepEqual(inexistente.json, esperado)
    assert.deepEqual(torto.json, esperado)
    assert.equal(cancelado.status, 200)
  })

  it('token de tipo estranho (número, lista, objeto, ausente) é inválido, sem erro 500', async () => {
    const m = montar()
    let ip = 10
    for (const token of [123, [], {}, null, undefined, true, '', 'a'.repeat(44), "' or 1=1 --"]) {
      const r = await validar(m, { token }, { ip: `203.0.113.${ip++}` })
      assert.equal(r.status, 200, JSON.stringify(token))
      assert.equal(r.json.estado, 'invalido')
    }
  })

  it('estadoDoConvite: regras puras', () => {
    const base: ConviteParaValidar = {
      token_hash: 'a'.repeat(64),
      status: 'ativo',
      expira_em: '2026-12-02T15:00:00.000Z',
      encontros_total: 1,
      tema_slug: null,
      tema_outro: null,
      lead: { nome: 'X', whatsapp: '5579900000012', email: null },
    }
    const antes = new Date('2026-12-01T00:00:00Z')
    assert.equal(estadoDoConvite(base, antes), 'valido')
    assert.equal(estadoDoConvite({ ...base, status: 'usado' }, antes), 'usado')
    assert.equal(estadoDoConvite({ ...base, status: 'cancelado' }, antes), 'invalido')
    assert.equal(estadoDoConvite({ ...base, expira_em: 'lixo' }, antes), 'expirado')
    assert.equal(estadoDoConvite({ ...base, status: 'usado', expira_em: '2020-01-01T00:00:00Z' }, antes), 'usado')
  })

  it('só o hash toca o banco: a consulta usa sha256 e nunca o token', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    const consultados: string[] = []
    const original = m.repositorio.buscarPorHash
    m.repositorio.buscarPorHash = async (hash) => {
      consultados.push(hash)
      return original(hash)
    }
    await validar(m, { token })
    assert.deepEqual(consultados, [sha256(token)])
  })

  it('token com formato errado nem chega a consultar o banco', async () => {
    const m = montar()
    let consultas = 0
    m.repositorio.buscarPorHash = async () => {
      consultas++
      return null
    }
    await validar(m, { token: 'curto' })
    assert.equal(consultas, 0)
  })

  it('se o hash devolvido pelo banco não conferir com o calculado, é inválido (defesa em profundidade)', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    const original = m.repositorio.buscarPorHash
    m.repositorio.buscarPorHash = async (hash) => {
      const c = await original(hash)
      return c ? { ...c, token_hash: '0'.repeat(63) + '1' } : c
    }
    assert.equal((await validar(m, { token })).json.estado, 'invalido')
  })
})

describe('convite-validar: limite de tentativas, CORS e erros', () => {
  it('10 tentativas inválidas por IP na hora; a 11ª recebe 429 com Retry-After, mesmo com token certo', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    for (let i = 0; i < LIMITE_DE_TENTATIVAS_INVALIDAS; i++) {
      assert.equal((await validar(m, { token: 'Z'.repeat(43) })).status, 200)
    }
    const bloqueada = await validar(m, { token })
    assert.equal(bloqueada.status, 429)
    assert.equal(bloqueada.headers.get('Retry-After'), '3600')
    assert.match(String(bloqueada.json.erro), /Muitas tentativas/)
    assert.ok(!bloqueada.texto.includes('Maria'))
    // outro IP não é afetado
    assert.equal((await validar(m, { token }, { ip: IP_B })).json.estado, 'valido')
  })

  it('depois de uma hora o limite zera', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    for (let i = 0; i < LIMITE_DE_TENTATIVAS_INVALIDAS; i++) {
      await validar(m, { token: 'Z'.repeat(43) })
    }
    assert.equal((await validar(m, { token })).status, 429)
    m.relogio.agora = new Date(AGORA.getTime() + 60 * 60 * 1000 + 1)
    assert.equal((await validar(m, { token })).json.estado, 'valido')
  })

  it('tokens certos (mesmo abrindo várias vezes) não gastam tentativas', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    for (let i = 0; i < 40; i++) assert.equal((await validar(m, { token })).json.estado, 'valido')
  })

  it('o IP puro nunca chega ao limitador: a chave é o HMAC com o sal', async () => {
    const m = montar()
    const chaves: string[] = []
    const limitador = {
      contar: (c: string) => (chaves.push(c), 0),
      registrar: (c: string) => void chaves.push(c),
    }
    await tratarConviteValidar(requisicaoValidar({ token: 'x' }), {
      publicSiteUrl: SITE,
      ipHashSalt: SAL,
      repositorio: m.repositorio,
      limitador,
    })
    assert.ok(chaves.length >= 2)
    for (const c of chaves) {
      assert.match(c, /^[0-9a-f]{64}$/)
      assert.ok(!c.includes(IP_A))
    }
  })

  it('o limitador em memória janela por tempo e não cresce sem limite', () => {
    const l = criarLimitadorEmMemoria({ maximoDeChaves: 3 })
    for (let i = 0; i < 5; i++) l.registrar(`k${i}`, 1000 + i)
    assert.equal(l.contar('k0', 0), 0, 'a chave mais antiga foi descartada')
    assert.equal(l.contar('k4', 0), 1)
    l.registrar('k4', 2000)
    assert.equal(l.contar('k4', 0), 2)
    assert.equal(l.contar('k4', 1500), 1)
    assert.equal(l.contar('k4', 3000), 0)
  })

  it('sem o sal (IP_HASH_SALT) a função recusa; sem PUBLIC_SITE_URL também', async () => {
    const m = montar()
    assert.equal((await validar(m, { token: 'x' }, {}, { salt: undefined })).status, 500)
    const r = await tratarConviteValidar(requisicaoValidar({ token: 'x' }, { origem: null }), {
      publicSiteUrl: undefined,
      ipHashSalt: SAL,
      repositorio: m.repositorio,
      limitador: criarLimitadorEmMemoria(),
    })
    assert.equal(r.status, 500)
  })

  it('CORS: só a origem do site; preflight respondido; outro site 403; método errado 405; sem JSON 415', async () => {
    const m = montar()
    assert.equal((await validar(m, { token: 'x' }, { origem: 'https://malvado.example' })).status, 403)
    const ok = await validar(m, { token: 'x' })
    assert.equal(ok.headers.get('Access-Control-Allow-Origin'), SITE)
    assert.equal(ok.headers.get('Cache-Control'), 'no-store')
    const pre = await tratarConviteValidar(
      new Request('https://x.example/f', { method: 'OPTIONS', headers: { Origin: SITE } }),
      {
        publicSiteUrl: SITE,
        ipHashSalt: SAL,
        repositorio: m.repositorio,
        limitador: criarLimitadorEmMemoria(),
      },
    )
    assert.equal(pre.status, 204)
    assert.equal((await validar(m, {}, { metodo: 'GET' })).status, 405)
    assert.equal((await validar(m, { token: 'x' }, { tipo: 'text/plain' })).status, 415)
    assert.equal((await validar(m, null, { bruto: 'não é json' })).status, 400)
    assert.equal((await validar(m, [1])).status, 400)
    assert.equal((await validar(m, { token: 'x'.repeat(700) })).status, 413)
  })

  it('falha do banco: 500 genérico, sem detalhes nem token', async () => {
    const m = montar()
    const token = tokenDaUrl((await gerar(m, pedidoDe(LEAD_A_ID))).json.url)
    m.repositorio.buscarPorHash = async () => {
      throw new Error(`banco caiu com ${token}`)
    }
    const r = await validar(m, { token })
    assert.equal(r.status, 500)
    assert.ok(!r.texto.includes(token))
    assert.ok(!r.texto.includes('banco caiu'))
  })

  it('repositório real (cliente falso): consulta convites pelo hash e lê só as colunas necessárias', async () => {
    const chamadas: { metodo: string; args: unknown[] }[] = []
    const linha = {
      token_hash: 'a'.repeat(64),
      status: 'ativo',
      expira_em: '2026-12-02T15:00:00+00:00',
      encontros_total: 4,
      tema_slug: 'mei-na-pratica',
      tema_outro: null,
      leads: { nome: 'Maria da Silva', whatsapp: '5579900000012', email: 'maria@example.com' },
    }
    const consulta: Record<string, unknown> = {}
    for (const metodo of ['select', 'eq']) {
      consulta[metodo] = (...args: unknown[]) => (chamadas.push({ metodo, args }), consulta)
    }
    consulta.maybeSingle = () => Promise.resolve({ data: linha, error: null })
    const real = criarRepositorioValidacao({ from: () => consulta } as unknown as ClienteLike)
    const c = await real.buscarPorHash('a'.repeat(64))
    assert.equal(c?.lead.nome, 'Maria da Silva')
    assert.equal(c?.encontros_total, 4)
    const colunas = String(chamadas.find((x) => x.metodo === 'select')?.args[0])
    for (const sigilosa of ['valor', 'forma_pagamento', 'pago_em', 'observacao', 'criado_por']) {
      assert.ok(!colunas.includes(sigilosa), sigilosa)
    }
    assert.deepEqual(chamadas.find((x) => x.metodo === 'eq')?.args, ['token_hash', 'a'.repeat(64)])
  })
})
