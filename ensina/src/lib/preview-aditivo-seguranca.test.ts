import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../../scripts/preview-aditivo.mjs', import.meta.url))

test('a prévia local recusa senha de administrador vazia ou curta antes de abrir a porta', () => {
  for (const senha of ['', 'curta', '12345678901']) {
    const r = spawnSync(process.execPath, [script], {
      encoding: 'utf8',
      timeout: 30_000,
      env: { ...process.env, GESCOMP_ADMIN_TESTE: senha, GESCOMP_PREVIEW_PORT: '5392' },
    })
    assert.notEqual(r.status, 0, `senha "${senha}" não pode iniciar a prévia`)
    assert.match(r.stderr, /GESCOMP_ADMIN_TESTE deve ter 12 caracteres/)
  }
})

test('os servidores locais ficam presos ao loopback e não guardam senha fixa', () => {
  const pasta = new URL('../../scripts/', import.meta.url)
  for (const nome of ['preview-aditivo.mjs', 'checkout-local.mjs', 'ponte-checkout-hml.mjs']) {
    const codigo = readFileSync(new URL(nome, pasta), 'utf8')
    assert.doesNotMatch(codigo, /0\.0\.0\.0|host:\s*(true|'::'|"::")/, nome)
    assert.doesNotMatch(codigo, /(senha|password|admin)\w*\s*[:=]\s*['"][^'"\s]{4,}['"]/i, nome)
  }
  const preview = readFileSync(new URL('preview-aditivo.mjs', pasta), 'utf8')
  assert.match(preview, /const host = '127\.0\.0\.1'/)
  assert.match(preview, /const rede = \{ host,port:porta,strictPort:true \}/)
  assert.match(preview, /server:rede/)
  assert.match(preview, /preview:rede/)
  assert.match(preview, /req\.headers\.host !== new URL\(origem\)\.host/)
  assert.match(preview, /req\.method === 'POST' && req\.headers\.origin !== origem/)
  assert.match(preview, /HttpOnly; SameSite=Lax/)
})
