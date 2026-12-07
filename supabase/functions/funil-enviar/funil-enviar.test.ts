/**
 * Testes da função `funil-enviar`: qualificação em todos os caminhos, limite de 5 envios por hash
 * de IP por hora, deduplicação, honeypot, validação (inclui XSS), whatsapp_url, código sem
 * ambiguidade, E3 e CORS. Tudo com dados fictícios, repositório em memória e `fetch` falso
 * (nenhuma rede, nenhuma chave, nenhum banco).
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { LinhaLog } from '../_shared/resend.ts'
import * as front from '../../../ensina/src/config/funil.ts'
import { MUNICIPIOS_IBGE as municipiosFront } from '../../../ensina/src/dados/municipios-ibge.ts'
import { MUNICIPIOS_IBGE as municipiosServidor } from '../_shared/municipios-ibge.ts'
import { tratarFunilEnviar, hashDoIp, ipDaRequisicao } from './manipulador.ts'
import type { DependenciasFunil } from './manipulador.ts'
import { criarRepositorioEmMemoria } from './memoria.ts'
import type { OpcoesDaMemoria } from './memoria.ts'
import { consentimentosAceitos, VERSOES_LEGAIS } from '../_shared/versoes-legais.ts'
import * as regras from './regras.ts'
import { criarRepositorioFunil } from './repositorio.ts'
import type { ClienteLike } from './repositorio.ts'
import { ErroCodigoDuplicado } from './tipos.ts'
import { limparCampanha, normalizarWhatsApp, validarPedido } from './validacao.ts'

const SITE = 'https://ensina.gescompnegocios.com.br'
const SAL = 'sal-de-teste-nao-e-segredo'
const CHAVE_RESEND = 're_chave_falsa_para_teste_789'
const WHATS_MENTORIAS = '5500000000099'
const IP_A = '203.0.113.10'
const IP_B = '203.0.113.11'

const BASE = {
  perfil: 'recem_formado',
  crc_situacao: 'em_andamento',
  tema_id: 'mei-na-pratica',
  dificuldade: 'Não sei emitir nota para médicos PJ conforme a reforma tributária.',
  quando: 'o_quanto_antes',
  investimento: 'sim',
  nome: 'Maria da Silva',
  whatsapp: '(79) 90000-0001',
  email: 'Maria@Example.com',
  cidade: 'Aracaju',
  uf: 'SE',
  aceite_privacidade: true,
  declaracao_maioridade: true,
  utm: { utm_source: 'instagram', fbclid: 'AbC123', referrer: 'https://l.instagram.com/x?y=1' },
} as const

interface Opcoes extends Partial<Omit<OpcoesDaMemoria, 'agora'>> {
  respostaResend?: { ok: boolean; status: number; corpo: string } | Error
  semSal?: boolean
  gerarCodigo?: () => string
  configPublica?: () => PromiseLike<unknown>
}

function montar(op: Opcoes = {}) {
  const relogio = { agora: new Date('2026-11-20T15:00:00Z') }
  const repositorio = criarRepositorioEmMemoria({
    agora: () => relogio.agora,
    ...(op.config !== undefined ? { config: op.config } : {}),
    ...(op.falhaAoCriar ? { falhaAoCriar: true } : {}),
    ...(op.falhaAoConsentir ? { falhaAoConsentir: true } : {}),
  })
  const chamadasResend: {
    url: string
    headers: Record<string, string>
    corpo: Record<string, unknown>
  }[] = []
  const deps: DependenciasFunil = {
    publicSiteUrl: SITE,
    ipHashSalt: op.semSal ? undefined : SAL,
    repositorio,
    agora: () => relogio.agora,
    ...(op.gerarCodigo ? { gerarCodigo: op.gerarCodigo } : {}),
    ...(op.configPublica ? { configPublica: op.configPublica } : {}),
    resend: {
      config: { apiKey: CHAVE_RESEND, from: 'GESCOMP Ensina <ensina@example.com>' },
      registrarLog: async (linha: LinhaLog) => repositorio.registrarLog(linha),
      fetch: async (url, init) => {
        chamadasResend.push({
          url,
          headers: init.headers,
          corpo: JSON.parse(init.body) as Record<string, unknown>,
        })
        const r = op.respostaResend ?? { ok: true, status: 200, corpo: '{"id":"re_fake_1"}' }
        if (r instanceof Error) throw r
        return { ok: r.ok, status: r.status, text: async () => r.corpo }
      },
    },
  }
  async function enviar(
    corpo: unknown,
    cab: {
      ip?: string
      origin?: string | null
      tipo?: string | null
      metodo?: string
      bruto?: string
    } = {},
  ): Promise<{ status: number; json: Record<string, unknown>; res: Response }> {
    const headers: Record<string, string> = {}
    if (cab.tipo !== null) headers['Content-Type'] = cab.tipo ?? 'application/json'
    if (cab.origin !== null) headers['Origin'] = cab.origin ?? SITE
    if (cab.ip !== '') headers['x-forwarded-for'] = cab.ip ?? IP_A
    const metodo = cab.metodo ?? 'POST'
    const req = new Request(`${SITE}/functions/v1/funil-enviar`, {
      method: metodo,
      headers,
      ...(metodo === 'POST' ? { body: cab.bruto ?? JSON.stringify(corpo) } : {}),
    })
    const res = await tratarFunilEnviar(req, deps)
    const texto = await res.text()
    let json: Record<string, unknown> = {}
    try {
      json = texto ? (JSON.parse(texto) as Record<string, unknown>) : {}
    } catch {
      json = {}
    }
    return { status: res.status, json, res }
  }
  return { relogio, repositorio, deps, chamadasResend, enviar }
}

/** Parte da URL do WhatsApp depois de `?text=` (ainda codificada). */
function consultaDe(url: unknown): string {
  return String(url).split('?text=')[1] ?? ''
}

const pedido = (extra: Record<string, unknown> = {}) => ({ ...BASE, ...extra })
const comWhats = (n: number) => pedido({ whatsapp: `(79) 9000${n}-0000` })

