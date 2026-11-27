import test from 'node:test'
import assert from 'node:assert/strict'
import { verificar } from './verificar-integracao.mjs'

const url = 'https://project.supabase.co'
const origin = 'https://site.example'
const key = 'sb_publishable_test'

test('verifica somente GET e OPTIONS e aceita configuração segura', async () => {
  const chamadas = []
  const fetch = async (endereco, opcoes) => {
    chamadas.push({ endereco, ...opcoes })
    if (endereco.endsWith('/auth/v1/settings'))
      return new Response(JSON.stringify({ disable_signup: true }))
    if (opcoes.method === 'OPTIONS')
      return new Response(null, {
        status: opcoes.headers.Origin === origin ? 204 : 403,
        headers: opcoes.headers.Origin === origin ? { 'access-control-allow-origin': origin } : {},
      })
    return new Response(null, { status: opcoes.headers.apikey ? 405 : 401 })
  }
  const resultado = await verificar({ url, origin, key, fetch })
  assert.equal(resultado.ok, true)
  assert.equal(chamadas.length, 23)
  assert.ok(
    chamadas.every(
      (c) => ['GET', 'OPTIONS'].includes(c.method) && c.redirect === 'error' && c.signal,
    ),
  )
  assert.equal(chamadas.filter((c) => c.method === 'GET' && c.headers.apikey).length, 7)
})

test('configuração ausente falha sem acessar rede', async () => {
  const resultado = await verificar({ fetch: () => assert.fail('rede acessada') })
  assert.equal(resultado.ok, false)
})

test('resposta insegura e erro de rede são pendências sem expor segredo', async () => {
  const resultado = await verificar({
    url,
    origin,
    key,
    fetch: async () => {
      throw new Error(key)
    },
  })
  assert.equal(resultado.ok, false)
  assert.ok(!JSON.stringify(resultado).includes(key))
})
