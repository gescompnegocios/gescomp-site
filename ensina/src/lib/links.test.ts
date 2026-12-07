import assert from 'node:assert/strict'
import test from 'node:test'
import { destinoDeTextoPermitido, linkHttpsSeguro, linkWaMeSeguro } from './links.ts'

test('link de reunião: aceita https e recusa javascript:, data:, http e credenciais', () => {
  assert.equal(linkHttpsSeguro('https://zoom.us/j/123'), 'https://zoom.us/j/123')
  assert.equal(linkHttpsSeguro('  https://meet.google.com/abc  '), 'https://meet.google.com/abc')
  for (const ruim of [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'http://zoom.us/j/1',
    'https://user:senha@zoom.us/j/1',
    '//evil.test/x',
    '/aluno',
    '',
    null,
    undefined,
    42,
  ]) {
    assert.equal(linkHttpsSeguro(ruim), null, String(ruim))
  }
})

test('links dos textos legais: interno, mailto e https; nunca javascript:, data:, http ou barra dupla', () => {
  for (const bom of ['/privacidade', '/privacidade/seus-direitos#x', 'mailto:a@b.test', 'https://gescomp.test/x']) {
    assert.equal(destinoDeTextoPermitido(bom), true, bom)
  }
  for (const ruim of [
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html,x',
    'http://gescomp.test',
    '//evil.test',
    '/\\evil.test',
    '/\t/evil.test',
    '/\n/evil.test',
    'https://a.test\\@evil.test',
    'vbscript:x',
    '',
  ]) {
    assert.equal(destinoDeTextoPermitido(ruim), false, JSON.stringify(ruim))
  }
})

test('link de WhatsApp do convite: só https://wa.me', () => {
  assert.match(linkWaMeSeguro('https://wa.me/5579900000012?text=oi') ?? '', /^https:\/\/wa\.me\/55/)
  for (const ruim of [
    'https://golpe.test/5579900000012',
    'https://wa.me.golpe.test/55',
    'javascript:alert(1)',
    'http://wa.me/55',
  ]) {
    assert.equal(linkWaMeSeguro(ruim), null, ruim)
  }
})
