/**
 * Testes da função `notificar`: permissões, CORS, envio e falha do Resend, tudo com dados
 * fictícios, repositório falso e `fetch` falso (nenhuma rede, nenhuma chave, nenhum banco).
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { DependenciasAuth, Papel } from '../_shared/auth.ts'
import type { FetchLike, LinhaLog } from '../_shared/resend.ts'
import { tratarNotificar } from './manipulador.ts'
import type { DependenciasNotificar } from './manipulador.ts'
import { JANELA_DO_ALUNO_MS, verificarPermissao } from './permissoes.ts'
import { criarRepositorio } from './repositorio.ts'
import type { ClienteLike, Repositorio } from './repositorio.ts'

const SITE = 'https://ensina.gescompnegocios.com.br'
const CHAVE_FALSA = 're_chave_falsa_para_teste_456'
const AGORA = new Date('2026-11-20T15:00:00Z')

const ID_ENCONTRO = '00000000-0000-4000-8000-000000000001'
const ID_ALUNA = '00000000-0000-4000-8000-0000000000a1'
const ID_OUTRA = '00000000-0000-4000-8000-0000000000a2'
const ID_ADMIN = '00000000-0000-4000-8000-0000000000ad'
const ID_CONTRATACAO = '00000000-0000-4000-8000-0000000000c1'
const ID_MATERIAL = '00000000-0000-4000-8000-0000000000b1'

interface Cenario {
  criadoPor?: 'admin' | 'aluno'
  criadoHaMs?: number
  status?: string
  remarcacoes?: number
  linkReuniao?: string | null
  jaEnviado?: boolean | readonly string[]
  respostaResend?: { ok: boolean; status: number; corpo: string } | Error
  logFalha?: boolean
  consultarIdentidadeLegal?: () => PromiseLike<unknown>
}

function montar(c: Cenario = {}) {
  const logs: LinhaLog[] = []
  const chamadas: { url: string; corpo: Record<string, unknown>; chave?: string }[] = []
  const consultas: string[] = []
  const repositorio: Repositorio = {
    async buscarEncontro(id) {
      consultas.push(`encontro:${id}`)
      if (id !== ID_ENCONTRO) return null
      return {
        id: ID_ENCONTRO,
        aluno_id: ID_ALUNA,
        contratacao_id: ID_CONTRATACAO,
        numero: 2,
        inicio: '2026-11-25T22:00:00+00:00',
        fim: '2026-11-25T23:30:00+00:00',
        status: c.status ?? 'agendado',
        link_reuniao:
          c.linkReuniao === undefined ? 'https://zoom.example.com/j/0000000000' : c.linkReuniao,
        remarcacoes: c.remarcacoes ?? 0,
        inicio_anterior: c.remarcacoes ? '2026-11-24T22:00:00+00:00' : null,
        criado_por: c.criadoPor ?? 'aluno',
        criado_em: new Date(AGORA.getTime() - (c.criadoHaMs ?? 60_000)).toISOString(),
      }
    },
    async buscarContratacao(id) {
      consultas.push(`contratacao:${id}`)
      return id === ID_CONTRATACAO
        ? {
            id,
            aluno_id: ID_ALUNA,
            encontros_total: 3,
            tema: 'Folha de Pagamento (exemplo)',
            formato: 'Mentoria de 3 encontros (exemplo)',
          }
        : null
    },
    async buscarAluno(id) {
      return id === ID_ALUNA ? { id, nome: 'Maria Exemplo', email: 'aluna@example.com' } : null
    },
    async buscarMaterial(id) {
      return id === ID_MATERIAL
        ? { id, titulo: 'Apostila (exemplo)', contratacao_id: ID_CONTRATACAO }
        : null
    },
    async buscarConfig() {
      return {
        whatsapp: '5500000000000',
        zoom_link_padrao: null,
        email_avisos: 'gabriela@example.com',
      }
    },
    async jaEnviado(tipo) {
      return typeof c.jaEnviado === 'boolean' ? c.jaEnviado : (c.jaEnviado ?? []).includes(tipo)
    },
    async registrarLog(linha) {
      if (c.logFalha) throw new Error('banco fora do ar')
      logs.push(linha)
    },
  }
  const auth = (papel: Papel | null, id: string): DependenciasAuth => ({
    obterUsuario: async (token) =>
      token === 'token-valido' ? { id, email: 'x@example.com' } : null,
    obterPapel: async () => papel,
  })
  const fetchFalso: FetchLike = async (url, init) => {
    const chave = init.headers['Idempotency-Key']
    chamadas.push({ url, corpo: JSON.parse(init.body), ...(chave ? { chave } : {}) })
    const r = c.respostaResend ?? { ok: true, status: 200, corpo: '{"id":"re-id-1"}' }
    if (r instanceof Error) throw r
    return { ok: r.ok, status: r.status, text: async () => r.corpo }
  }
  const montarDeps = (papel: Papel | null, id: string): DependenciasNotificar => ({
    publicSiteUrl: SITE,
    auth: auth(papel, id),
    repositorio,
    resend: {
      fetch: fetchFalso,
      config: {
        apiKey: CHAVE_FALSA,
        from: 'GESCOMP Ensina <ensina@gescompnegocios.com.br>',
        replyTo: 'r@example.com',
      },
      registrarLog: (linha) => repositorio.registrarLog(linha),
    },
    agora: () => AGORA,
    ...('consultarIdentidadeLegal' in c
      ? { consultarIdentidadeLegal: c.consultarIdentidadeLegal }
      : {}),
  })
  return { logs, chamadas, consultas, montarDeps }
}

function pedido(
  corpo: unknown,
  opcoes: { token?: string | null; origem?: string | null; metodo?: string } = {},
): Request {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (opcoes.token !== null) headers['Authorization'] = `Bearer ${opcoes.token ?? 'token-valido'}`
  if (opcoes.origem !== null) headers['Origin'] = opcoes.origem ?? SITE
  const metodo = opcoes.metodo ?? 'POST'
  return new Request('https://projeto.supabase.co/functions/v1/notificar', {
    method: metodo,
    headers,
    ...(metodo === 'POST'
      ? { body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }
      : {}),
  })
}

async function corpoDe(r: Response): Promise<Record<string, unknown>> {
  return (await r.json()) as Record<string, unknown>
}

describe('permissões (função pura)', () => {
  const aluna = { id: ID_ALUNA, papel: 'aluno' as const }
  const admin = { id: ID_ADMIN, papel: 'admin' as const }
  const proprio = {
    aluno_id: ID_ALUNA,
    criado_por: 'aluno',
    criado_em: new Date(AGORA.getTime() - 60_000).toISOString(),
  }

  it('admin pode todos os tipos, até sem encontro', () => {
    for (const tipo of [
      'encontro_confirmado',
      'encontro_remarcado',
      'material_disponivel',
      'nova_contratacao',
    ] as const) {
      assert.deepEqual(verificarPermissao({ usuario: admin, tipo, encontro: null, agora: AGORA }), {
        ok: true,
      })
    }
  })

  it('aluno: encontro próprio, criado por ele, há menos de 10 minutos', () => {
    assert.deepEqual(
      verificarPermissao({
        usuario: aluna,
        tipo: 'encontro_confirmado',
        encontro: proprio,
        agora: AGORA,
      }),
      { ok: true },
    )
  })

  it('aluno: nenhum outro tipo', () => {
    for (const tipo of ['encontro_remarcado', 'material_disponivel', 'nova_contratacao'] as const) {
      const r = verificarPermissao({ usuario: aluna, tipo, encontro: proprio, agora: AGORA })
      assert.ok(!r.ok && r.status === 403, tipo)
    }
  })

  it('aluno: encontro de outro aluno, criado pela Gabriela, ou inexistente', () => {
    for (const encontro of [
      { ...proprio, aluno_id: ID_OUTRA },
      { ...proprio, criado_por: 'admin' },
      null,
    ]) {
      const r = verificarPermissao({
        usuario: aluna,
        tipo: 'encontro_confirmado',
        encontro,
        agora: AGORA,
      })
      assert.ok(!r.ok && r.status === 403)
    }
  })

  it('aluno: limite de 10 minutos (9 min 59 s passa; 10 min não)', () => {
    const criadoHa = (ms: number) => ({
      ...proprio,
      criado_em: new Date(AGORA.getTime() - ms).toISOString(),
    })
    const dentro = verificarPermissao({
      usuario: aluna,
      tipo: 'encontro_confirmado',
      encontro: criadoHa(JANELA_DO_ALUNO_MS - 1000),
      agora: AGORA,
    })
    const fora = verificarPermissao({
      usuario: aluna,
      tipo: 'encontro_confirmado',
      encontro: criadoHa(JANELA_DO_ALUNO_MS),
      agora: AGORA,
    })
    assert.ok(dentro.ok)
    assert.ok(!fora.ok && /prazo/.test(fora.mensagem))
  })

  it('aluno: data de criação no futuro ou ilegível é recusada', () => {
    for (const criado_em of [new Date(AGORA.getTime() + 3_600_000).toISOString(), 'lixo']) {
      const r = verificarPermissao({
        usuario: aluna,
        tipo: 'encontro_confirmado',
        encontro: { ...proprio, criado_em },
        agora: AGORA,
      })
      assert.ok(!r.ok)
    }
  })
})

describe('notificar: protocolo, CORS e pedido', () => {
  it('OPTIONS do site: 204 com CORS; de outro site: 403', async () => {
    const { montarDeps } = montar()
    const ok = await tratarNotificar(
      pedido(null, { metodo: 'OPTIONS' }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(ok.status, 204)
    assert.equal(ok.headers.get('Access-Control-Allow-Origin'), SITE)
    const nao = await tratarNotificar(
      pedido(null, { metodo: 'OPTIONS', origem: 'https://evil.example.com' }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(nao.status, 403)
  })

  it('a resposta só libera CORS para o site', async () => {
    const { montarDeps } = montar()
    const r = await tratarNotificar(
      pedido(
        { tipo: 'encontro_confirmado', id: ID_ENCONTRO },
        { origem: 'https://evil.example.com' },
      ),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), null)
  })

  it('GET: 405', async () => {
    const { montarDeps } = montar()
    const r = await tratarNotificar(pedido(null, { metodo: 'GET' }), montarDeps('admin', ID_ADMIN))
    assert.equal(r.status, 405)
  })

  it('sem login: 401, sem consultar nada', async () => {
    const { montarDeps, consultas, chamadas } = montar()
    const r = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }, { token: null }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(r.status, 401)
    assert.deepEqual(consultas, [])
    assert.equal(chamadas.length, 0)
  })

  it('token inválido: 401', async () => {
    const { montarDeps } = montar()
    const r = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }, { token: 'falso' }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(r.status, 401)
  })

  it('pedido malformado: 400', async () => {
    const { montarDeps } = montar()
    for (const corpo of [
      'isto não é json',
      '[]',
      '"texto"',
      { tipo: 'apagar_tudo', id: ID_ENCONTRO },
      { tipo: 'encontro_confirmado', id: 'não-é-uuid' },
      { tipo: 'encontro_confirmado' },
      { tipo: 'encontro_confirmado', id: ID_ENCONTRO, extra: 'x'.repeat(5000) },
    ]) {
      const r = await tratarNotificar(pedido(corpo), montarDeps('admin', ID_ADMIN))
      assert.equal(r.status, 400, JSON.stringify(corpo).slice(0, 60))
    }
  })
})

describe('notificar: permissões na função', () => {
  it('inclui a identidade legal opcional nos e-mails autorizados', async () => {
    let consultasIdentidade = 0
    const { montarDeps, chamadas } = montar({
      consultarIdentidadeLegal: async () => {
        consultasIdentidade++
        return {
          empresa: {
            nome: 'Marca de teste',
            razao_social: 'Empresa de teste Ltda',
            cnpj: '12.345.678/0001-90',
          },
        }
      },
    })
    const r = await tratarNotificar(
      pedido({ tipo: 'material_disponivel', id: ID_MATERIAL }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(r.status, 200)
    assert.equal(consultasIdentidade, 1)
    assert.match(String(chamadas[0]!.corpo['text']), /Marca de teste · Empresa de teste Ltda · CNPJ 12\.345\.678\/0001-90/)
  })

  it('segue o envio quando a leitura da identidade legal falha', async () => {
    const { montarDeps, chamadas } = montar({ consultarIdentidadeLegal: async () => { throw new Error('RPC indisponível') } })
    const r = await tratarNotificar(
      pedido({ tipo: 'material_disponivel', id: ID_MATERIAL }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(r.status, 200)
    assert.equal(chamadas.length, 1)
    const texto = String(chamadas[0]!.corpo['text'])
    assert.match(texto, /GESCOMP Ensina · Dúvidas/)
    assert.doesNotMatch(texto, /CNPJ/)
  })

  it('aluno agenda o próprio encontro: recebe E5 com .ics e a Gabriela recebe E7', async () => {
    const { montarDeps, chamadas, logs } = montar({ criadoPor: 'aluno' })
    const r = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }),
      montarDeps('aluno', ID_ALUNA),
    )
    assert.equal(r.status, 200)
    const corpo = await corpoDe(r)
    assert.equal(corpo['ok'], true)
    assert.deepEqual(corpo['resultados'], [
      { modelo: 'E5', enviado: true },
      { modelo: 'E7', enviado: true },
    ])
    assert.equal(chamadas.length, 2)
    assert.deepEqual(chamadas.map(({ chave }) => chave), [
      'encontro_confirmado/00000000-0000-4000-8000-000000000001',
      'encontro_agendado_aluno/00000000-0000-4000-8000-000000000001',
    ])
    const [e5, e7] = chamadas
    assert.deepEqual(e5!.corpo['to'], ['aluna@example.com'])
    assert.equal(
      e5!.corpo['subject'],
      'Encontro confirmado: quarta-feira, 25 de novembro de 2026 às 19:00',
    )
    const anexos = e5!.corpo['attachments'] as { filename: string; content: string }[]
    assert.equal(anexos[0]!.filename, 'encontro.ics')
    const ics = Buffer.from(anexos[0]!.content, 'base64').toString('utf8')
    assert.match(ics, /UID:encontro-00000000-0000-4000-8000-000000000001@gescompnegocios\.com\.br/)
    assert.match(ics, /DTSTAMP:20261120T145900Z/)
    assert.match(ics, /DTSTART:20261125T220000Z/)
    assert.match(ics, /SEQUENCE:0/)
    assert.deepEqual(e7!.corpo['to'], ['gabriela@example.com'])
    assert.match(
      String(e7!.corpo['subject']),
      /^Encontro agendado: Maria Exemplo em 25\/11\/2026 às 19:00$/,
    )
    assert.deepEqual(
      logs.map((l) => [l.tipo, l.status, l.ref_tabela, l.ref_id]),
      [
        ['encontro_confirmado', 'enviado', 'encontros', ID_ENCONTRO],
        ['encontro_agendado_aluno', 'enviado', 'encontros', ID_ENCONTRO],
      ],
    )
  })

  it('aluno não consegue os outros tipos (403), e nada é consultado nem enviado', async () => {
    const { montarDeps, chamadas, consultas } = montar()
    for (const pedidoRuim of [
      { tipo: 'encontro_remarcado', id: ID_ENCONTRO },
      { tipo: 'material_disponivel', id: ID_MATERIAL },
      { tipo: 'nova_contratacao', id: ID_CONTRATACAO },
    ]) {
      const r = await tratarNotificar(pedido(pedidoRuim), montarDeps('aluno', ID_ALUNA))
      assert.equal(r.status, 403, pedidoRuim.tipo)
    }
    assert.equal(chamadas.length, 0)
    assert.deepEqual(consultas, [])
  })

  it('aluno não consegue o encontro de outro aluno (403 igual ao de "não existe", sem vazar)', async () => {
    const { montarDeps, chamadas } = montar()
    const alheio = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }),
      montarDeps('aluno', ID_OUTRA),
    )
    const inexistente = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: '00000000-0000-4000-8000-0000000000ff' }),
      montarDeps('aluno', ID_ALUNA),
    )
    assert.equal(alheio.status, 403)
    assert.equal(inexistente.status, 403)
    assert.deepEqual(await corpoDe(alheio), await corpoDe(inexistente))
    assert.equal(chamadas.length, 0)
  })

  it('aluno depois de 10 minutos, ou encontro criado pela Gabriela: 403', async () => {
    for (const cenario of [
      { criadoHaMs: JANELA_DO_ALUNO_MS + 1000 },
      { criadoPor: 'admin' as const },
    ]) {
      const { montarDeps, chamadas } = montar(cenario)
      const r = await tratarNotificar(
        pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }),
        montarDeps('aluno', ID_ALUNA),
      )
      assert.equal(r.status, 403)
      assert.equal(chamadas.length, 0)
    }
  })

  it('aluno pode recuperar somente o aviso pendente após envio parcial', async () => {
    const { montarDeps, chamadas, logs } = montar({
      criadoPor: 'aluno',
      jaEnviado: ['encontro_confirmado'],
    })
    const r = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }),
      montarDeps('aluno', ID_ALUNA),
    )

    assert.equal(r.status, 200)
    assert.deepEqual(await corpoDe(r), {
      ok: true,
      resultados: [
        { modelo: 'E5', enviado: true },
        { modelo: 'E7', enviado: true },
      ],
    })
    assert.deepEqual(chamadas.map(({ corpo }) => corpo['to']), [['gabriela@example.com']])
    assert.deepEqual(logs.map(({ tipo }) => tipo), ['encontro_agendado_aluno'])
  })

  it('aluno não repete a confirmação já enviada (409)', async () => {
    const { montarDeps, chamadas } = montar({ jaEnviado: true })
    const r = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }),
      montarDeps('aluno', ID_ALUNA),
    )
    assert.equal(r.status, 409)
    assert.equal(chamadas.length, 0)
  })

  it('usuário sem perfil: 403', async () => {
    const { montarDeps } = montar()
    const r = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }),
      montarDeps(null, ID_ALUNA),
    )
    assert.equal(r.status, 403)
  })

  it('admin: E6 de encontro remarcado, com SEQUENCE e "antes"', async () => {
    const { montarDeps, chamadas } = montar({
      remarcacoes: 1,
      criadoPor: 'admin',
      criadoHaMs: 86_400_000,
    })
    const r = await tratarNotificar(
      pedido({ tipo: 'encontro_remarcado', id: ID_ENCONTRO }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(r.status, 200)
    assert.equal(chamadas.length, 1)
    assert.match(String(chamadas[0]!.corpo['subject']), /^Seu encontro mudou para /)
    assert.match(String(chamadas[0]!.corpo['text']), /Antes: 24\/11\/2026 às 19:00/)
    const anexo = (chamadas[0]!.corpo['attachments'] as { content: string }[])[0]!
    assert.match(Buffer.from(anexo.content, 'base64').toString('utf8'), /SEQUENCE:1/)
  })

  it('admin: confirmação de encontro criado por ele não gera E7; fora do prazo do aluno pode', async () => {
    const { montarDeps, chamadas } = montar({ criadoPor: 'admin', criadoHaMs: 86_400_000 })
    const r = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(r.status, 200)
    assert.equal(chamadas.length, 1)
  })

  it('E10 usa uma chave por contrato e recusa repetir um aviso aceito', async () => {
    const enviar = montar()
    const entrada = { tipo: 'nova_contratacao', id: ID_CONTRATACAO }
    const primeiro = await tratarNotificar(pedido(entrada), enviar.montarDeps('admin', ID_ADMIN))
    assert.equal(primeiro.status, 200)
    assert.equal(enviar.chamadas[0]?.chave, 'nova_contratacao/' + ID_CONTRATACAO)

    const repetido = montar({ jaEnviado: ['nova_contratacao'] })
    const segundo = await tratarNotificar(pedido(entrada), repetido.montarDeps('admin', ID_ADMIN))
    assert.equal(segundo.status, 409)
    assert.equal(repetido.chamadas.length, 0)
  })

  it('admin: E9 (material) e E10 (nova contratação)', async () => {
    const { montarDeps, chamadas } = montar()
    const e9 = await tratarNotificar(
      pedido({ tipo: 'material_disponivel', id: ID_MATERIAL }),
      montarDeps('admin', ID_ADMIN),
    )
    const e10 = await tratarNotificar(
      pedido({ tipo: 'nova_contratacao', id: ID_CONTRATACAO }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(e9.status, 200)
    assert.equal(e10.status, 200)
    assert.equal(
      chamadas[0]!.corpo['subject'],
      'Seu material de Folha de Pagamento (exemplo) está disponível',
    )
    assert.equal(
      chamadas[1]!.corpo['subject'],
      'Nova mentoria liberada: Folha de Pagamento (exemplo)',
    )
    assert.deepEqual(chamadas[1]!.corpo['to'], ['aluna@example.com'])
  })

  it('admin: encontro inexistente 404; encontro cancelado 409; material inexistente 404', async () => {
    const { montarDeps } = montar({ status: 'cancelado' })
    const naoExiste = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: '00000000-0000-4000-8000-0000000000ff' }),
      montarDeps('admin', ID_ADMIN),
    )
    const cancelado = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }),
      montarDeps('admin', ID_ADMIN),
    )
    const semMaterial = await tratarNotificar(
      pedido({ tipo: 'material_disponivel', id: '00000000-0000-4000-8000-0000000000fe' }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(naoExiste.status, 404)
    assert.equal(cancelado.status, 409)
    assert.equal(semMaterial.status, 404)
  })

  it('encontro sem link próprio usa o Zoom padrão; sem nenhum, o e-mail avisa e segue', async () => {
    const { montarDeps, chamadas } = montar({ linkReuniao: null })
    const r = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(r.status, 200)
    assert.match(String(chamadas[0]!.corpo['text']), /ainda não informado/)
  })
})

describe('notificar: falha do Resend não desfaz a ação nem derruba a função', () => {
  it('Resend responde 500: 200 com ok=false, erro em emails_log e nenhum vazamento da chave', async () => {
    const { montarDeps, logs } = montar({
      respostaResend: {
        ok: false,
        status: 500,
        corpo: `{"message":"falha interna ${CHAVE_FALSA}"}`,
      },
    })
    const r = await tratarNotificar(
      pedido({ tipo: 'encontro_confirmado', id: ID_ENCONTRO }),
      montarDeps('aluno', ID_ALUNA),
    )
    assert.equal(r.status, 200)
    const corpo = await corpoDe(r)
    assert.equal(corpo['ok'], false)
    assert.deepEqual(corpo['resultados'], [
      { modelo: 'E5', enviado: false, erro: 'Não foi possível enviar o e-mail agora.' },
      { modelo: 'E7', enviado: false, erro: 'Não foi possível enviar o e-mail agora.' },
    ])
    assert.equal(logs.length, 2)
    for (const l of logs) {
      assert.equal(l.status, 'falhou')
      assert.match(l.erro!, /500/)
      assert.ok(!JSON.stringify(l).includes(CHAVE_FALSA))
    }
    assert.ok(!JSON.stringify(corpo).includes(CHAVE_FALSA))
  })

  it('rede fora do ar (fetch lança): mesmo comportamento', async () => {
    const { montarDeps, logs } = montar({ respostaResend: new TypeError('fetch failed') })
    const r = await tratarNotificar(
      pedido({ tipo: 'material_disponivel', id: ID_MATERIAL }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(r.status, 200)
    assert.equal((await corpoDe(r))['ok'], false)
    assert.equal(logs[0]!.status, 'falhou')
  })

  it('até a gravação do log falhar: continua 200 e sem exceção', async () => {
    const { montarDeps } = montar({
      respostaResend: { ok: false, status: 500, corpo: 'x' },
      logFalha: true,
    })
    const r = await tratarNotificar(
      pedido({ tipo: 'nova_contratacao', id: ID_CONTRATACAO }),
      montarDeps('admin', ID_ADMIN),
    )
    assert.equal(r.status, 200)
    assert.equal((await corpoDe(r))['ok'], false)
  })
})

/** Cliente falso com a mesma "forma" do supabase-js (select, eq, limit, maybeSingle, insert). */
function clienteFalso(
  tabelas: Record<string, Record<string, unknown>[]>,
  inseridos: Record<string, unknown>[],
): ClienteLike {
  function consulta(
    nome: string,
    filtros: [string, unknown][] = [],
  ): ReturnType<ClienteLike['from']> {
    const linhas = () => (tabelas[nome] ?? []).filter((l) => filtros.every(([c, v]) => l[c] === v))
    return {
      select: () => consulta(nome, filtros),
      eq: (coluna, valor) => consulta(nome, [...filtros, [coluna, valor]]),
      limit: () => consulta(nome, filtros),
      maybeSingle: async () => ({ data: linhas()[0] ?? null, error: null }),
      insert: async (linha) => {
        inseridos.push(linha as Record<string, unknown>)
        return { error: null }
      },
      then: (ok, erro) => Promise.resolve({ data: linhas(), error: null }).then(ok, erro),
    }
  }
  return { from: (nome) => consulta(nome) }
}