describe('qualificação (todos os caminhos)', () => {
  const quandos = ['o_quanto_antes', 'proximas_semanas', 'pesquisando']
  const invests = ['sim', 'entender', 'nao_no_momento']
  for (const quando of quandos) {
    for (const investimento of invests) {
      const qualificado = quando !== 'pesquisando' && investimento !== 'nao_no_momento'
      it(`quando=${quando} + investimento=${investimento}: ${qualificado ? 'novo' : 'nao_qualificado'}`, async () => {
        const t = montar()
        const r = await t.enviar(pedido({ quando, investimento }))
        assert.equal(r.status, 200)
        assert.equal(r.json.qualificado, qualificado)
        const lead = t.repositorio.leads[0]
        assert.equal(lead?.status, qualificado ? 'novo' : 'nao_qualificado')
        assert.equal(lead?.qualificado, qualificado)
        assert.equal(typeof r.json.whatsapp_url, qualificado ? 'string' : 'object')
        if (!qualificado) assert.equal(r.json.whatsapp_url, null)
      })
    }
  }

  it('perfil e CRC nunca desqualificam', async () => {
    for (const perfil of regras.PERFIS) {
      for (const crc of regras.CRC_SITUACOES) {
        const t = montar()
        const r = await t.enviar(pedido({ perfil: perfil.id, crc_situacao: crc.id }))
        assert.equal(r.json.qualificado, true, `${perfil.id}/${crc.id}`)
      }
    }
  })

  it('pontuação calculada no servidor, 0 a 100', async () => {
    const casos: [string, string, string, number][] = [
      ['o_quanto_antes', 'sim', 'x'.repeat(30), 100],
      ['o_quanto_antes', 'sim', 'x'.repeat(29), 80],
      ['proximas_semanas', 'entender', 'x'.repeat(30), 65],
      ['pesquisando', 'nao_no_momento', 'x', 0],
      ['pesquisando', 'sim', 'x'.repeat(40), 60],
    ]
    for (const [quando, investimento, dificuldade, esperado] of casos) {
      const t = montar()
      await t.enviar(pedido({ quando, investimento, dificuldade }))
      assert.equal(t.repositorio.leads[0]?.pontuacao, esperado, `${quando}/${investimento}`)
    }
  })

  it('ignora qualificação, pontuação, status e código vindos do navegador', async () => {
    const t = montar()
    const r = await t.enviar(
      pedido({
        quando: 'pesquisando',
        qualificado: true,
        pontuacao: 100,
        status: 'convite_enviado',
        codigo: 'GE-AAAA',
        id: 'x',
        visto_em: '2026-01-01',
      }),
    )
    assert.equal(r.json.qualificado, false)
    const lead = t.repositorio.leads[0]
    assert.equal(lead?.status, 'nao_qualificado')
    assert.equal(lead?.qualificado, false)
    assert.notEqual(lead?.pontuacao, 100)
    assert.notEqual(lead?.codigo, 'GE-AAAA')
    assert.equal(lead?.visto_em, null)
  })

  it('grava rótulos legíveis, tema do catálogo, aceite com data e origem da visita', async () => {
    const t = montar()
    await t.enviar(pedido())
    const l = t.repositorio.leads[0]
    assert.equal(l?.perfil, 'Recém-formado(a)')
    assert.equal(l?.crc_situacao, 'Em andamento')
    assert.equal(l?.quando, 'O quanto antes')
    assert.equal(l?.investimento, 'Sim')
    assert.equal(l?.tema_slug, 'mei-na-pratica')
    assert.equal(l?.tema_outro, null)
    assert.equal(l?.whatsapp, '5579900000001')
    assert.equal(l?.email, 'maria@example.com')
    assert.equal(l?.uf?.trim(), 'SE')
    assert.equal(l?.aceite_privacidade_em, '2026-11-20T15:00:00.000Z')
    assert.deepEqual(l?.utm, {
      utm_source: 'instagram',
      fbclid: 'AbC123',
      referrer: 'https://l.instagram.com/x',
    })
  })

  it('"Outro assunto": tema_slug nulo e texto livre; sem texto vira "Outro assunto" na mensagem', async () => {
    const t = montar()
    const r = await t.enviar(pedido({ tema_id: 'outro', tema_outro: ' reforma tributária ' }))
    const l = t.repositorio.leads[0]
    assert.equal(l?.tema_slug, null)
    assert.equal(l?.tema_outro, 'reforma tributária')
    const texto = decodeURIComponent(consultaDe(r.json.whatsapp_url))
    assert.match(texto, /tema reforma tributária\./)
    const t2 = montar()
    const r2 = await t2.enviar(pedido({ tema_id: 'outro' }))
    assert.match(decodeURIComponent(consultaDe(r2.json.whatsapp_url)), /tema Outro assunto\./)
  })

  it('tema do catálogo ignora o texto de "outro"', async () => {
    const t = montar()
    await t.enviar(pedido({ tema_outro: 'lixo' }))
    assert.equal(t.repositorio.leads[0]?.tema_outro, null)
  })
})

