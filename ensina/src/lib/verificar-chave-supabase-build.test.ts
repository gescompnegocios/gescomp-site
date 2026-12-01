import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import test from 'node:test'
import type { Plugin, ResolvedConfig } from 'vite'
import {
  chavePublicaDoSupabase,
  VARIAVEIS_DE_DEMONSTRACAO,
  verificarChaveSupabaseBuild,
} from './verificar-chave-supabase-build.ts'

function chaveLegada(role: string) {
  const payload = Buffer.from(JSON.stringify({ role })).toString('base64url')
  return 'fixture.' + payload + '.fixture'
}

test('reconhece somente chaves publishable e JWT legados com papel anon', () => {
  for (const chave of ['sb_publishable_teste-local', chaveLegada('anon')]) {
    assert.equal(chavePublicaDoSupabase(chave), true)
  }
  for (const chave of [
    'sb_secret_ficticia',
    chaveLegada('service_role'),
    chaveLegada('authenticated'),
    'a.payload-sem-json.z',
    'texto-avulso',
  ]) {
    assert.equal(chavePublicaDoSupabase(chave), false)
  }
})

test('o build bloqueia qualquer modo de demonstração; o servidor de desenvolvimento os permite', () => {
  const hook = verificarChaveSupabaseBuild().configResolved as Extract<
    NonNullable<Plugin['configResolved']>,
    (...args: never[]) => unknown
  >
  const base = { BASE_URL: '/', MODE: 'production', DEV: false, PROD: true }
  const config = (command: 'build' | 'serve', extra: Record<string, string>) =>
    ({ command, env: { ...base, ...extra } }) as unknown as ResolvedConfig
  for (const nome of VARIAVEIS_DE_DEMONSTRACAO) {
    assert.throws(
      () => Reflect.apply(hook, null, [config('build', { [nome]: 'true' })]),
      (erro: Error) => erro.message.includes(nome) && /demonstra/.test(erro.message),
      nome,
    )
    assert.doesNotThrow(() => Reflect.apply(hook, null, [config('serve', { [nome]: 'true' })]))
    assert.doesNotThrow(() => Reflect.apply(hook, null, [config('build', { [nome]: '' })]))
    assert.doesNotThrow(() => Reflect.apply(hook, null, [config('build', { [nome]: 'false' })]))
  }
  assert.throws(
    () => Reflect.apply(hook, null, [config('build', { VITE_AUTH_SIMULADA: ' TRUE ' })]),
    /VITE_AUTH_SIMULADA/,
  )
  assert.doesNotThrow(() => Reflect.apply(hook, null, [config('build', {})]))
})

test('o Vite bloqueia valor administrativo sem registrar a chave e permite config ausente', () => {
  // O plugin possui um hook direto, sem o objeto opcional de ordenacao do Rollup.
  const hook = verificarChaveSupabaseBuild().configResolved as Extract<
    NonNullable<Plugin['configResolved']>,
    (...args: never[]) => unknown
  >
  const config = (env: ResolvedConfig['env']) => ({ env }) as ResolvedConfig
  const semChave = { BASE_URL: '/', MODE: 'production', DEV: false, PROD: true }
  const url = 'https://homologacao.supabase.co'
  const supabaseKey = (chave: string) =>
    config({ ...semChave, VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: chave })
  assert.throws(
    () => Reflect.apply(hook, null, [config({ ...semChave, VITE_SUPABASE_URL: url })]),
    /falta VITE_SUPABASE_ANON_KEY/,
  )
  assert.throws(
    () =>
      Reflect.apply(hook, null, [
        config({ ...semChave, VITE_SUPABASE_ANON_KEY: 'sb_publishable_ficticia' }),
      ]),
    /falta VITE_SUPABASE_URL/,
  )
  assert.doesNotThrow(() => Reflect.apply(hook, null, [config(semChave)]))
  assert.doesNotThrow(() => Reflect.apply(hook, null, [supabaseKey('sb_publishable_ficticia')]))
  const chave = 'sb_secret_ficticia'
  assert.throws(
    () => Reflect.apply(hook, null, [supabaseKey(chave)]),
    (erro: Error) => /VITE_SUPABASE_ANON_KEY/.test(erro.message) && !erro.message.includes(chave),
  )
})
