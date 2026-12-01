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

it('persiste apenas o vídeo principal no armazenamento da prévia e permite limpar o link', async () => {
  const itens = new Map<string, string>()
  const armazenamento = {
    getItem: (chave: string) => itens.get(chave) ?? null,
    setItem: (chave: string, valor: string) => {
      itens.set(chave, valor)
    },
  }
  const opcoes = { atrasoMs: 0, armazenamento }
  const primeira = criarApiSimulada(opcoes)
  const video = 'http://127.0.0.1:4288/videos/abertura.mp4'
  const inicial = await primeira.lerConfiguracoes()
  await primeira.salvarConfiguracoes({
    video_apresentacao_url: video,
    video_convencimento_url: 'https://ensina.example.com/questionario.mp4',
  })
  const segunda = criarApiSimulada(opcoes)
  assert.equal((await segunda.lerConfiguracoes()).video_apresentacao_url, video)
  assert.equal(
    (await segunda.lerConfiguracoes()).video_convencimento_url,
    inicial.video_convencimento_url,
  )
  assert.equal(
    (await segunda.salvarConfiguracoes({ empresa_nome: 'Empresa exemplo' })).video_apresentacao_url,
    video,
  )
  await segunda.salvarConfiguracoes({ video_apresentacao_url: null })
  assert.equal((await primeira.lerConfiguracoes()).video_apresentacao_url, null)
  assert.equal((await criarApiSimulada(opcoes).lerConfiguracoes()).video_apresentacao_url, null)
})

it('não reporta sucesso se o navegador bloquear a persistência do vídeo na prévia', async () => {
  const armazenamento = {
    getItem: () => null,
    setItem: () => {
      throw new Error('storage bloqueado')
    },
  }
  const api = criarApiSimulada({ atrasoMs: 0, armazenamento })
  const atual = (await api.lerConfiguracoes()).video_apresentacao_url
  await assert.rejects(
    api.salvarConfiguracoes({
      video_apresentacao_url: 'http://127.0.0.1:4288/videos/exemplo.webm',
    }),
    /Não foi possível guardar o vídeo da VSL/,
  )
  assert.equal((await api.lerConfiguracoes()).video_apresentacao_url, atual)
})
