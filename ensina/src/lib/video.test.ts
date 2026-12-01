/** Testes da escolha do endereço do vídeo e da checagem de que o arquivo existe de verdade. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  VIDEO_PADRAO,
  enderecoDoVideo,
  respostaEhVideo,
  lerVideoPublico,
  lerVideoDaVslPublico,
  videoDaVslPermitido,
} from './video.ts'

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

describe('lerVideoPublico', () => {
  it('aceita mídia HTTPS da própria origem', () => {
    const origem = 'https://ensina.example.test'
    const url = origem + '/apresentacao.mp4'
    assert.equal(lerVideoPublico({ video_apresentacao_url: url }, origem), url)
  })

  it('rejeita configurações e origens inválidas', () => {
    const origem = 'https://ensina.example.test'
    for (const valor of [
      null,
      {},
      { video_apresentacao_url: 42 },
      { video_apresentacao_url: 'http://ensina.example.test/apresentacao.mp4' },
      { video_apresentacao_url: 'https://user@ensina.example.test/apresentacao.mp4' },
      { video_apresentacao_url: 'https://cdn.example.test/apresentacao.mp4' },
      { video_apresentacao_url: origem + '/apresentacao.html' },
    ]) {
      assert.equal(lerVideoPublico(valor, origem), undefined)
    }
  })
})

describe('Vídeo inicial da VSL', () => {
  const origem = 'https://ensina.example.test'
  const loopback = 'http://127.0.0.1:4288'
  it('lê só o campo público de apresentação e aceita um arquivo HTTPS do próprio site', () => {
    const apresentacao = origem + '/videos/abertura.MP4'
    const convencimento = origem + '/videos/questionario.webm'
    assert.equal(
      lerVideoDaVslPublico(
        {
          video_apresentacao_url: apresentacao,
          video_convencimento_url: convencimento,
        },
        origem,
      ),
      apresentacao,
    )
    assert.equal(
      lerVideoDaVslPublico({ video_convencimento_url: convencimento }, origem),
      undefined,
    )
    assert.equal(lerVideoDaVslPublico({ video_apresentacao_url: null }, origem), undefined)
  })
  it('não permite link privado, embed, outro domínio ou HTTP em um site publicado', () => {
    for (const valor of [
      'https://cdn.example.test/video.mp4',
      'https://youtube.com/watch?v=000',
      'javascript:alert(1)',
      '//ensina.example.test/video.mp4',
      origem + '/abertura',
      origem + '/abertura.mp4?assinatura=privada',
      origem + '/abertura.webm#t=30',
      'https://usuario@ensina.example.test/video.webm',
      'http://ensina.example.test/video.mp4',
    ])
      assert.equal(videoDaVslPermitido(valor, origem), undefined)
  })
  it('aceita HTTP somente na mesma origem loopback da prévia, inclusive o arquivo já carregado', () => {
    assert.equal(videoDaVslPermitido(loopback + '/teste.webm', loopback), undefined)
    assert.equal(
      videoDaVslPermitido(loopback + '/teste.webm', loopback, true),
      loopback + '/teste.webm',
    )
    assert.equal(
      videoDaVslPermitido(loopback + '/compra/midia', loopback, true),
      loopback + '/compra/midia',
    )
    assert.equal(videoDaVslPermitido('http://localhost:4288/teste.webm', loopback, true), undefined)
    assert.equal(videoDaVslPermitido('http://127.0.0.1:4289/teste.webm', loopback, true), undefined)
    assert.equal(
      videoDaVslPermitido('http://rede-local.test/teste.webm', 'http://rede-local.test', true),
      undefined,
    )
    assert.equal(videoDaVslPermitido(loopback + '/compra/midia?x=1', loopback, true), undefined)
  })
})
