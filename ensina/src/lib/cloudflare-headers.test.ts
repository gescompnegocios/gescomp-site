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

test('o HTML sempre revalida e as áreas privadas nunca ficam em cache', () => {
  const saida = gerarCabecalhos(template)
  const regra = (caminho: string) =>
    saida.split(/\r?\n\r?\n/).find((b) => b.split(/\r?\n/).some((l) => l === caminho)) ?? ''
  for (const caminho of ['/', '/index.html'])
    assert.match(regra(caminho), /Cache-Control: no-cache/, caminho)
  for (const caminho of [
    '/aluno',
    '/aluno/*',
    '/painel',
    '/painel/*',
    '/cadastro',
    '/cadastro/*',
    '/entrar',
    '/esqueci-a-senha',
    '/redefinir-senha',
  ])
    assert.match(regra(caminho), /Cache-Control: no-store/, caminho)
  // Só arquivos com hash ou fontes ficam em cache longo.
  assert.doesNotMatch(regra('/'), /immutable/)
  assert.match(regra('/assets/*'), /immutable/)
  assert.match(saida, /X-Frame-Options: DENY/)
  assert.match(saida, /Strict-Transport-Security: max-age=\d{8,}/)
  assert.match(saida, /Permissions-Policy: camera=\(\), microphone=\(\), geolocation=\(\)/)
  assert.match(saida, /Referrer-Policy: strict-origin-when-cross-origin/)
  assert.doesNotMatch(saida, /script-src[^;]*'unsafe-(inline|eval)'/)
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
