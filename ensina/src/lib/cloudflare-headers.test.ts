import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gerarCabecalhos } from '../../scripts/cloudflare-headers.ts'

const template = readFileSync(
  new URL('../../scripts/cloudflare-headers.template', import.meta.url),
  'utf8',
)

test('a CSP de cada build só permite o Supabase configurado', () => {
  const hml = gerarCabecalhos(template, 'https://homologacao.supabase.co/')
  const oficial = gerarCabecalhos(template, 'https://oficial.supabase.co')
  assert.match(hml, /connect-src 'self' https:\/\/homologacao\.supabase\.co /)
  assert.doesNotMatch(hml, /oficial\.supabase\.co|mbeeksbnnabszuqzbyvu|SUPABASE_ORIGIN/)
  assert.doesNotMatch(oficial, /homologacao\.supabase\.co|SUPABASE_ORIGIN/)
  assert.match(hml, /frame-ancestors 'none'/)
  assert.match(hml, /X-Robots-Tag: noindex, nofollow/)
})

test('sem banco no build, não abre outro destino na CSP', () => {
  const local = gerarCabecalhos(template)
  assert.match(local, /connect-src 'self' https:\/\/www\.facebook\.com /)
  assert.doesNotMatch(local, /supabase\.co|SUPABASE_ORIGIN/)
})

test('a origem configurada não aceita credenciais, curingas ou sintaxe de CSP', () => {
  for (const v of [
    'https://usuario:senha@projeto.supabase.co',
    'http://projeto.supabase.co',
    'https://projeto.supabase.co/?a=1',
    'https://projeto.supabase.co/auth',
    'https://*.supabase.co',
    'https://projeto.supabase.co;script-src',
  ]) {
    assert.throws(() => gerarCabecalhos(template, v), /VITE_SUPABASE_URL/)
  }
  assert.match(gerarCabecalhos(template, 'http://127.0.0.1:54321'), /127\.0\.0\.1:54321/)
})