describe('repositório (com cliente falso do Supabase)', () => {
  const inseridos: Record<string, unknown>[] = []
  const repo = criarRepositorio(
    clienteFalso(
      {
        encontros: [
          {
            id: ID_ENCONTRO,
            aluno_id: ID_ALUNA,
            contratacao_id: ID_CONTRATACAO,
            numero: 2,
            inicio: '2026-11-25T22:00:00+00:00',
            fim: '2026-11-25T23:30:00+00:00',
            status: 'agendado',
            link_reuniao: null,
            remarcacoes: 2,
            criado_por: 'aluno',
            criado_em: '2026-11-20T14:59:00+00:00',
            historico: [
              { inicio_anterior: '2026-11-22T22:00:00+00:00', alterado_em: 'x' },
              { inicio_anterior: '2026-11-24T22:00:00+00:00', alterado_em: 'y' },
            ],
          },
        ],
        contratacoes: [
          {
            id: ID_CONTRATACAO,
            aluno_id: ID_ALUNA,
            encontros_total: 3,
            tema_outro: null,
            temas: { titulo: 'Tema (exemplo)' },
          },
        ],
        formatos: [{ encontros: 3, nome: 'Mentoria de 3 encontros (exemplo)' }],
        configuracoes: [
          {
            id: 1,
            whatsapp_mentorias: '',
            whatsapp_escritorio: '5500000000000',
            zoom_link_padrao: null,
            email_avisos: 'g@example.com',
          },
        ],
        emails_log: [
          { id: 'l1', tipo: 'encontro_confirmado', ref_id: ID_ENCONTRO, status: 'enviado' },
        ],
      },
      inseridos,
    ),
  )

  it('lê o encontro e pega o último "inicio_anterior" do histórico', async () => {
    const e = await repo.buscarEncontro(ID_ENCONTRO)
    assert.equal(e?.inicio_anterior, '2026-11-24T22:00:00+00:00')
    assert.equal(e?.remarcacoes, 2)
    assert.equal(await repo.buscarEncontro('outro'), null)
  })

  it('lê contratação com o tema e o nome do formato', async () => {
    const c = await repo.buscarContratacao(ID_CONTRATACAO)
    assert.equal(c?.tema, 'Tema (exemplo)')
    assert.equal(c?.formato, 'Mentoria de 3 encontros (exemplo)')
  })

  it('usa o WhatsApp do escritório quando o das mentorias está vazio', async () => {
    assert.equal((await repo.buscarConfig())?.whatsapp, '5500000000000')
  })

  it('jaEnviado e registrarLog', async () => {
    assert.equal(await repo.jaEnviado('encontro_confirmado', ID_ENCONTRO), true)
    assert.equal(await repo.jaEnviado('encontro_confirmado', ID_OUTRA), false)
    await repo.registrarLog({
      tipo: 't',
      para: 'a@example.com',
      assunto: 's',
      resend_id: null,
      status: 'falhou',
      erro: 'e',
      ref_tabela: null,
      ref_id: null,
    })
    assert.equal(inseridos.length, 1)
  })
})
