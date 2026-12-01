import { BotaoDoFunil } from './BotaoDoFunil'
import { ABERTURA, PROPOSTA } from '@/config/pagina-inicial'
import { useEffect, useState } from 'react'
import { Conteiner } from './Secao'
import { VideoApresentacao } from './VideoApresentacao'

/** 1. Abertura: a proposta em poucas palavras, o vídeo e o botão. */
export function Abertura() {
  const preview = import.meta.env.DEV && import.meta.env.VITE_CHECKOUT_LOCAL === 'true'
  const [video, setVideo] = useState<string | null>(null)
  useEffect(() => {
    if (!preview) return
    const trabalho = new AbortController()
    void fetch('/compra/video', { signal: trabalho.signal })
      .then(async (resposta) => resposta.ok ? resposta.json() : null)
      .then((dados) => setVideo(dados?.url ?? null))
      .catch(() => {})
    return () => trabalho.abort()
  }, [preview])
  return (
    <section aria-labelledby="abertura-titulo" className="bg-chao pt-10 pb-16 sm:pt-16 sm:pb-24">
      <Conteiner className="grid gap-x-16 gap-y-12 lg:grid-cols-12">
        <div className={preview && !video ? 'lg:col-span-10 lg:row-start-1' : 'lg:col-span-7 lg:row-start-1'}>
          <p className="text-sm font-semibold tracking-[0.08em] text-petroleo uppercase">
            {ABERTURA.identificacao}
          </p>
          <h1
            id="abertura-titulo"
            className="mt-5 font-titulo text-[clamp(2.5rem,6.4vw,4.75rem)] leading-[1.02] font-extrabold tracking-tight"
          >
            {preview ? 'Mentoria contábil na prática' : <>{ABERTURA.tituloInicio}{' '}
            <span className="text-petroleo">
              {ABERTURA.tituloMeio}{' '}
              <span className="underline decoration-laranja decoration-[0.09em] underline-offset-[0.14em]">
                {ABERTURA.tituloDestaque}
              </span>
            </span></>}
          </h1>
          <p className="mt-6 max-w-[36rem] text-lg text-texto-2 sm:text-xl">
            {preview ? 'Encontros individuais e online para trabalhar dúvidas e situações reais da rotina contábil, por tema.' : ABERTURA.subtitulo}
          </p>
          <div className="mt-8">
            {preview ? <a href="#formatos" className="inline-flex min-h-11 items-center rounded-lg bg-petroleo-escuro px-5 py-3 font-semibold text-white">Ver formatos e valores</a> : <BotaoDoFunil>{ABERTURA.botao}</BotaoDoFunil>}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4 lg:col-span-7 lg:row-start-2 lg:self-end">
          {PROPOSTA.map((ponto) => (
            <div key={ponto.titulo} className="border-t-2 border-petroleo-escuro pt-4">
              <dt className="font-titulo text-lg leading-snug font-bold text-petroleo-escuro">
                {ponto.titulo}
              </dt>
              <dd className="mt-1.5 text-[0.9375rem] leading-snug text-texto-2">{ponto.texto}</dd>
            </div>
          ))}
        </dl>

        {(!preview || video) && <div className="lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1">
          {preview && video ? <video src={video} controls preload="none" className="w-full rounded-lg" aria-label="Apresentação da mentoria" /> : <VideoApresentacao />}
        </div>}
      </Conteiner>
    </section>
  )
}
