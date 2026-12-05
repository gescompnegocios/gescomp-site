import { FileVideo, Film, Upload } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { classesDoBotao } from '@/components/ui/botao-classes'
import { Input } from '@/components/ui/Input'
import { PREVIA_LOCAL_DA_MENTORIA } from '@/config/ambiente'
import { ROTAS } from '@/config/rotas'
import { ACEITE_VIDEO_VSL, conferirArquivoDaVsl } from '@/lib/midia-vsl'
import {
  autorizarEnvioDaPrevia,
  CHAVE_DA_VSL_ADMIN,
  CHAVE_DA_VSL_PUBLICA,
  enderecoDaMidia,
  enviarMidiaDaVsl,
  ErroDaMidiaDaPrevia,
  MIDIA_HOSPEDADA_HML,
  useAcessoDaMidia,
  useMidiaDaVslPublica,
} from './midia-vsl-previa'
import type { Configuracoes } from './tipos'

type Rascunho = {
  arquivo: File
  objeto: string
  estado: 'carregando' | 'pronto' | 'erro'
}

const classeDoPlayer =
  'mx-auto max-h-[min(24rem,55dvh)] w-full rounded-botao bg-petroleo-escuro object-contain'
const classeDoErro = 'rounded-botao border-l-4 border-erro bg-erro-fundo p-3 text-sm text-erro'

function tamanhoEmMb(bytes: number): string {
  const tamanho = bytes / 1024 / 1024
  return (
    (tamanho < 0.1
      ? 'menos de 0,1'
      : tamanho.toLocaleString('pt-BR', { maximumFractionDigits: 1 })) + ' MB'
  )
}

function VerPaginaDaMentoria() {
  return (
    <a
      className={classesDoBotao('texto')}
      href={ROTAS.inicio + '#topo'}
      target="_blank"
      rel="noreferrer"
    >
      Ver página da mentoria
    </a>
  )
}

