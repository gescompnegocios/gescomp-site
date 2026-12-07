/** Testes do cliente do funil: API real (com fetch falso) e API simulada. Sem rede. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { criarApiSimulada, sortearCodigoSimulado, WHATSAPP_FICTICIO } from './api-simulada.ts'
import {
  ErroApiFunil,
  MSG_SEM_CONEXAO,
  criarApiReal,
  montarPedido,
  type FetchLike,
  type PedidoDoFunil,
} from './api.ts'
import { VALORES_INICIAIS, type FormularioDoFunil } from './validacao.ts'

const VALIDO: FormularioDoFunil = {
  ...VALORES_INICIAIS,
  perfil: 'estudante',
  crc_situacao: 'nao',
  tema_id: 'mei-na-pratica',
  dificuldade: 'Quero entender o DAS e a DASN.',
  quando: 'o_quanto_antes',
  investimento: 'sim',
  nome: 'Maria da Silva',
  whatsapp: '(79) 90000-0000',
  email: 'maria@example.com',
  cidade: 'Aracaju',
  uf: 'SE',
  aceite_privacidade: true,
  declaracao_maioridade: true,
}
const pedido = (p: Partial<FormularioDoFunil> = {}): PedidoDoFunil =>
  montarPedido({ ...VALIDO, ...p }, { utm_source: 'instagram' })

describe('montarPedido', () => {
  it('manda o WhatsApp só em dígitos, o aceite verdadeiro e a origem da visita', () => {
    const p = pedido()
    assert.equal(p.whatsapp, '79900000000')
    assert.equal(p.aceite_privacidade, true)
    assert.equal(p.declaracao_maioridade, true)
    assert.deepEqual(p.utm, { utm_source: 'instagram' })
  })
})

describe('API real', () => {
  function montar(resposta: { ok: boolean; status: number; corpo: string } | Error) {
    const chamadas: { url: string; init: Parameters<FetchLike>[1] }[] = []
    const fetch: FetchLike = async (url, init) => {
      chamadas.push({ url, init })
      if (resposta instanceof Error) throw resposta
      return { ok: resposta.ok, status: resposta.status, text: async () => resposta.corpo }
    }
    const api = criarApiReal({
      urlDoProjeto: 'https://projeto.example.supabase.co/',
      chavePublica: 'chave-publica-de-teste',
      fetch,
    })
    return { api, chamadas }
  }

  it('chama a função funil-enviar com POST e JSON', async () => {
    const wa = 'https://wa.me/5500000000000?text=Ol%C3%A1'
    const { api, chamadas } = montar({
      ok: true,
      status: 200,
      corpo: JSON.stringify({ qualificado: true, codigo: 'GE-4K7Q', whatsapp_url: wa }),
    })
    const r = await api.enviar(pedido())
    assert.deepEqual(r, { qualificado: true, codigo: 'GE-4K7Q', whatsapp_url: wa })
    const c = chamadas[0]
    assert.equal(c?.url, 'https://projeto.example.supabase.co/functions/v1/funil-enviar')
    assert.equal(c?.init.method, 'POST')
    assert.equal(c?.init.headers['Content-Type'], 'application/json')
    assert.equal(c?.init.headers.apikey, 'chave-publica-de-teste')
    const corpo = JSON.parse(c?.init.body ?? '{}') as Record<string, unknown>
    assert.equal(corpo.nome, 'Maria da Silva')
    assert.equal(corpo.site_empresa, '')
    assert.equal(
      'qualificado' in corpo || 'pontuacao' in corpo,
      false,
      'o navegador não decide nada',
    )
  })

  it('não qualificado: link nulo', async () => {
    const { api } = montar({
      ok: true,
      status: 200,
      corpo: JSON.stringify({ qualificado: false, codigo: 'GE-4K7Q', whatsapp_url: null }),
    })
    assert.equal((await api.enviar(pedido())).whatsapp_url, null)
  })

  it('429: mostra a mensagem amigável do servidor', async () => {
    const { api } = montar({
      ok: false,
      status: 429,
      corpo: JSON.stringify({ erro: 'Recebemos muitos envios. Aguarde um pouco.' }),
    })
    await assert.rejects(api.enviar(pedido()), (e: unknown) => {
      assert.ok(e instanceof ErroApiFunil)
      assert.equal(e.status, 429)
      assert.equal(e.message, 'Recebemos muitos envios. Aguarde um pouco.')
      return true
    })
  })

  it('400: devolve as mensagens por campo', async () => {
    const { api } = montar({
      ok: false,
      status: 400,
      corpo: JSON.stringify({
        erro: 'Informe um e-mail válido.',
        campos: { email: 'Informe um e-mail válido.', x: 3 },
      }),
    })
    await assert.rejects(api.enviar(pedido()), (e: unknown) => {
      assert.ok(e instanceof ErroApiFunil)
      assert.deepEqual(e.campos, { email: 'Informe um e-mail válido.' })
      return true
    })
  })

  it('erro sem JSON: mensagem geral em português', async () => {
    const { api } = montar({ ok: false, status: 502, corpo: '<html>Bad gateway</html>' })
    await assert.rejects(api.enviar(pedido()), (e: unknown) => {
      assert.ok(e instanceof ErroApiFunil)
      assert.match(e.message, /Tente novamente/)
      assert.ok(!e.message.includes('<html>'))
      return true
    })
  })

  it('sem rede: mensagem de conexão', async () => {
    const { api } = montar(new TypeError('fetch failed'))
    await assert.rejects(api.enviar(pedido()), (e: unknown) => {
      assert.ok(e instanceof ErroApiFunil)
      assert.equal(e.message, MSG_SEM_CONEXAO)
      return true
    })
  })

  it('resposta fora do formato (ou com link que não é do WhatsApp) é recusada', async () => {
    for (const corpo of [
      '{}',
      'nao json',
      JSON.stringify({ qualificado: true, codigo: 'ruim', whatsapp_url: null }),
      JSON.stringify({ qualificado: true, codigo: 'GE-4K7Q', whatsapp_url: 'javascript:alert(1)' }),
      JSON.stringify({ qualificado: true, codigo: 'GE-4K7Q', whatsapp_url: 'https://golpe.com/' }),
    ]) {
      const { api } = montar({ ok: true, status: 200, corpo })
      await assert.rejects(api.enviar(pedido()), ErroApiFunil, corpo)
    }
  })

  it('sem endereço do projeto: avisa que o envio não está disponível, sem chamar a rede', async () => {
    let chamou = false
    const api = criarApiReal({
      urlDoProjeto: '  ',
      fetch: async () => {
        chamou = true
        return { ok: true, status: 200, text: async () => '{}' }
      },
    })
    await assert.rejects(api.enviar(pedido()), /ainda não está disponível/)
    assert.equal(chamou, false)
  })
})

describe('API simulada (só desenvolvimento)', () => {
  const rapida = () => criarApiSimulada({ atrasoMs: 0 })

  it('qualificado: código GE-XXXX e link do WhatsApp fictício com nome, tema, perfil e código', async () => {
    const r = await rapida().enviar(pedido())
    assert.equal(r.qualificado, true)
    assert.match(r.codigo, /^GE-[A-HJKMNP-Z2-9]{4}$/)
    assert.ok(r.whatsapp_url?.startsWith(`https://wa.me/${WHATSAPP_FICTICIO}?text=`))
    const texto = decodeURIComponent(r.whatsapp_url?.split('?text=')[1] ?? '')
    assert.match(texto, /Maria da Silva/)
    assert.match(texto, /MEI na prática/)
    assert.match(texto, /Sou estudante de Ciências Contábeis/)
    assert.ok(texto.includes(r.codigo))
  })

  it('não qualificado: sem link', async () => {
    const r = await rapida().enviar(pedido({ quando: 'pesquisando' }))
    assert.equal(r.qualificado, false)
    assert.equal(r.whatsapp_url, null)
  })

  it('mesmo WhatsApp: mesmo código (ficha atualizada, não duplicada)', async () => {
    const api = rapida()
    const a = await api.enviar(pedido())
    const b = await api.enviar(pedido({ nome: 'Maria Souza' }))
    assert.equal(a.codigo, b.codigo)
  })

  it('6º envio da sessão é recusado com mensagem amigável', async () => {
    const api = rapida()
    for (let i = 0; i < 5; i++) await api.enviar(pedido({ whatsapp: `(79) 9000${i}-0000` }))
    await assert.rejects(api.enviar(pedido()), (e: unknown) => {
      assert.ok(e instanceof ErroApiFunil)
      assert.equal(e.status, 429)
      return true
    })
  })

  it('campo isca preenchido: resposta de "sucesso" sem link', async () => {
    const r = await rapida().enviar({ ...pedido(), site_empresa: 'http://spam' })
    assert.equal(r.qualificado, false)
    assert.equal(r.whatsapp_url, null)
  })

  it('código sorteado nunca tem I, L, O, 0 ou 1', () => {
    for (let i = 0; i < 2000; i++) assert.doesNotMatch(sortearCodigoSimulado().slice(3), /[ILO01]/)
  })
})
