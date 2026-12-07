import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { CONTEUDO_SEUS_DIREITOS, PRAZO_DE_RESPOSTA_DIAS, TIPOS_DE_PEDIDO } from './conteudo.ts'
import { criarApiTitular, ErroPedidoTitular, FORMULARIO_VAZIO, validarFormulario, type FetchLike } from './pedido.ts'

const preenchido = { ...FORMULARIO_VAZIO, nome: ' Maria Souza ', email: ' maria@example.test ', tipo: 'correcao', descricao: ' corrigir ' }

function fetchFalso(status: number, corpo: unknown) {
  const chamadas: { url: string; init: Parameters<FetchLike>[1] }[] = []
  const fetch: FetchLike = async (url, init) => {
    chamadas.push({ url, init })
    return { ok: status >= 200 && status < 300, status, text: async () => (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)) }
  }
  return { fetch, chamadas }
}

describe('validarFormulario', () => {
  it('aceita o formulário preenchido e a descrição vazia', () => {
    assert.deepEqual(validarFormulario(preenchido), {})
    assert.deepEqual(validarFormulario({ ...preenchido, descricao: '' }), {})
  })
  it('aponta cada campo com problema', () => {
    const erros = validarFormulario({ ...FORMULARIO_VAZIO, email: 'x', descricao: 'a'.repeat(1001) })
    assert.deepEqual(Object.keys(erros).sort(), ['descricao', 'email', 'nome', 'tipo'])
  })
})

describe('texto da página', () => {
  it('traz os 7 tipos de pedido e o prazo de 15 dias', () => {
    assert.equal(TIPOS_DE_PEDIDO.length, 7)
    assert.equal(PRAZO_DE_RESPOSTA_DIAS, 15)
    assert.match(CONTEUDO_SEUS_DIREITOS.prazo[0], /até 15 dias/)
    assert.doesNotMatch(JSON.stringify(CONTEUDO_SEUS_DIREITOS), /A DEFINIR|CONFIRMAR/)
  })
})

describe('criarApiTitular', () => {
  it('envia os campos aparados, com a isca, e devolve o protocolo', async () => {
    const { fetch, chamadas } = fetchFalso(200, { ok: true, protocolo: 'A1B2C3D4' })
    const protocolo = await criarApiTitular({ urlDoProjeto: 'https://p.supabase.co/', chavePublica: 'pub', fetch }).enviar(preenchido)
    assert.equal(protocolo, 'A1B2C3D4')
    assert.equal(chamadas[0]?.url, 'https://p.supabase.co/functions/v1/titular-pedido')
    assert.deepEqual(JSON.parse(chamadas[0]?.init.body ?? ''), {
      nome: 'Maria Souza', email: 'maria@example.test', tipo: 'correcao', descricao: 'corrigir', site_empresa: '',
    })
    assert.equal(chamadas[0]?.init.headers.apikey, 'pub')
  })
  it('mostra a mensagem do servidor (ex.: limite) e uma geral quando não há', async () => {
    await assert.rejects(
      criarApiTitular({ urlDoProjeto: 'https://p.supabase.co', fetch: fetchFalso(429, { erro: 'Aguarde um pouco.' }).fetch }).enviar(preenchido),
      (e: unknown) => e instanceof ErroPedidoTitular && e.message === 'Aguarde um pouco.',
    )
    await assert.rejects(
      criarApiTitular({ urlDoProjeto: 'https://p.supabase.co', fetch: fetchFalso(500, '<html>').fetch }).enviar(preenchido),
      /Não foi possível enviar seu pedido/,
    )
  })
  it('resposta sem protocolo válido, rede fora e ambiente sem Supabase viram erro em português', async () => {
    await assert.rejects(
      criarApiTitular({ urlDoProjeto: 'https://p.supabase.co', fetch: fetchFalso(200, { ok: true }).fetch }).enviar(preenchido),
      ErroPedidoTitular,
    )
    await assert.rejects(
      criarApiTitular({ urlDoProjeto: 'https://p.supabase.co', fetch: async () => Promise.reject(new Error('rede')) }).enviar(preenchido),
      /Sem conexão/,
    )
    await assert.rejects(criarApiTitular({ urlDoProjeto: '', fetch: fetchFalso(200, {}).fetch }).enviar(preenchido), /ainda não está disponível/)
  })
})
