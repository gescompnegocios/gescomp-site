import { Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { VIDEO } from '@/config/pagina-inicial'
import { useConfiguracaoPublica } from '@/features/contato/useWhatsAppDasMentorias'
import { enderecoDoVideo, lerVideoPublico, respostaEhVideo } from '@/lib/video'

type Estado = 'verificando' | 'disponivel' | 'indisponivel'

const CAPA = '/img/video-capa.webp'
const fonteInicial = enderecoDoVideo(import.meta.env.VITE_VIDEO_URL)

/**
 * Vídeo de apresentação, em formato vertical (9:16), sem baixar nada antes do clique:
 * `preload="none"`, capa e um botão de assistir. O arquivo não faz parte do repositório; se ele
 * não existir (ainda), a página mostra a capa com o aviso "Vídeo de apresentação em breve".
 */
export function VideoApresentacao() {
  const { data } = useConfiguracaoPublica()
  const linkPublico = lerVideoPublico(data, window.location.origin)
  const url = linkPublico ?? fonteInicial.url
  const confirmado = Boolean(linkPublico) || fonteInicial.confirmado
  const [estadoLocal, setEstado] = useState<Estado>(fonteInicial.confirmado ? 'disponivel' : 'verificando')
  const [iniciado, setIniciado] = useState(false)
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (confirmado) return
    const controle = new AbortController()
    fetch(url, { method: 'HEAD', signal: controle.signal })
      .then(async (resposta) => {
        const ehVideo = respostaEhVideo(resposta.status, resposta.headers.get('content-type'))
        // Lê o corpo (vazio num HEAD) para o navegador encerrar o pedido sem marcá-lo como cancelado.
        await resposta.arrayBuffer().catch(() => undefined)
        setEstado(ehVideo ? 'disponivel' : 'indisponivel')
      })
      .catch((erro: unknown) => {
        if (!(erro instanceof DOMException && erro.name === 'AbortError')) setEstado('indisponivel')
      })
    return () => controle.abort()
  }, [confirmado, url])

  const estado = confirmado ? 'disponivel' : estadoLocal

  function assistir() {
    setIniciado(true)
    video.current?.play().catch(() => {
      // Se o navegador recusar o play automático, os controles ficam visíveis para a pessoa tentar.
    })
  }

  return (
    <figure className="mx-auto w-full max-w-[19rem] sm:max-w-80 lg:mx-0 lg:ml-auto">
      <div className="relative aspect-9/16 overflow-hidden rounded-card bg-petroleo-escuro shadow-elevada">
        <img
          src={CAPA}
          alt={VIDEO.altDaCapa}
          width={432}
          height={768}
          decoding="async"
          loading={window.matchMedia('(min-width: 64rem)').matches ? 'eager' : 'lazy'}
          className="absolute inset-0 size-full object-cover"
        />

        {estado === 'disponivel' ? (
          <>
            <video
              ref={video}
              src={url}
              poster={CAPA}
              preload="none"
              playsInline
              controls={iniciado}
              aria-label={VIDEO.titulo}
              onPlay={() => setIniciado(true)}
              className="absolute inset-0 size-full bg-petroleo-escuro object-cover"
            />
            {iniciado ? null : (
              <button
                type="button"
                onClick={assistir}
                aria-label={VIDEO.botaoAssistir}
                className="group absolute inset-0 flex items-end justify-start bg-petroleo-escuro/10 p-4 text-left text-white focus-visible:outline-offset-[-6px] focus-visible:outline-white"
              >
                <span className="flex min-h-14 items-center gap-3 rounded-botao bg-laranja px-5 font-semibold text-petroleo-escuro transition-colors group-hover:bg-laranja-hover">
                  <Play className="size-5 fill-current" aria-hidden="true" />
                  Assistir
                </span>
              </button>
            )}
          </>
        ) : null}

        {estado === 'indisponivel' ? (
          <p className="absolute inset-x-0 bottom-0 bg-petroleo-escuro px-5 py-4 font-semibold text-white">
            {VIDEO.emBreve}
          </p>
        ) : null}
      </div>

      {estado === 'disponivel' ? (
        <details className="mt-3 text-texto-2">
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-petroleo underline underline-offset-4">
            Ler o resumo do vídeo
          </summary>
          <p className="pb-2 text-[0.9375rem] leading-relaxed">{VIDEO.resumo}</p>
        </details>
      ) : null}
    </figure>
  )
}
