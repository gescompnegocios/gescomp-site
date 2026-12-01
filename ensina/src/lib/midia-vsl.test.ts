import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { conferirArquivoDaVsl, LIMITE_VIDEO_VSL } from './midia-vsl.ts'

describe('escolha de arquivo da VSL', () => {
  it('reconhece MP4 e WebM mesmo quando o navegador não informa o MIME', () => {
    assert.deepEqual(conferirArquivoDaVsl({ name: 'VSL.MP4', size: 1, type: '' }), {
      valido: true,
      tipo: 'video/mp4',
    })
    assert.deepEqual(
      conferirArquivoDaVsl({ name: 'Abertura.webm', size: 200, type: 'video/webm' }),
      { valido: true, tipo: 'video/webm' },
    )
  })
  it('recusa sufixos e tipos incompatíveis', () => {
    assert.equal(
      conferirArquivoDaVsl({ name: 'vsl.mov', size: 200, type: 'video/quicktime' }).valido,
      false,
    )
    assert.equal(
      conferirArquivoDaVsl({ name: 'vsl.mp4', size: 200, type: 'text/html' }).valido,
      false,
    )
  })
  it('recusa arquivo vazio e arquivo além do limite do servidor', () => {
    assert.equal(conferirArquivoDaVsl({ name: 'vsl.webm', size: 0, type: '' }).valido, false)
    assert.equal(
      conferirArquivoDaVsl({ name: 'vsl.webm', size: LIMITE_VIDEO_VSL + 1, type: '' }).valido,
      false,
    )
    assert.equal(
      conferirArquivoDaVsl({ name: 'vsl.webm', size: LIMITE_VIDEO_VSL, type: '' }).valido,
      true,
    )
  })
})
