import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft } from 'lucide-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { PASSOS, primeiroNome } from '@/config/funil'
import { ROTAS } from '@/config/rotas'
import { ErroApiFunil, MSG_ERRO_GERAL, montarPedido } from '@/features/funil/api'
import {
  armazenamentoDaSessao,
  lerRascunho,
  limparRascunho,
  salvarRascunho,
  salvarResultado,
} from '@/features/funil/armazenamento'
import { FUNIL_SIMULADO, obterApiFunil } from '@/features/funil/cliente'
import { buscarVideoDoFunil } from '@/features/funil/video-fonte'
import { PassoDeContato, PassoDeEscolha, PassoDeTexto } from '@/features/funil/Passos'
import {
  CAMPOS_DO_PASSO,
  VALORES_INICIAIS,
  esquemaDoFunil,
  type FormularioDoFunil,
} from '@/features/funil/validacao'
import { atribuicaoGuardada } from '@/lib/atribuicao'
import { pixel } from '@/lib/pixel'

const ULTIMO = PASSOS.length - 1

export function PaginaFunil() {
  const navegar = useNavigate()
  const idDoTitulo = useId()
  const tituloRef = useRef<HTMLHeadingElement>(null)
  const jaMontou = useRef(false)
  const concluido = useRef(false)
  const [inicial] = useState(() => lerRascunho())
  const [passo, setPasso] = useState(inicial?.passo ?? 0)
  const [enviando, setEnviando] = useState(false)
  const [videoUrl, setVideoUrl] = useState<string | undefined>()
  const [assistindo, setAssistindo] = useState(false)
  const [buscandoVideo, setBuscandoVideo] = useState(false)
  const [erroGeral, setErroGeral] = useState<string | null>(null)

  const form = useForm<FormularioDoFunil>({
    resolver: zodResolver(esquemaDoFunil),
    defaultValues: inicial?.valores ?? VALORES_INICIAIS,
    mode: 'onTouched',
  })

  // Guarda as respostas a cada mudança e o passo quando ele muda (sessionStorage, com try/catch).
  const valoresAtuais = useWatch({ control: form.control })
  useEffect(() => {
    if (concluido.current) return
    salvarRascunho({ passo, valores: { ...VALORES_INICIAIS, ...valoresAtuais } })
  }, [passo, valoresAtuais])

  // Ao trocar de passo, leva o foco ao título (leitores de tela anunciam a nova pergunta).
  useEffect(() => {
    if (!jaMontou.current) {
      jaMontou.current = true
      return
    }
    tituloRef.current?.focus()
  }, [passo, videoUrl])

  const atual = PASSOS[passo]
  if (!atual) return null

  async function conferirPasso(indice: number): Promise<boolean> {
    const campos = CAMPOS_DO_PASSO[indice] ?? []
    const ok = await form.trigger([...campos])
    if (!ok) {
      const primeiro = campos.find((c) => form.getFieldState(c).error)
      if (primeiro) form.setFocus(primeiro)
    }
    return ok
  }

  async function enviar() {
    // Confere tudo de novo (o rascunho pode ter vindo de uma sessão antiga).
    for (let i = 0; i < PASSOS.length; i++) {
      if (!(await conferirPasso(i))) {
        setPasso(i)
        return
      }
    }
    setEnviando(true)
    setErroGeral(null)
    try {
      const valores = form.getValues()
      const api = await obterApiFunil()
      const pedido = montarPedido(valores, atribuicaoGuardada(armazenamentoDaSessao()))
      const resultado = await api.enviar(pedido)
      salvarResultado({ ...resultado, primeiro_nome: primeiroNome(valores.nome) })
      concluido.current = true
      limparRascunho()
      // Lead: só para quem é qualificado (fluxo-completo.md, passo 2). Sem dados pessoais (D-012).
      if (resultado.qualificado) pixel.lead()
      navegar(ROTAS.funilObrigado, { replace: true })
    } catch (erro) {
      if (erro instanceof ErroApiFunil) {
        setErroGeral(erro.message)
        // Dado recusado pelo servidor: volta ao passo do campo e mostra a mensagem dele.
        for (const [campo, mensagem] of Object.entries(erro.campos)) {
          const nome = campo as keyof FormularioDoFunil
          const indice = CAMPOS_DO_PASSO.findIndex((c) => c.includes(nome))
          if (indice >= 0) {
            setPasso(indice)
            form.setError(nome, { message: mensagem })
            break
          }
        }
      } else {
        setErroGeral(MSG_ERRO_GERAL)
      }
    } finally {
      setEnviando(false)
    }
  }

  async function aoEnviarFormulario(ev: FormEvent) {
    ev.preventDefault()
    if (enviando || buscandoVideo) return
    if (videoUrl) {
      setVideoUrl(undefined)
      setAssistindo(false)
      setPasso(passo + 1)
      return
    }
    if (passo === ULTIMO) {
      await enviar()
      return
    }
    if (!(await conferirPasso(passo))) return
    if (PASSOS[passo]?.tipo === 'escolha' && PASSOS[passo]?.campo === 'tema_id') {
      setBuscandoVideo(true)
      const url = await buscarVideoDoFunil(form.getValues('tema_id'))
      setBuscandoVideo(false)
      if (url) {
        setVideoUrl(url)
        return
      }
    }
    setPasso(passo + 1)
  }

  function voltar() {
    setErroGeral(null)
    if (videoUrl) {
      setVideoUrl(undefined)
      setAssistindo(false)
      return
    }
    setPasso(Math.max(0, passo - 1))
  }

  const numero = passo + 1
  return (
    <div className="grid gap-8 lg:grid-cols-[17rem_1fr] lg:gap-20">
      <aside className="lg:sticky lg:top-8 lg:self-start">
        {passo === 0 && !videoUrl ? (
          <Link
            to={ROTAS.inicio}
            className="-ml-3 inline-flex min-h-12 items-center gap-2 px-3 font-semibold"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
            Voltar
          </Link>
        ) : (
          <Button variante="texto" onClick={voltar} disabled={buscandoVideo} className="-ml-3">
            <ArrowLeft className="size-5" aria-hidden="true" />
            Voltar
          </Button>
        )}
        <p className="mt-4 text-base font-semibold text-texto-2">
          Passo {numero} de {PASSOS.length}
        </p>
        <div
          role="progressbar"
          aria-label="Progresso do questionário"
          aria-valuemin={1}
          aria-valuemax={PASSOS.length}
          aria-valuenow={numero}
          aria-valuetext={`Passo ${numero} de ${PASSOS.length}`}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-nuvem"
        >
          <div
            className="h-full rounded-full bg-petroleo transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${(numero / PASSOS.length) * 100}%` }}
          />
        </div>
        {FUNIL_SIMULADO ? (
          <p className="mt-6 text-sm text-texto-2">Modo de teste: nada é enviado nem gravado.</p>
        ) : null}
      </aside>

      <form onSubmit={aoEnviarFormulario} noValidate className="max-w-2xl">
        <h1 id={idDoTitulo} ref={tituloRef} tabIndex={-1} className="mb-8 text-h2 outline-none">
          {videoUrl ? 'Conheça mais sobre a mentoria' : atual.pergunta}
        </h1>

        {videoUrl ? (
          assistindo ? (
            <video src={videoUrl} controls autoPlay playsInline className="w-full rounded-card" aria-label="Vídeo sobre a mentoria" />
          ) : (
            <Button type="button" onClick={() => setAssistindo(true)}>Assistir ao vídeo</Button>
          )
        ) : atual.tipo === 'escolha' ? (
          <PassoDeEscolha
            key={atual.campo}
            form={form}
            campo={atual.campo}
            idDoTitulo={idDoTitulo}
          />
        ) : atual.tipo === 'texto' ? (
          <PassoDeTexto form={form} idDoTitulo={idDoTitulo} exemplo={atual.exemplo} />
        ) : (
          <PassoDeContato form={form} />
        )}

        {erroGeral ? (
          <p
            role="alert"
            className="mt-6 border-l-4 border-erro bg-erro-fundo px-4 py-3 text-base font-semibold text-erro"
          >
            {erroGeral}
          </p>
        ) : null}

        <Button
          type="submit"
          tamanho="grande"
          carregando={enviando || buscandoVideo}
          className="mt-10 w-full sm:w-auto sm:min-w-56"
        >
          {passo === ULTIMO && !videoUrl ? 'Enviar' : 'Continuar'}
        </Button>
      </form>
    </div>
  )
}
