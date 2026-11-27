import assert from 'node:assert/strict'
import { it } from 'node:test'
import { mudancasDeVideos } from './video-config.ts'
import { mudancasPermitidas } from './api.ts'
import { lerConfiguracoes } from './api-real.ts'
import { criarApiSimulada } from './api-simulada.ts'

it('valida os dois videos e transforma vazio em null', () => {
  const origem = 'https://ensina.example.com'
  const url = `${origem}/video.mp4`
  assert.deepEqual(mudancasDeVideos({ apresentacao: url, convencimento: '  ' }, origem), {
    video_apresentacao_url: url,
    video_convencimento_url: null,
  })
  assert.equal(
    mudancasDeVideos(
      { apresentacao: 'http://ensina.example.com/v.mp4', convencimento: '' },
      origem,
    ),
    null,
  )
  assert.equal(
    mudancasDeVideos(
      { apresentacao: '', convencimento: 'https://outro.example.com/v.mp4' },
      origem,
    ),
    null,
  )
})

it('le e preserva os videos na API real e na simulacao', async () => {
  const mudancas = {
    video_apresentacao_url: 'https://ensina.example.com/a.mp4',
    video_convencimento_url: null,
  }
  assert.deepEqual(mudancasPermitidas(mudancas), mudancas)
  assert.equal(lerConfiguracoes(mudancas)?.video_apresentacao_url, mudancas.video_apresentacao_url)
  const api = criarApiSimulada()
  await api.salvarConfiguracoes(mudancas)
  assert.equal(
    (await api.lerConfiguracoes()).video_apresentacao_url,
    mudancas.video_apresentacao_url,
  )
  await api.salvarConfiguracoes({ video_apresentacao_url: null })
  assert.equal((await api.lerConfiguracoes()).video_apresentacao_url, null)
})