function EnvioDaPrevia({ haConfigurado }: { haConfigurado: boolean }) {
  const cliente = useQueryClient()
  const acesso = useAcessoDaMidia()
  const publico = useMidiaDaVslPublica()
  const [rascunho, setRascunho] = useState<Rascunho | null>(null)
  const [arrastando, setArrastando] = useState(false)
  const [operacao, setOperacao] = useState<'autorizando' | 'enviando' | null>(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [mostrarAcesso, setMostrarAcesso] = useState(false)
  const [mostrarSalvo, setMostrarSalvo] = useState(false)
  const [senha, setSenha] = useState('')
  const [erroDeAcesso, setErroDeAcesso] = useState('')
  const solicitacao = useRef<AbortController | null>(null)
  const senhaInput = useRef<HTMLInputElement>(null)
  const escolheu = useRef<HTMLInputElement>(null)
  const objeto = rascunho?.objeto
  const atual = acesso.data?.midia
  const videoSalvo = MIDIA_HOSPEDADA_HML ? atual?.urlAdmin : publico.data ?? (atual ? enderecoDaMidia(atual.revisao) : null)
  const ocupado = operacao !== null

  useEffect(
    () => () => {
      if (objeto) URL.revokeObjectURL(objeto)
    },
    [objeto],
  )

  useEffect(() => () => solicitacao.current?.abort(), [])

  useEffect(() => {
    if (mostrarAcesso) senhaInput.current?.focus()
  }, [mostrarAcesso])

  function selecionar(arquivos: FileList | null) {
    if (ocupado || !arquivos?.length) return
    setErro('')
    setAviso('')
    setMostrarSalvo(false)
    setMostrarAcesso(false)
    setSenha('')
    setErroDeAcesso('')
    const primeiro = arquivos[0]
    const file = arquivos.length === 1 && primeiro ? primeiro : null
    if (!file) {
      setRascunho(null)
      setErro('Escolha só um vídeo por vez.')
      return
    }
    const conferido = conferirArquivoDaVsl(file)
    if (!conferido.valido) {
      setRascunho(null)
      setErro(conferido.erro)
      return
    }
    const arquivo =
      file.type === conferido.tipo ? file : new File([file], file.name, { type: conferido.tipo })
    setRascunho({ arquivo, objeto: URL.createObjectURL(arquivo), estado: 'carregando' })
  }

  function soltar(ev: DragEvent<HTMLLabelElement>) {
    if (!ev.dataTransfer.types.includes('Files') && !ev.dataTransfer.files.length) return
    ev.preventDefault()
    setArrastando(false)
    selecionar(ev.dataTransfer.files)
  }

  function finalizarRascunho() {
    setRascunho(null)
    setMostrarAcesso(false)
    setSenha('')
    setErroDeAcesso('')
    setErro('')
    if (escolheu.current) escolheu.current.value = ''
  }

  async function salvar() {
    if (ocupado || !rascunho || rascunho.estado !== 'pronto' || acesso.isLoading) return
    setAviso('')
    setErro('')
    if (!acesso.data?.autorizado) {
      if (MIDIA_HOSPEDADA_HML) { setErro('Não foi possível confirmar a permissão de envio.'); return }
      setMostrarAcesso(true)
      return
    }
    const controle = new AbortController()
    solicitacao.current = controle
    setOperacao('enviando')
    try {
      const midia = await enviarMidiaDaVsl(rascunho.arquivo, controle.signal)
      await Promise.all([
        cliente.cancelQueries({ queryKey: CHAVE_DA_VSL_ADMIN }),
        cliente.cancelQueries({ queryKey: CHAVE_DA_VSL_PUBLICA }),
      ])
      if (!controle.signal.aborted) {
        cliente.setQueryData(CHAVE_DA_VSL_ADMIN, { autorizado: true, midia })
        if (!MIDIA_HOSPEDADA_HML) cliente.setQueryData(CHAVE_DA_VSL_PUBLICA, enderecoDaMidia(midia.revisao))
        finalizarRascunho()
        setAviso('Vídeo salvo. Confira como ele aparece na página da mentoria.')
      }
    } catch (e) {
      if (controle.signal.aborted) return
      if (e instanceof ErroDaMidiaDaPrevia && e.status === 401) {
        cliente.setQueryData(CHAVE_DA_VSL_ADMIN, { autorizado: false, midia: null })
        setMostrarAcesso(true)
        setErroDeAcesso('A sessão do painel local expirou. Confirme a senha para enviar.')
      } else {
        setErro(
          e instanceof ErroDaMidiaDaPrevia
            ? e.message
            : 'Não foi possível confirmar o envio. Confira o vídeo salvo e tente novamente.',
        )
        void acesso.refetch()
        void publico.refetch()
      }
    } finally {
      if (!controle.signal.aborted) setOperacao(null)
    }
  }

  async function autorizar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    if (!senha || ocupado) return
    setErroDeAcesso('')
    const controle = new AbortController()
    solicitacao.current = controle
    setOperacao('autorizando')
    const chave = senha
    setSenha('')
    try {
      const midia = await autorizarEnvioDaPrevia(chave, controle.signal)
      if (!controle.signal.aborted) {
        cliente.setQueryData(CHAVE_DA_VSL_ADMIN, { autorizado: true, midia })
        setMostrarAcesso(false)
        setAviso('Envio autorizado. Agora você pode salvar o vídeo.')
      }
    } catch (e) {
      if (!controle.signal.aborted) {
        setErroDeAcesso(
          e instanceof ErroDaMidiaDaPrevia ? e.message : 'Não foi possível confirmar o acesso.',
        )
      }
    } finally {
      if (!controle.signal.aborted) setOperacao(null)
    }
  }

  return (
    <div className="mt-5 flex min-w-0 max-w-2xl flex-col gap-4">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <Badge tom={videoSalvo ? 'sucesso' : 'neutro'}>
          {videoSalvo
            ? 'Vídeo salvo'
            : publico.isLoading
              ? 'Consultando vídeo…'
              : haConfigurado
                ? 'Usando vídeo anterior'
                : 'Sem arquivo salvo'}
        </Badge>
        {atual ? (
          <p className="min-w-0 text-sm break-all text-texto-2">
            {atual.nome ?? 'Vídeo da mentoria'} · {tamanhoEmMb(atual.tamanho)}
          </p>
        ) : null}
      </div>

      <label
        className={`flex min-h-28 min-w-0 cursor-pointer items-center gap-4 rounded-card border-2 border-dashed px-4 py-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-petroleo sm:px-5 ${ocupado ? 'cursor-not-allowed opacity-60' : 'hover:border-petroleo'} ${arrastando ? 'border-petroleo bg-agua' : 'border-borda-campo bg-superficie'}`}
        onDragOver={(ev) => {
          if (!ev.dataTransfer.types.includes('Files')) return
          ev.preventDefault()
          ev.dataTransfer.dropEffect = ocupado ? 'none' : 'copy'
          if (!ocupado) setArrastando(true)
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={soltar}
        data-area-upload-vsl
      >
        <span className="pointer-events-none flex size-11 shrink-0 items-center justify-center rounded-botao bg-agua text-petroleo">
          <Upload className="size-5" aria-hidden="true" />
        </span>
        <span className="pointer-events-none min-w-0">
          <span className="block font-semibold text-petroleo-escuro">Escolher vídeo</span>
          <span id="ajuda-upload-vsl" className="mt-1 block text-sm text-texto-2">
            Ou arraste um arquivo até aqui. MP4 ou WebM, até 12 MB.
          </span>
        </span>
        <input
          ref={escolheu}
          type="file"
          name="video-vsl"
          aria-label="Escolher vídeo da VSL"
          aria-describedby="ajuda-upload-vsl"
          accept={ACEITE_VIDEO_VSL}
          disabled={ocupado}
          className="sr-only"
          onChange={(ev) => {
            selecionar(ev.target.files)
            ev.currentTarget.value = ''
          }}
        />
      </label>

      {erro && (
        <p role="alert" className={classeDoErro}>
          {erro}
        </p>
      )}
      {!erro && acesso.isError ? (
        <div className={classeDoErro}>
          <p role="alert">Não foi possível consultar o envio do vídeo.</p>
          <Button variante="texto" className="mt-1" onClick={() => void acesso.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : null}

      {rascunho && (
        <div className="min-w-0 rounded-card border border-linha bg-superficie p-3 sm:p-4">
          <div className="mb-3 flex items-start gap-2">
            <FileVideo className="mt-0.5 size-5 shrink-0 text-petroleo" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-petroleo-escuro">Prévia do novo vídeo</p>
              <p className="text-sm break-all text-texto-2">
                {rascunho.arquivo.name} · {tamanhoEmMb(rascunho.arquivo.size)}
              </p>
            </div>
          </div>
          {rascunho.estado === 'erro' ? (
            <p role="alert" className={classeDoErro}>
              O navegador não abriu este vídeo. Exporte em MP4 (H.264) ou WebM e selecione o novo
              arquivo.
            </p>
          ) : (
            <>
              <video
                key={rascunho.objeto}
                src={rascunho.objeto}
                className={classeDoPlayer}
                controls
                playsInline
                preload="metadata"
                aria-label="Prévia do novo vídeo da VSL"
                onLoadedMetadata={(ev) => {
                  const { videoWidth, videoHeight } = ev.currentTarget
                  setRascunho((atual) =>
                    atual?.objeto === rascunho.objeto
                      ? { ...atual, estado: videoWidth && videoHeight ? 'pronto' : 'erro' }
                      : atual,
                  )
                }}
                onError={() =>
                  setRascunho((atual) =>
                    atual?.objeto === rascunho.objeto ? { ...atual, estado: 'erro' } : atual,
                  )
                }
              />
              <p className="mt-2 text-sm text-texto-2">
                {rascunho.estado === 'pronto'
                  ? 'Confira a imagem e o som. O vídeo atual só é trocado depois que você salvar.'
                  : 'Carregando a prévia do vídeo…'}
              </p>
            </>
          )}
        </div>
      )}

      {mostrarSalvo && videoSalvo && !rascunho && (
        <video
          key={videoSalvo}
          src={videoSalvo}
          className={classeDoPlayer}
          controls
          playsInline
          preload="metadata"
          aria-label="Vídeo da VSL salvo"
        />
      )}

      <div className="flex flex-wrap items-center gap-2">
        {rascunho ? (
          <>
            <Button
              onClick={() => void salvar()}
              carregando={operacao === 'enviando'}
              disabled={
                rascunho.estado !== 'pronto' ||
                acesso.isLoading ||
                acesso.isError ||
                ocupado ||
                mostrarAcesso
              }
            >
              Salvar vídeo da VSL
            </Button>
            <Button variante="texto" disabled={ocupado} onClick={finalizarRascunho}>
              Descartar seleção
            </Button>
          </>
        ) : videoSalvo ? (
          <Button
            variante="contorno"
            aria-expanded={mostrarSalvo}
            onClick={() => setMostrarSalvo(!mostrarSalvo)}
          >
            {mostrarSalvo ? 'Fechar vídeo salvo' : 'Assistir ao vídeo salvo'}
          </Button>
        ) : null}
        <VerPaginaDaMentoria />
      </div>

      {mostrarAcesso && (
        <form
          noValidate
          onSubmit={(ev) => void autorizar(ev)}
          className="flex min-w-0 flex-col gap-3 rounded-card border border-linha bg-superficie p-4"
        >
          <p className="text-sm text-texto-2">
            Confirme a senha do painel local uma vez por sessão para autorizar o envio. Sua seleção
            será mantida.
          </p>
          <Input
            ref={senhaInput}
            type="password"
            autoComplete="off"
            rotulo="Senha do painel local"
            value={senha}
            onChange={(ev) => setSenha(ev.target.value)}
            disabled={ocupado}
            erro={erroDeAcesso || undefined}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              carregando={operacao === 'autorizando'}
              disabled={!senha || ocupado}
            >
              Autorizar envio
            </Button>
            <Button
              variante="texto"
              disabled={ocupado}
              onClick={() => {
                setMostrarAcesso(false)
                setSenha('')
                setErroDeAcesso('')
              }}
            >
              Cancelar
            </Button>
          </div>
        </form>
      )}

      {aviso && (
        <p role="status" className="text-sm font-semibold text-sucesso">
          {aviso}
        </p>
      )}
    </div>
  )
}

export function VideoDaVsl({ config }: { config: Configuracoes }) {
  return (
    <section
      id="video-da-vsl"
      aria-labelledby="titulo-video-da-vsl"
      className="min-w-0 scroll-mt-24 rounded-card border border-linha bg-campo p-4 sm:p-6 lg:scroll-mt-8"
    >
      <h2 id="titulo-video-da-vsl" className="flex items-center gap-2 text-h3">
        <Film className="size-5 shrink-0 text-petroleo" aria-hidden="true" />
        Vídeo principal da VSL
      </h2>
      <p className="mt-1 max-w-prose text-sm text-texto-2">
        É o primeiro vídeo da página de vendas da mentoria. Os vídeos do questionário não mudam.
      </p>
      {PREVIA_LOCAL_DA_MENTORIA || MIDIA_HOSPEDADA_HML ? (
        <EnvioDaPrevia haConfigurado={!!config.video_apresentacao_url} />
      ) : (
        <div className="mt-5">
          <p className="text-sm text-texto-2">
            O envio de arquivos ainda não está disponível neste ambiente.
          </p>
          <VerPaginaDaMentoria />
        </div>
      )}
    </section>
  )
}
