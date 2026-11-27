/**
 * Testes do envio pelo Resend, com `fetch` falso: nenhuma chamada de rede, nenhuma chave real.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { enviarEmail, montarPayloadResend, paraBase64, URL_API_RESEND } from './resend.ts'
import type { DependenciasResend, EntradaEmail, FetchLike, LinhaLog } from './resend.ts'

const CHAVE_FALSA = 're_chave_falsa_para_teste_123'

const entrada: EntradaEmail = {
  tipo: 'encontro_confirmado',
  para: 'aluna@example.com',
  assunto: 'Encontro confirmado: quarta-feira',
  html: '<p>Olá</p>',
  texto: 'Olá',
  refTabela: 'encontros',
  refId: '00000000-0000-4000-8000-000000000001',
}

interface Chamada {
  url: string
  init: Parameters<FetchLike>[1]
}

function montar(opcoes: {
  resposta?: { ok: boolean; status: number; corpo: string } | Error
  apiKey?: string | undefined
  falhaNoLog?: boolean
}) {
  const chamadas: Chamada[] = []
  const logs: LinhaLog[] = []
  const fetchFalso: FetchLike = async (url, init) => {
    chamadas.push({ url, init })
    const r = opcoes.resposta ?? { ok: true, status: 200, corpo: '{"id":"re-id-1"}' }
    if (r instanceof Error) throw r
    return { ok: r.ok, status: r.status, text: async () => r.corpo }
  }
  const deps: DependenciasResend = {
    fetch: fetchFalso,
    config: {
      apiKey: 'apiKey' in opcoes ? opcoes.apiKey : CHAVE_FALSA,
      from: 'GESCOMP Ensina <ensina@gescompnegocios.com.br>',
      replyTo: 'escritoriogescomp@gmail.com',
    },
    registrarLog: async (linha) => {
      if (opcoes.falhaNoLog) throw new Error('banco fora do ar')
      logs.push(linha)
    },
  }
  return { deps, chamadas, logs }
}

describe('montarPayloadResend', () => {
  it('usa os nomes da API REST (snake_case) e codifica anexos em base64 UTF-8', () => {
    const p = montarPayloadResend(
      {
        ...entrada,
        anexos: [{ nome: 'encontro.ics', conteudo: 'Ação\r\n' }],
        agendarPara: '2026-11-20T12:00:00Z',
      },
      { from: 'A <a@example.com>', replyTo: 'r@example.com' },
    )
    assert.deepEqual(p.to, ['aluna@example.com'])
    assert.equal(p.reply_to, 'r@example.com')
    assert.equal(p.scheduled_at, '2026-11-20T12:00:00Z')
    assert.equal(p.attachments?.[0]?.filename, 'encontro.ics')
    assert.equal(Buffer.from(p.attachments![0]!.content, 'base64').toString('utf8'), 'Ação\r\n')
    assert.equal(p.html, '<p>Olá</p>')
    assert.equal(p.text, 'Olá')
  })

  it('sem anexo, sem reply_to e sem agendamento esses campos não existem', () => {
    const p = montarPayloadResend(entrada, { from: 'A <a@example.com>' })
    assert.ok(!('attachments' in p) && !('reply_to' in p) && !('scheduled_at' in p))
  })

  it('assunto com quebra de linha é limpo', () => {
    const p = montarPayloadResend(
      { ...entrada, assunto: 'Oi\r\nBcc: x@example.com' },
      { from: 'A <a@example.com>' },
    )
    assert.equal(p.subject, 'Oi Bcc: x@example.com')
  })

  it('paraBase64 aguenta acentos e símbolos', () => {
    assert.equal(Buffer.from(paraBase64('çãõ ✓'), 'base64').toString('utf8'), 'çãõ ✓')
  })
})

describe('enviarEmail: sucesso', () => {
  it('chama a API do Resend com a chave no cabeçalho e registra "enviado"', async () => {
    const { deps, chamadas, logs } = montar({})
    const r = await enviarEmail(deps, entrada)
    assert.deepEqual(r, { ok: true, resendId: 're-id-1', agendado: false, logRegistrado: true })
    assert.equal(chamadas.length, 1)
    assert.equal(chamadas[0]!.url, URL_API_RESEND)
    assert.equal(chamadas[0]!.init.method, 'POST')
    assert.equal(chamadas[0]!.init.headers['Authorization'], `Bearer ${CHAVE_FALSA}`)
    const corpo = JSON.parse(chamadas[0]!.init.body)
    assert.equal(corpo.from, 'GESCOMP Ensina <ensina@gescompnegocios.com.br>')
    assert.equal(corpo.reply_to, 'escritoriogescomp@gmail.com')
    assert.deepEqual(logs, [
      {
        tipo: 'encontro_confirmado',
        para: 'aluna@example.com',
        assunto: 'Encontro confirmado: quarta-feira',
        resend_id: 're-id-1',
        status: 'enviado',
        erro: null,
        ref_tabela: 'encontros',
        ref_id: '00000000-0000-4000-8000-000000000001',
      },
    ])
  })

  it('envio agendado (E4) fica com status "agendado"', async () => {
    const { deps, logs } = montar({})
    const r = await enviarEmail(deps, { ...entrada, agendarPara: '2026-11-21T12:00:00Z' })
    assert.equal(r.ok && r.agendado, true)
    assert.equal(logs[0]!.status, 'agendado')
  })
})

describe('enviarEmail: falhas não lançam, ficam em emails_log e a ação principal segue', () => {
  it('Resend responde erro (422): registra "falhou" com o motivo', async () => {
    const { deps, logs } = montar({
      resposta: {
        ok: false,
        status: 422,
        corpo: '{"name":"validation_error","message":"Domínio não verificado","statusCode":422}',
      },
    })
    const r = await enviarEmail(deps, entrada)
    assert.equal(r.ok, false)
    assert.ok(!r.ok && r.codigo === 'resend' && r.statusHttp === 422)
    assert.ok(!r.ok && r.logRegistrado)
    assert.equal(logs.length, 1)
    assert.equal(logs[0]!.status, 'falhou')
    assert.equal(logs[0]!.resend_id, null)
    assert.match(logs[0]!.erro!, /422.*Domínio não verificado/)
    assert.equal(logs[0]!.ref_id, entrada.refId)
  })

  it('limite diário do plano gratuito (429) também é registrado', async () => {
    const { deps, logs } = montar({
      resposta: { ok: false, status: 429, corpo: '{"message":"Too many requests"}' },
    })
    const r = await enviarEmail(deps, entrada)
    assert.ok(!r.ok && r.statusHttp === 429)
    assert.match(logs[0]!.erro!, /429/)
  })

  it('falha de rede (fetch lança): não lança, registra', async () => {
    const { deps, logs } = montar({ resposta: new TypeError('fetch failed') })
    const r = await enviarEmail(deps, entrada)
    assert.ok(!r.ok && r.codigo === 'rede')
    assert.equal(logs[0]!.status, 'falhou')
    assert.match(logs[0]!.erro!, /fetch failed/)
  })

  it('tempo esgotado: aborta e registra', async () => {
    const { deps, logs } = montar({})
    deps.fetch = (_url, init) =>
      new Promise((_resolve, rejeitar) => {
        init.signal?.addEventListener('abort', () => rejeitar(new Error('aborted')))
      })
    deps.tempoLimiteMs = 20
    const r = await enviarEmail(deps, entrada)
    assert.ok(!r.ok && r.codigo === 'rede')
    assert.match(logs[0]!.erro!, /tempo esgotado/)
  })

  it('resposta 200 sem id é tratada como falha', async () => {
    const { deps, logs } = montar({ resposta: { ok: true, status: 200, corpo: '{}' } })
    const r = await enviarEmail(deps, entrada)
    assert.equal(r.ok, false)
    assert.equal(logs[0]!.status, 'falhou')
  })

  it('corpo de erro que não é JSON também é registrado', async () => {
    const { deps, logs } = montar({
      resposta: { ok: false, status: 502, corpo: '<html>Bad gateway</html>' },
    })
    const r = await enviarEmail(deps, entrada)
    assert.equal(r.ok, false)
    assert.match(logs[0]!.erro!, /502/)
  })

  it('sem chave de API: não chama o Resend e registra o motivo', async () => {
    const { deps, chamadas, logs } = montar({ apiKey: undefined })
    const r = await enviarEmail(deps, entrada)
    assert.ok(!r.ok && r.codigo === 'configuracao')
    assert.equal(chamadas.length, 0)
    assert.equal(logs[0]!.status, 'falhou')
    assert.match(logs[0]!.erro!, /não configurado/)
  })

  it('destinatário inválido, assunto vazio ou sem texto puro: recusa antes de chamar a API', async () => {
    for (const ruim of [
      { ...entrada, para: 'isto-nao-e-email' },
      { ...entrada, para: 'a@example.com\r\nBcc: b@example.com' },
      { ...entrada, assunto: '  \r\n ' },
      { ...entrada, texto: '' },
      { ...entrada, agendarPara: 'amanhã' },
    ]) {
      const { deps, chamadas, logs } = montar({})
      const r = await enviarEmail(deps, ruim)
      assert.ok(!r.ok && r.codigo === 'dados_invalidos')
      assert.equal(chamadas.length, 0)
      assert.equal(logs[0]!.status, 'falhou')
    }
  })

  it('se até o log falhar, ainda devolve o resultado e não lança', async () => {
    const { deps } = montar({
      resposta: { ok: false, status: 500, corpo: 'erro' },
      falhaNoLog: true,
    })
    const r = await enviarEmail(deps, entrada)
    assert.equal(r.ok, false)
    assert.equal(r.logRegistrado, false)
    const ok = await enviarEmail(montar({ falhaNoLog: true }).deps, entrada)
    assert.ok(ok.ok && ok.logRegistrado === false)
  })

  it('a chave nunca vaza para o log nem para o resultado', async () => {
    const { deps, logs } = montar({
      resposta: {
        ok: false,
        status: 401,
        corpo: `{"message":"API key ${CHAVE_FALSA} is invalid"}`,
      },
    })
    const r = await enviarEmail(deps, entrada)
    assert.ok(!r.ok)
    assert.ok(!JSON.stringify(r).includes(CHAVE_FALSA))
    assert.ok(!JSON.stringify(logs).includes(CHAVE_FALSA))
    assert.match(logs[0]!.erro!, /\*\*\*/)
  })

  it('erro cortado em 500 caracteres', async () => {
    const { deps, logs } = montar({ resposta: { ok: false, status: 500, corpo: 'x'.repeat(5000) } })
    await enviarEmail(deps, entrada)
    assert.ok(logs[0]!.erro!.length <= 500)
  })
})
it('reutiliza a mesma chave de idempotência nas tentativas do mesmo e-mail', async () => {
  const { deps, chamadas } = montar({})
  const mensagem = { ...entrada, chaveIdempotencia: 'boas_vindas/contrato-1' }
  await enviarEmail(deps, mensagem)
  await enviarEmail(deps, mensagem)
  assert.equal(chamadas[0]!.init.headers['Idempotency-Key'], 'boas_vindas/contrato-1')
  assert.equal(chamadas[1]!.init.headers['Idempotency-Key'], 'boas_vindas/contrato-1')
})
