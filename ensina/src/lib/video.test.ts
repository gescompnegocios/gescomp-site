/** Testes da escolha do endereço do vídeo e da checagem de que o arquivo existe de verdade. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { VIDEO_PADRAO, enderecoDoVideo, respostaEhVideo } from './video.ts'

describe('enderecoDoVideo', () => {
  it('usa a variável quando ela traz um endereço https ou um caminho do próprio site', () => {
    assert.deepEqual(enderecoDoVideo('https://cdn.exemplo.com/v.mp4'), {
      url: 'https://cdn.exemplo.com/v.mp4',
      confirmado: true,
    })
    assert.deepEqual(enderecoDoVideo('/videos/abertura.mp4'), {
      url: '/videos/abertura.mp4',
      confirmado: true,
    })
  })

  it('sem variável (ou com valor estranho) cai no arquivo padrão, que ainda precisa ser conferido', () => {
    assert.deepEqual(enderecoDoVideo(undefined), { url: VIDEO_PADRAO, confirmado: false })
    assert.deepEqual(enderecoDoVideo('  '), { url: VIDEO_PADRAO, confirmado: false })
    assert.deepEqual(enderecoDoVideo('javascript:alert(1)'), {
      url: VIDEO_PADRAO,
      confirmado: false,
    })
    assert.deepEqual(enderecoDoVideo('//outro.site/v.mp4'), {
      url: VIDEO_PADRAO,
      confirmado: false,
    })
  })
})

describe('respostaEhVideo', () => {
  it('só aceita resposta bem-sucedida com tipo de vídeo', () => {
    assert.equal(respostaEhVideo(200, 'video/mp4'), true)
    assert.equal(respostaEhVideo(206, 'video/webm; codecs=vp9'), true)
  })

  it('recusa a página de fallback do app (HTML com status 200) e erros', () => {
    assert.equal(respostaEhVideo(200, 'text/html; charset=utf-8'), false)
    assert.equal(respostaEhVideo(404, 'video/mp4'), false)
    assert.equal(respostaEhVideo(200, null), false)
  })
})
