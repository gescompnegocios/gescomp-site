import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { videoParaSalvar } from './video-por-tema.ts'

test('aceita vídeo seguro da mesma origem ou limpa o campo', () => {
  assert.equal(videoParaSalvar('  https://site.test/a.webm  ', 'https://site.test'), 'https://site.test/a.webm')
  assert.equal(videoParaSalvar(' ', 'https://site.test'), null)
  assert.throws(() => videoParaSalvar('https://outro.test/a.mp4', 'https://site.test'))
  assert.throws(() => videoParaSalvar('https://site.test/a.html', 'https://site.test'))
})