describe('whatsapp_url e código', () => {
  it('monta wa.me com o número das mentorias e a mensagem pronta (nome, tema, perfil, código)', async () => {
    const t = montar({
      config: { whatsapp: WHATS_MENTORIAS, email_avisos: 'a@example.com', aviso_novo_lead: false },
    })
    const r = await t.enviar(pedido())
    const url = String(r.json.whatsapp_url)
    assert.ok(url.startsWith(`https://wa.me/${WHATS_MENTORIAS}?text=`), url)
    const codigo = String(r.json.codigo)
    assert.equal(t.repositorio.leads[0]?.codigo, codigo)
    assert.equal(
      decodeURIComponent(consultaDe(url)),
      `Olá, Gabriela! Sou Maria da Silva e respondi o questionário da GESCOMP Ensina (código ${codigo}). ` +
        'Tenho interesse no tema MEI na prática. Sou recém-formado(a).',
    )
  })

  for (const whatsapp of [null, '', 'invalido']) {
    it(`persiste lead qualificado sem link para numero ausente ou invalido: ${whatsapp}`, async () => {
      const t = montar({ config: { whatsapp, email_avisos: 'a@example.com', aviso_novo_lead: false } })
      const r = await t.enviar(pedido())
      assert.equal(r.status, 200)
      assert.equal(r.json.qualificado, true)
      assert.equal(r.json.whatsapp_url, null)
      assert.equal(t.repositorio.leads.length, 1)
      assert.equal(t.repositorio.leads[0]?.codigo, r.json.codigo)
    })
  }

  it('o texto da mensagem é codificado (sem espaços, acentos ou & soltos na URL)', async () => {
    const t = montar()
    const r = await t.enviar(pedido({ tema_id: 'outro', tema_outro: 'A&B #1 ? 100%' }))
    const consulta = consultaDe(r.json.whatsapp_url)
    assert.doesNotMatch(consulta, /[ &#?]/)
    assert.match(decodeURIComponent(consulta), /A&B #1 \? 100%/)
  })

  it('código GE-XXXX sem caracteres ambíguos (I, L, O, 0, 1)', () => {
    const vistos = new Set<string>()
    for (let i = 0; i < 5000; i++) {
      const c = regras.gerarCodigo()
      assert.match(c, regras.REGEX_CODIGO)
      assert.doesNotMatch(c.slice(3), /[ILO01]/)
      vistos.add(c)
    }
    assert.ok(vistos.size > 4000, 'códigos variados')
    assert.equal(regras.ALFABETO_DO_CODIGO.length, 31)
  })

  it('o sorteio descarta bytes que viciariam a distribuição', () => {
    const bytes = [250, 255, 0, 1, 2, 3, 4, 5]
    let primeira = true
    const c = regras.gerarCodigo(() => {
      if (primeira) {
        primeira = false
        return Uint8Array.from(bytes)
      }
      return Uint8Array.from([6, 7, 8, 9, 10, 11, 12, 13])
    })
    // 250 e 255 ficam de fora (acima de 248); sobram 0,1,2,3 -> ABCD
    assert.equal(c, 'GE-ABCD')
  })

  it('colisão de código: tenta de novo e não perde o lead', async () => {
    const t = montar({
      gerarCodigo: (() => {
        const s = ['GE-AAAA', 'GE-AAAA', 'GE-BBBB']
        return () => s.shift() ?? 'GE-CCCC'
      })(),
    })
    await t.enviar(comWhats(1))
    const r = await t.enviar(comWhats(2))
    assert.equal(r.status, 200)
    assert.deepEqual(
      t.repositorio.leads.map((l) => l.codigo),
      ['GE-AAAA', 'GE-BBBB'],
    )
  })
})

describe('deduplicação por WhatsApp (30 dias)', () => {
  it('reenviar com o mesmo WhatsApp atualiza a ficha em vez de duplicar', async () => {
    const t = montar()
    const a = await t.enviar(pedido())
    t.relogio.agora = new Date('2026-11-21T10:30:00Z')
    const b = await t.enviar(
      pedido({
        whatsapp: '+55 79 90000-0001',
        cidade: 'Estância',
        dificuldade: 'Nova dificuldade',
        nome: 'Maria S. Silva',
      }),
    )
    assert.equal(t.repositorio.leads.length, 1)
    assert.equal(b.json.codigo, a.json.codigo)
    const l = t.repositorio.leads[0]
    assert.equal(l?.cidade, 'Estância')
    assert.equal(l?.dificuldade, 'Nova dificuldade')
    assert.equal(l?.nome, 'Maria S. Silva')
    assert.equal(l?.criado_em, '2026-11-20T15:00:00.000Z')
    assert.equal(l?.atualizado_em, '2026-11-21T10:30:00.000Z')
    assert.match(
      l?.observacoes ?? '',
      /21\/11\/2026 às 07:30 · Novo envio do funil \(qualificado, pontuação \d+\)\./,
    )
  })

  it('cada novo envio acrescenta uma linha em observacoes', async () => {
    const t = montar()
    await t.enviar(pedido())
    await t.enviar(pedido())
    await t.enviar(pedido())
    assert.equal(t.repositorio.leads.length, 1)
    assert.equal((t.repositorio.leads[0]?.observacoes ?? '').split('\n').length, 2)
  })

  it('reenvio com o mesmo WhatsApp e outro e-mail NÃO troca o e-mail da ficha (só avisa em observacoes)', async () => {
    for (const status of ['novo', 'em_conversa', 'convite_enviado'] as const) {
      const t = montar()
      await t.enviar(pedido())
      const lead = t.repositorio.leads[0]
      if (lead) lead.status = status
      const r = await t.enviar(pedido({ email: 'intruso@example.org', nome: 'Maria S. Silva' }), {
        ip: IP_B,
      })
      assert.equal(r.status, 200)
      assert.equal(t.repositorio.leads.length, 1)
      assert.equal(t.repositorio.leads[0]?.email, 'maria@example.com')
      assert.match(t.repositorio.leads[0]?.observacoes ?? '', /outro e-mail; o da ficha foi mantido/)
      assert.ok(!JSON.stringify(t.repositorio.leads).includes('intruso@'), 'o e-mail novo não é gravado')
    }
    // mesmo e-mail (com maiúsculas): continua atualizando normalmente, sem aviso
    const t = montar()
    await t.enviar(pedido())
    await t.enviar(pedido({ email: 'MARIA@example.com' }))
    assert.doesNotMatch(t.repositorio.leads[0]?.observacoes ?? '', /outro e-mail/)
  })

  it('o resultado mostrado é o do novo envio, e o link do WhatsApp usa o código da ficha', async () => {
    const t = montar()
    const a = await t.enviar(pedido())
    const b = await t.enviar(pedido({ quando: 'pesquisando' }))
    assert.equal(b.json.qualificado, false)
    assert.equal(b.json.whatsapp_url, null)
    assert.equal(b.json.codigo, a.json.codigo)
    // ficha ainda "novo" acompanha o novo resultado
    assert.equal(t.repositorio.leads[0]?.status, 'nao_qualificado')
    assert.equal(t.repositorio.leads[0]?.qualificado, false)
  })

  it('ficha em conversa ou com convite mantém o status', async () => {
    for (const status of ['em_conversa', 'convite_enviado'] as const) {
      const t = montar()
      await t.enviar(pedido())
      const lead = t.repositorio.leads[0]
      if (lead) lead.status = status
      await t.enviar(pedido({ quando: 'pesquisando' }))
      assert.equal(t.repositorio.leads.length, 1)
      assert.equal(t.repositorio.leads[0]?.status, status)
    }
  })

  it('mantém a origem da primeira visita; só preenche se a ficha não tinha nenhuma', async () => {
    const t = montar()
    await t.enviar(pedido())
    await t.enviar(pedido({ utm: { utm_source: 'google' } }))
    assert.equal(t.repositorio.leads[0]?.utm.utm_source, 'instagram')
    const t2 = montar()
    await t2.enviar(pedido({ utm: {} }))
    await t2.enviar(pedido({ utm: { utm_source: 'google' } }))
    assert.equal(t2.repositorio.leads[0]?.utm.utm_source, 'google')
  })

  it('passados 30 dias, o mesmo WhatsApp gera uma ficha nova', async () => {
    const t = montar()
    await t.enviar(pedido())
    t.relogio.agora = new Date('2026-12-21T15:00:00Z') // 31 dias depois
    await t.enviar(pedido())
    assert.equal(t.repositorio.leads.length, 2)
  })

  it('WhatsApp diferente: ficha diferente', async () => {
    const t = montar()
    await t.enviar(comWhats(1))
    await t.enviar(comWhats(2))
    assert.equal(t.repositorio.leads.length, 2)
  })

  it('ficha cadastrada, perdida ou não qualificada não é reaproveitada (regra do pacote: só novo, em_conversa, convite_enviado)', async () => {
    for (const status of ['cadastrado', 'perdido', 'nao_qualificado'] as const) {
      const t = montar()
      await t.enviar(pedido())
      const lead = t.repositorio.leads[0]
      if (lead) lead.status = status
      await t.enviar(pedido())
      assert.equal(t.repositorio.leads.length, 2, status)
    }
  })

  it('reenvio não dispara um segundo aviso E3', async () => {
    const t = montar()
    await t.enviar(pedido())
    await t.enviar(pedido())
    assert.equal(t.chamadasResend.length, 1)
  })
})

describe('limite de 5 envios por hash de IP por hora', () => {
  it('o 6º envio do mesmo IP na mesma hora é recusado com mensagem amigável', async () => {
    const t = montar()
    for (let i = 1; i <= 5; i++) {
      const r = await t.enviar(comWhats(i))
      assert.equal(r.status, 200, `envio ${i}`)
    }
    const sexto = await t.enviar(comWhats(6))
    assert.equal(sexto.status, 429)
    assert.equal(
      sexto.json.erro,
      'Recebemos muitos envios deste aparelho em pouco tempo. Aguarde um pouco e tente de novo.',
    )
    assert.equal(sexto.res.headers.get('Retry-After'), '3600')
    assert.equal(t.repositorio.leads.length, 5, 'o 6º não foi gravado')
  })

  it('outro IP não é afetado', async () => {
    const t = montar()
    for (let i = 1; i <= 5; i++) await t.enviar(comWhats(i))
    assert.equal((await t.enviar(comWhats(6), { ip: IP_B })).status, 200)
  })

  it('depois de uma hora o IP volta a poder enviar', async () => {
    const t = montar()
    for (let i = 1; i <= 5; i++) await t.enviar(comWhats(i))
    t.relogio.agora = new Date(t.relogio.agora.getTime() + 61 * 60 * 1000)
    assert.equal((await t.enviar(comWhats(6))).status, 200)
  })

  it('usa o primeiro IP de x-forwarded-for; a lista não escapa do limite', async () => {
    const t = montar()
    for (let i = 1; i <= 5; i++) await t.enviar(comWhats(i), { ip: `${IP_A}, 10.0.0.${i}` })
    assert.equal((await t.enviar(comWhats(6), { ip: `${IP_A}, 10.9.9.9` })).status, 429)
  })

  it('guarda só o hash do IP (HMAC-SHA256 com o sal), nunca o IP', async () => {
    const t = montar()
    await t.enviar(pedido())
    const l = t.repositorio.leads[0]
    assert.match(l?.ip_hash ?? '', /^[0-9a-f]{64}$/)
    assert.equal(l?.ip_hash, await hashDoIp(IP_A, SAL))
    assert.notEqual(l?.ip_hash, await hashDoIp(IP_A, `${SAL}x`))
    const tudo = JSON.stringify([t.repositorio.leads, t.repositorio.logs])
    assert.ok(!tudo.includes(IP_A), 'o IP puro não pode aparecer em nenhum registro')
  })

  it('hashDoIp é estável e diferente para IPs diferentes', async () => {
    assert.equal(await hashDoIp(IP_A, SAL), await hashDoIp(IP_A, SAL))
    assert.notEqual(await hashDoIp(IP_A, SAL), await hashDoIp(IP_B, SAL))
  })

  it('LIMITAÇÃO CONHECIDA: reenvios do mesmo WhatsApp atualizam uma só ficha e contam como 1 no limite', async () => {
    // O limite conta fichas gravadas ou atualizadas por hash de IP (não há tabela de envios no SQL).
    // Ver D-021 e Q-019: avaliar uma tabela `funil_envios` na T-034.
    const t = montar()
    for (let i = 0; i < 6; i++) assert.equal((await t.enviar(pedido())).status, 200)
    assert.equal(t.repositorio.leads.length, 1)
  })

  it('sem IP na requisição: todos caem no mesmo grupo (limite vale mesmo assim)', async () => {
    const t = montar()
    for (let i = 1; i <= 5; i++) await t.enviar(comWhats(i), { ip: '' })
    assert.equal((await t.enviar(comWhats(6), { ip: '' })).status, 429)
  })

  it('ipDaRequisicao', () => {
    const req = (h: Record<string, string>) => new Request(SITE, { headers: h })
    assert.equal(ipDaRequisicao(req({ 'x-forwarded-for': ' 1.2.3.4 , 5.6.7.8' })), '1.2.3.4')
    assert.equal(ipDaRequisicao(req({ 'cf-connecting-ip': '9.9.9.9' })), '9.9.9.9')
    assert.equal(ipDaRequisicao(req({})), '')
    // x-forwarded-for forjado pelo cliente não vence o IP escrito pela borda
    assert.equal(
      ipDaRequisicao(req({ 'x-forwarded-for': '6.6.6.6', 'cf-connecting-ip': '9.9.9.9' })),
      '9.9.9.9',
    )
  })
})

describe('honeypot', () => {
  it('campo isca preenchido: finge sucesso, não grava, não avisa e não conta no limite', async () => {
    const t = montar()
    for (let i = 0; i < 10; i++) {
      const r = await t.enviar(pedido({ site_empresa: 'http://spam.example' }))
      assert.equal(r.status, 200)
      assert.equal(r.json.qualificado, false)
      assert.equal(r.json.whatsapp_url, null)
      assert.match(String(r.json.codigo), regras.REGEX_CODIGO)
    }
    assert.equal(t.repositorio.leads.length, 0)
    assert.equal(t.chamadasResend.length, 0)
    assert.equal((await t.enviar(pedido())).status, 200, 'o IP não ficou bloqueado')
  })
  it('isca vazia ou só espaços é tratada como pessoa', async () => {
    const t = montar()
    assert.equal((await t.enviar(pedido({ site_empresa: '   ' }))).json.qualificado, true)
    assert.equal(t.repositorio.leads.length, 1)
  })
})

describe('validação no servidor', () => {
  async function recusado(extra: Record<string, unknown>, campo: string) {
    const t = montar()
    const r = await t.enviar(pedido(extra))
    assert.equal(r.status, 400, JSON.stringify(extra))
    const campos = r.json.campos as Record<string, string>
    assert.ok(campos[campo], `esperava erro em ${campo}: ${JSON.stringify(campos)}`)
    assert.equal(typeof r.json.erro, 'string')
    assert.equal(t.repositorio.leads.length, 0)
    return r
  }

  it('XSS e símbolos no nome são recusados', async () => {
    for (const nome of [
      '<script>alert(1)</script>',
      'Maria <img src=x onerror=alert(1)>',
      'Maria "Silva"',
      "Robert'); DROP TABLE leads;--",
    ]) {
      await recusado({ nome }, 'nome')
    }
  })
  it('nome: obrigatório, nome e sobrenome, tamanho', async () => {
    const r = await recusado({ nome: 'Maria' }, 'nome')
    assert.equal(r.json.erro, 'Informe nome e sobrenome.')
    await recusado({ nome: '' }, 'nome')
    await recusado({ nome: 42 }, 'nome')
    await recusado({ nome: `Maria ${'a'.repeat(130)}` }, 'nome')
  })
  it('WhatsApp: formatos inválidos', async () => {
    for (const whatsapp of ['', '123', '(79) 80000-0000', '00900000000', 'abc', 7990000000, null]) {
      await recusado({ whatsapp }, 'whatsapp')
    }
  })
  it('e-mail, cidade, UF e aceite', async () => {
    await recusado({ email: 'sem-arroba' }, 'email')
    await recusado({ email: '' }, 'email')
    await recusado({ email: `${'a'.repeat(250)}@x.com` }, 'email')
    await recusado({ cidade: '<b>Aracaju</b>' }, 'cidade')
    await recusado({ cidade: '' }, 'cidade')
    await recusado({ cidade: 'Aracaju', uf: 'RO' }, 'cidade')
    await recusado({ cidade: 'Cidade Inventada', uf: 'SE' }, 'cidade')
    await recusado({ uf: 'XX' }, 'uf')
    await recusado({ uf: '' }, 'uf')
    await recusado({ aceite_privacidade: false }, 'aceite_privacidade')
    await recusado({ aceite_privacidade: 'true' }, 'aceite_privacidade')
    await recusado({ aceite_privacidade: undefined }, 'aceite_privacidade')
  })
  it('declaração de maioridade (T-052): obrigatória e só com true', async () => {
    await recusado({ declaracao_maioridade: false }, 'declaracao_maioridade')
    await recusado({ declaracao_maioridade: 'true' }, 'declaracao_maioridade')
    await recusado({ declaracao_maioridade: undefined }, 'declaracao_maioridade')
  })
  it('opções que não existem e tipos errados', async () => {
    await recusado({ perfil: 'hacker' }, 'perfil')
    await recusado({ crc_situacao: '' }, 'crc_situacao')
    await recusado({ tema_id: 'inventado' }, 'tema_id')
    await recusado({ quando: 'amanha' }, 'quando')
    await recusado({ investimento: ['sim'] }, 'investimento')
  })
  it('dificuldade: obrigatória e até 500 caracteres; 501 é recusado', async () => {
    await recusado({ dificuldade: '' }, 'dificuldade')
    await recusado({ dificuldade: '   ' }, 'dificuldade')
    await recusado({ dificuldade: 'x'.repeat(501) }, 'dificuldade')
    const t = montar()
    assert.equal((await t.enviar(pedido({ dificuldade: 'x'.repeat(500) }))).status, 200)
  })
  it('texto de "Outro assunto" até 100 caracteres', async () => {
    await recusado({ tema_id: 'outro', tema_outro: 'x'.repeat(101) }, 'tema_outro')
    await recusado({ tema_id: 'outro', tema_outro: 5 }, 'tema_outro')
  })
  it('corpo grande demais (413), que não é JSON (400), tipo errado (415) ou lista (400)', async () => {
    const t = montar()
    assert.equal(
      (await t.enviar(null, { bruto: JSON.stringify({ x: 'a'.repeat(11_000) }) })).status,
      413,
    )
    assert.equal((await t.enviar(null, { bruto: '{nao json' })).status, 400)
    assert.equal((await t.enviar(pedido(), { tipo: 'text/plain' })).status, 415)
    assert.equal((await t.enviar(pedido(), { tipo: null })).status, 415)
    assert.equal((await t.enviar([1, 2, 3])).status, 400)
    assert.equal((await t.enviar('texto')).status, 400)
    assert.equal(t.repositorio.leads.length, 0)
  })
  it('respostas de erro em português e sem detalhes técnicos', async () => {
    const r = await recusado({ nome: '<x>' }, 'nome')
    assert.match(String(r.json.erro), /[a-zç]/i)
    assert.doesNotMatch(JSON.stringify(r.json), /Error|undefined|stack|at /)
  })

  it('XSS na dificuldade é guardado como texto e escapado no e-mail E3', async () => {
    const t = montar()
    const xss = '<script>alert("oi")</script> e <img src=x onerror=1>'
    await t.enviar(pedido({ dificuldade: xss }))
    assert.equal(t.repositorio.leads[0]?.dificuldade, xss)
    const html = String(t.chamadasResend[0]?.corpo.html)
    assert.ok(!html.includes('<script>'))
    assert.ok(!html.includes('<img src=x'))
    assert.ok(html.includes('&lt;script&gt;'))
  })

  it('normaliza a grafia da cidade a partir do cadastro oficial e usa a mesma lista do formulário', () => {
    assert.deepEqual(municipiosServidor, municipiosFront)
    const v = validarPedido({ ...BASE, uf: 'df', cidade: 'BRASILIA' })
    assert.ok(v.ok)
    if (v.ok) assert.equal(v.dados.cidade, 'Brasília')
  })

  it('caracteres de controle são removidos; campanha limpa e limitada', () => {
    const v = validarPedido({ ...BASE, nome: 'Maria\n\r da  Silva', utm: undefined })
    assert.ok(v.ok)
    if (v.ok) assert.equal(v.dados.nome, 'Maria da Silva')
    const c = limparCampanha({
      utm_source: `x${'y'.repeat(300)}`,
      utm_medium: 'a\nb',
      fbclid: 5,
      referrer: 'javascript:alert(1)',
      ruim: 'x',
      utm_term: '',
    })
    assert.equal(c.utm_source?.length, 200)
    assert.equal(c.utm_medium, 'a b')
    assert.deepEqual(Object.keys(c).sort(), ['utm_medium', 'utm_source'])
    assert.deepEqual(limparCampanha('texto'), {})
    assert.deepEqual(limparCampanha([1]), {})
  })

  it('normalizarWhatsApp', () => {
    assert.equal(normalizarWhatsApp('(79) 90000-0001'), '5579900000001')
    assert.equal(normalizarWhatsApp('+55 (79) 3000-0001'), '557930000001')
    assert.equal(normalizarWhatsApp('5579900000001'), '5579900000001')
    assert.equal(normalizarWhatsApp('79 80000-0001'), null)
    assert.equal(normalizarWhatsApp(''), null)
  })
})

describe('aviso E3 (Resend)', () => {
  it('qualificado com aviso ligado: envia E3 à Gabriela e registra em emails_log', async () => {
    const t = montar({
      configPublica: async () => ({
        empresa: {
          nome: 'GESCOMP Ensina',
          razao_social: 'GESCOMP Serviços Educacionais Ltda.',
          cnpj: '12.345.678/0001-95',
        },
      }),
      config: {
        whatsapp: WHATS_MENTORIAS,
        email_avisos: 'avisos@example.com',
        aviso_novo_lead: true,
      },
    })
    const r = await t.enviar(pedido())
    assert.equal(t.chamadasResend.length, 1)
    const c = t.chamadasResend[0]
    assert.equal(c?.url, 'https://api.resend.com/emails')
    assert.deepEqual(c?.corpo.to, ['avisos@example.com'])
    assert.match(String(c?.corpo.subject), /^Novo interessado: Maria da Silva \(MEI na prática\)$/)
    assert.ok(String(c?.corpo.html).includes(String(r.json.codigo)))
    assert.ok(String(c?.corpo.html).includes('https://wa.me/5579900000001'))
    assert.ok(String(c?.corpo.html).includes('12.345.678/0001-95'))
    assert.equal(t.repositorio.logs[0]?.status, 'enviado')
    assert.equal(t.repositorio.logs[0]?.tipo, 'novo_interessado')
    assert.equal(t.repositorio.logs[0]?.ref_id, t.repositorio.leads[0]?.id)
  })
  it('aviso interno usa o escritorio mesmo sem link publico', async () => {
    const t = montar({ config: { whatsapp: null, whatsapp_interno: '5500000000001', email_avisos: 'a@example.com', aviso_novo_lead: true } })
    const r = await t.enviar(pedido())
    assert.equal(r.json.whatsapp_url, null)
    assert.equal(t.repositorio.leads.length, 1)
    assert.equal(t.chamadasResend.length, 1)
    assert.ok(String(t.chamadasResend[0]?.corpo.html).includes('https://wa.me/5500000000001'))
  })
  it('aviso desligado em configuracoes: não envia', async () => {
    const t = montar({
      config: { whatsapp: WHATS_MENTORIAS, email_avisos: 'a@example.com', aviso_novo_lead: false },
    })
    await t.enviar(pedido())
    assert.equal(t.chamadasResend.length, 0)
    assert.equal(t.repositorio.leads.length, 1)
  })
  it('não qualificado: não envia', async () => {
    const t = montar()
    await t.enviar(pedido({ investimento: 'nao_no_momento' }))
    assert.equal(t.chamadasResend.length, 0)
  })
  it('falha do Resend (500, rede ou chave inválida) não perde o lead nem muda a resposta', async () => {
    for (const respostaResend of [
      { ok: false, status: 500, corpo: '{"message":"erro interno"}' },
      { ok: false, status: 401, corpo: `{"message":"chave ${CHAVE_RESEND} inválida"}` },
      new TypeError('fetch failed'),
    ]) {
      const t = montar({ respostaResend })
      const r = await t.enviar(pedido())
      assert.equal(r.status, 200)
      assert.equal(r.json.qualificado, true)
      assert.equal(t.repositorio.leads.length, 1)
      assert.equal(t.repositorio.logs[0]?.status, 'falhou')
      assert.ok(
        !JSON.stringify([r.json, t.repositorio.logs]).includes(CHAVE_RESEND),
        'chave não vaza',
      )
    }
  })
  it('sem chave do Resend: grava e responde normalmente', async () => {
    const t = montar()
    t.deps.resend.config = { apiKey: undefined, from: undefined }
    const r = await t.enviar(pedido())
    assert.equal(r.status, 200)
    assert.equal(t.chamadasResend.length, 0)
  })
})

describe('CORS, métodos e falhas', () => {
  it('origem do site: cabeçalhos de CORS na resposta', async () => {
    const t = montar()
    const r = await t.enviar(pedido())
    assert.equal(r.res.headers.get('Access-Control-Allow-Origin'), SITE)
    assert.equal(r.res.headers.get('Cache-Control'), 'no-store')
  })
  it('origem de outro site: 403, nada gravado, sem Allow-Origin', async () => {
    const t = montar()
    const r = await t.enviar(pedido(), { origin: 'https://golpe.example.com' })
    assert.equal(r.status, 403)
    assert.equal(r.res.headers.get('Access-Control-Allow-Origin'), null)
    assert.equal(t.repositorio.leads.length, 0)
  })
  it('preflight OPTIONS: 204 para o site e 403 para os outros', async () => {
    const t = montar()
    assert.equal((await t.enviar(null, { metodo: 'OPTIONS' })).status, 204)
    assert.equal(
      (await t.enviar(null, { metodo: 'OPTIONS', origin: 'https://golpe.example.com' })).status,
      403,
    )
  })
  it('GET e outros métodos: 405', async () => {
    const t = montar()
    assert.equal((await t.enviar(null, { metodo: 'GET' })).status, 405)
    assert.equal((await t.enviar(null, { metodo: 'DELETE' })).status, 405)
  })
  it('sem sal do hash do IP: recusa gravar (500 genérico), nunca guarda IP puro', async () => {
    const t = montar({ semSal: true })
    const r = await t.enviar(pedido())
    assert.equal(r.status, 500)
    assert.equal(t.repositorio.leads.length, 0)
    assert.equal(r.json.erro, 'Configuração do servidor incompleta.')
  })
  it('sem configuração no banco: 500 genérico', async () => {
    const t = montar({ config: null })
    const r = await t.enviar(pedido())
    assert.equal(r.status, 500)
    assert.equal(r.json.erro, 'Configuração do servidor incompleta.')
  })
  it('falha ao gravar: 500 em português, sem detalhes do banco', async () => {
    const t = montar({ falhaAoCriar: true })
    const r = await t.enviar(pedido())
    assert.equal(r.status, 500)
    assert.equal(
      r.json.erro,
      'Não foi possível enviar suas respostas agora. Tente novamente em instantes.',
    )
  })
  it('a resposta só traz { qualificado, codigo, whatsapp_url }', async () => {
    const t = montar()
    const r = await t.enviar(pedido())
    assert.deepEqual(Object.keys(r.json).sort(), ['codigo', 'qualificado', 'whatsapp_url'])
  })
})

describe('consentimento versionado (T-050)', () => {
  const esperadoDe = (leadId: string, tipo: 'privacidade' | 'maior_de_idade') => ({
    titular_tipo: 'lead',
    lead_id: leadId,
    tipo,
    versao: VERSOES_LEGAIS[tipo].versao,
    texto_sha256: VERSOES_LEGAIS[tipo].sha256,
    acao: 'aceito',
    origem: 'funil',
  })
  const esperado = (leadId: string) => esperadoDe(leadId, 'privacidade')
  it('lead novo: grava o aceite da privacidade e a declaração de maioridade (T-052) na versão vigente', async () => {
    const t = montar()
    assert.equal((await t.enviar(pedido())).status, 200)
    const id = t.repositorio.leads[0]?.id ?? ''
    assert.deepEqual(t.repositorio.consentimentos, [esperado(id), esperadoDe(id, 'maior_de_idade')])
    assert.ok(t.repositorio.leads[0]?.aceite_privacidade_em)
  })
  it('sem a declaração de maioridade: 400, nada gravado', async () => {
    const t = montar()
    const r = await t.enviar(pedido({ declaracao_maioridade: false }))
    assert.equal(r.status, 400)
    assert.equal(t.repositorio.leads.length, 0)
    assert.equal(t.repositorio.consentimentos.length, 0)
  })
  it('reenvio na mesma ficha: novo aceite, o histórico anterior fica', async () => {
    const t = montar()
    await t.enviar(pedido())
    await t.enviar(pedido())
    assert.equal(t.repositorio.leads.length, 1)
    assert.equal(t.repositorio.consentimentos.length, 4)
  })
  it('falha ao gravar o consentimento: 500, sem aviso à Gabriela; o reenvio completa a ficha', async () => {
    const t = montar({ falhaAoConsentir: true })
    const r = await t.enviar(pedido())
    assert.equal(r.status, 500)
    assert.equal(t.chamadasResend.length, 0)
    assert.equal(t.repositorio.leads.length, 1)
    assert.equal(t.repositorio.consentimentos.length, 0)
  })
  it('repositório Supabase insere em consentimentos com origem funil', async () => {
    const chamadas: { tabela: string; linhas: unknown }[] = []
    const cliente = {
      from: (tabela: string) => ({
        insert: (linhas: unknown) => (chamadas.push({ tabela, linhas }), Promise.resolve({ data: null, error: null })),
      }),
    } as unknown as ClienteLike
    await criarRepositorioFunil(cliente).registrarConsentimentos('lead-1', consentimentosAceitos(['privacidade']))
    assert.equal(chamadas[0]?.tabela, 'consentimentos')
    assert.deepEqual(chamadas[0]?.linhas, [esperado('lead-1')])
    const ruim = {
      from: () => ({ insert: () => Promise.resolve({ data: null, error: { message: 'x' } }) }),
    } as unknown as ClienteLike
    await assert.rejects(criarRepositorioFunil(ruim).registrarConsentimentos('l', consentimentosAceitos(['privacidade'])))
  })
})

describe('memória fiel ao esquema do SQL', () => {
  const lead = {
    nome: 'A B',
    whatsapp: '5579900000001',
    email: 'a@b.co',
    cidade: 'X',
    uf: 'SE',
    perfil: 'p',
    crc_situacao: 'c',
    tema_slug: 'mei-na-pratica',
    tema_outro: null,
    dificuldade: 'd',
    quando: 'q',
    investimento: 'i',
    qualificado: true,
    pontuacao: 10,
    utm: {},
    aceite_privacidade_em: '2026-11-20T15:00:00Z',
    ip_hash: 'h',
    status: 'novo' as const,
  }
  const mem = () => criarRepositorioEmMemoria({ agora: () => new Date('2026-11-20T15:00:00Z') })
  it('código único', async () => {
    const m = mem()
    await m.criarLead(lead, 'GE-AAAA')
    await assert.rejects(m.criarLead(lead, 'GE-AAAA'), ErroCodigoDuplicado)
  })
  it('chave estrangeira de tema, status do check, char(2) e not null', async () => {
    const m = mem()
    await assert.rejects(
      m.criarLead({ ...lead, tema_slug: 'nao-existe' }, 'GE-AAAA'),
      /foreign key/,
    )
    await assert.rejects(m.criarLead({ ...lead, status: 'qualquer' as never }, 'GE-AAAA'), /check/)
    await assert.rejects(m.criarLead({ ...lead, uf: 'SER' }, 'GE-AAAA'), /character\(2\)/)
    await assert.rejects(m.criarLead({ ...lead, nome: '' }, 'GE-AAAA'), /not null/)
    assert.equal(m.leads.length, 0)
  })
  it('padrões: sem visto_em, observacoes nula, criado_em = atualizado_em', async () => {
    const m = mem()
    await m.criarLead(lead, 'GE-AAAA')
    assert.equal(m.leads[0]?.visto_em, null)
    assert.equal(m.leads[0]?.observacoes, null)
    assert.equal(m.leads[0]?.criado_em, m.leads[0]?.atualizado_em)
  })
})

describe('repositório Supabase (cliente falso, nunca banco real)', () => {
  type Passo = [string, unknown[]]
  function clienteFalso(resposta: {
    data: unknown
    error: { message: string; code?: string } | null
  }) {
    const chamadas: { tabela: string; passos: Passo[] }[] = []
    const cliente = {
      from(tabela: string) {
        const passos: Passo[] = []
        chamadas.push({ tabela, passos })
        const consulta: Record<string, unknown> = {}
        for (const metodo of ['select', 'insert', 'update', 'eq', 'gte', 'in', 'order', 'limit']) {
          consulta[metodo] = (...args: unknown[]) => {
            passos.push([metodo, args])
            return consulta
          }
        }
        consulta.maybeSingle = () => Promise.resolve(resposta)
        consulta.single = () => Promise.resolve(resposta)
        consulta.then = (ok: (r: typeof resposta) => unknown) => Promise.resolve(resposta).then(ok)
        return consulta
      },
    }
    return { cliente: cliente as unknown as ClienteLike, chamadas }
  }

  it('contarEnviosDoIp consulta leads por ip_hash e atualizado_em', async () => {
    const { cliente, chamadas } = clienteFalso({ data: [{ id: 1 }, { id: 2 }], error: null })
    assert.equal(
      await criarRepositorioFunil(cliente).contarEnviosDoIp('h', '2026-11-20T14:00:00Z'),
      2,
    )
    assert.equal(chamadas[0]?.tabela, 'leads')
    assert.deepEqual(
      chamadas[0]?.passos.map((p) => p[0]),
      ['select', 'eq', 'gte', 'limit'],
    )
  })
  it('buscarFichaParaAtualizar filtra por WhatsApp, status e data', async () => {
    const linha = {
      id: 'u1',
      codigo: 'GE-AAAA',
      status: 'novo',
      utm: { utm_source: 'x', n: 1 },
      observacoes: null,
      email: 'a@example.com',
    }
    const { cliente, chamadas } = clienteFalso({ data: [linha], error: null })
    const f = await criarRepositorioFunil(cliente).buscarFichaParaAtualizar(
      '5579900000001',
      '2026-10-21T00:00:00Z',
    )
    assert.deepEqual(f, {
      id: 'u1',
      codigo: 'GE-AAAA',
      status: 'novo',
      utm: { utm_source: 'x' },
      observacoes: null,
      email: 'a@example.com',
    })
    const em = chamadas[0]?.passos.find((p) => p[0] === 'in')
    assert.deepEqual(em?.[1], ['status', ['novo', 'em_conversa', 'convite_enviado']])
  })
  it('criarLead insere com o código; violação de unicidade (23505) vira ErroCodigoDuplicado', async () => {
    const ok = clienteFalso({ data: { id: 'u1', codigo: 'GE-AAAA' }, error: null })
    const r = await criarRepositorioFunil(ok.cliente).criarLead({ ...baseLead() }, 'GE-AAAA')
    assert.deepEqual(r, { id: 'u1', codigo: 'GE-AAAA' })
    const inserido = ok.chamadas[0]?.passos.find((p) => p[0] === 'insert')?.[1][0] as Record<
      string,
      unknown
    >
    assert.equal(inserido.codigo, 'GE-AAAA')
    const dup = clienteFalso({ data: null, error: { message: 'duplicate key', code: '23505' } })
    await assert.rejects(
      criarRepositorioFunil(dup.cliente).criarLead(baseLead(), 'GE-AAAA'),
      ErroCodigoDuplicado,
    )
    const outro = clienteFalso({
      data: null,
      error: { message: 'segredo do banco: x', code: '42501' },
    })
    await assert.rejects(
      criarRepositorioFunil(outro.cliente).criarLead(baseLead(), 'GE-AAAA'),
      (e: unknown) => {
        assert.ok(e instanceof Error && !e.message.includes('segredo'))
        return true
      },
    )
  })
  it('buscarConfig usa o WhatsApp das mentorias e cai no do escritório', async () => {
    const a = clienteFalso({
      data: {
        whatsapp_mentorias: '5500000000099',
        whatsapp_escritorio: '5500000000001',
        email_avisos: 'a@b.co',
        aviso_novo_lead: true,
      },
      error: null,
    })
    assert.equal((await criarRepositorioFunil(a.cliente).buscarConfig())?.whatsapp, '5500000000099')
    const b = clienteFalso({
      data: {
        whatsapp_mentorias: '',
        whatsapp_escritorio: '5500000000001',
        email_avisos: 'a@b.co',
        aviso_novo_lead: false,
      },
      error: null,
    })
    const cfg = await criarRepositorioFunil(b.cliente).buscarConfig()
    assert.equal(cfg?.whatsapp, null)
    assert.equal(cfg?.whatsapp_interno, '5500000000001')
    assert.equal(cfg?.aviso_novo_lead, false)
  })
  function baseLead() {
    return {
      nome: 'A B',
      whatsapp: '5579900000001',
      email: 'a@b.co',
      cidade: 'X',
      uf: 'SE',
      perfil: 'p',
      crc_situacao: 'c',
      tema_slug: null,
      tema_outro: null,
      dificuldade: 'd',
      quando: 'q',
      investimento: 'i',
      qualificado: true,
      pontuacao: 10,
      utm: {},
      aceite_privacidade_em: '2026-11-20T15:00:00Z',
      ip_hash: 'h',
      status: 'novo' as const,
    }
  }
})

describe('paridade com o front (ensina/src/config/funil.ts)', () => {
  it('perfis, CRC, quando, investimento, temas, UFs e limites são idênticos', () => {
    assert.deepEqual(front.PERFIS, regras.PERFIS)
    assert.deepEqual(front.CRC_SITUACOES, regras.CRC_SITUACOES)
    assert.deepEqual(front.QUANDO, regras.QUANDO)
    assert.deepEqual(front.INVESTIMENTO, regras.INVESTIMENTO)
    assert.deepEqual(
      front.TEMAS.map((t) => ({ id: t.id, titulo: t.rotulo })),
      regras.TEMAS,
    )
    assert.deepEqual([...front.UFS], [...regras.UFS])
    assert.equal(front.TEMA_OUTRO, regras.TEMA_OUTRO)
    assert.equal(front.TEMA_OUTRO_ROTULO, regras.TEMA_OUTRO_ROTULO)
    assert.equal(front.DIFICULDADE_MINIMA, regras.DIFICULDADE_MINIMA)
    assert.equal(front.DIFICULDADE_PONTOS, regras.DIFICULDADE_PONTOS)
    assert.equal(front.DIFICULDADE_MAXIMA, regras.DIFICULDADE_MAXIMA)
  })
  it('qualificação e pontuação iguais em todas as combinações', () => {
    for (const q of regras.QUANDO) {
      for (const i of regras.INVESTIMENTO) {
        for (const dificuldade of ['', 'x'.repeat(29), 'x'.repeat(30), '  ççç  ']) {
          const r = { quando: q.id, investimento: i.id, dificuldade }
          assert.equal(front.estaQualificado(r), regras.estaQualificado(r))
          assert.equal(front.calcularPontuacao(r), regras.calcularPontuacao(r))
        }
      }
    }
  })
  it('mensagem do WhatsApp e título do tema iguais', () => {
    for (const p of regras.PERFIS) {
      const e = {
        nome: 'Maria da Silva',
        codigo: 'GE-4K7Q',
        tema: 'MEI na prática',
        perfilId: p.id,
      }
      assert.equal(front.montarMensagemWhatsApp(e), regras.montarMensagemWhatsApp(e))
    }
    for (const t of [...regras.TEMAS.map((x) => x.id), regras.TEMA_OUTRO]) {
      for (const outro of ['', ' reforma ', null]) {
        assert.equal(
          front.tituloDoTema({ tema_id: t, tema_outro: outro ?? '' }),
          regras.tituloDoTema({ tema_id: t, tema_outro: outro }),
        )
      }
    }
  })
})
