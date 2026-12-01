import { Undo2 } from 'lucide-react'
import { CatalogoDeTemasDaGabriela } from '@/features/catalogo/CatalogoDeTemasDaGabriela'
import { PREVIA_LOCAL_DA_MENTORIA } from '@/config/ambiente'
import { useMemo, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import { PainelVideosPorTema } from '../videos-por-tema/PainelVideosPorTema'
import { AvisoDeDemonstracao } from './AvisoDeDemonstracao'
import {
  camposGerais,
  camposIguais,
  mascararWhatsApp,
  mudancasGerais,
  validarGerais,
  type CamposGerais,
} from './configuracoes'
import { useConfiguracoes, useFormatos, useSalvarConfiguracoes } from './hooks'
import {
  cnpjValido,
  mudancasDaEmpresa,
  semCaracteresDeControle,
  type CamposDaEmpresa,
} from './empresa-config'
import type { Configuracoes } from './tipos'
import { ValoresDosFormatos } from './ValoresDosFormatos'
import { validarVideo } from './video-config'
import { VideoDaVsl } from './VideoDaVsl'

function Secao({
  id,
  titulo,
  descricao,
  children,
}: {
  id: string
  titulo: string
  descricao?: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="border-t border-linha pt-8">
      <h2 id={id} className="text-h3">
        {titulo}
      </h2>
      {descricao ? <p className="mt-1.5 max-w-prose text-texto-2">{descricao}</p> : null}
      <div className="mt-5 flex max-w-xl flex-col gap-5">{children}</div>
    </section>
  )
}

function Formulario({ config }: { config: Configuracoes }) {
  const salvar = useSalvarConfiguracoes('Configurações salvas')
  const camposSalvos = useMemo(() => camposGerais(config), [config])
  // `null` = nada editado: a tela mostra o que está salvo.
  const [edicao, setEdicao] = useState<CamposGerais | null>(null)
  const [tentou, setTentou] = useState(false)

  const campos = edicao ?? camposSalvos
  const erros = useMemo(() => validarGerais(campos), [campos])
  const alterado = !camposIguais(campos, camposSalvos)
  const erro = (campo: keyof typeof erros) => (tentou ? erros[campo] : undefined)

  function mudar(parcial: Partial<CamposGerais>) {
    setEdicao({ ...campos, ...parcial })
  }

  function enviar() {
    setTentou(true)
    const mudancas = mudancasGerais(campos)
    if (!mudancas) return
    salvar.mutate(mudancas, {
      onSuccess: () => {
        setEdicao(null)
        setTentou(false)
      },
    })
  }

  return (
    <form
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault()
        enviar()
      }}
      className="flex flex-col gap-10"
    >
      <Secao
        id="secao-contato"
        titulo="Contato e encontros"
        descricao="Números e links que os alunos usam para falar com você e entrar no encontro."
      >
        <Input
          type="tel"
          inputMode="tel"
          autoComplete="off"
          rotulo="WhatsApp das mentorias"
          ajuda="Os botões do Ensina usam este número dedicado. Se ficar vazio, eles não aparecem."
          placeholder="(79) 90000-0000"
          value={campos.whatsapp}
          erro={erro('whatsapp')}
          onChange={(ev) => mudar({ whatsapp: mascararWhatsApp(ev.target.value) })}
        />
        <p role="note" className="-mt-3 text-sm font-semibold text-texto-2">
          Sem número dedicado, os botões de WhatsApp do Ensina ficam ocultos. O número do escritório
          não é usado no app.
        </p>
        <Input
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          rotulo="Link padrão do Zoom"
          ajuda="Usado nos encontros que não têm um link próprio. Precisa começar com https:// e ser do Zoom (zoom.us)."
          placeholder="https://zoom.us/j/1234567890"
          value={campos.zoom}
          erro={erro('zoom')}
          onChange={(ev) => mudar({ zoom: ev.target.value })}
        />
      </Secao>

      <Secao
        id="secao-avisos"
        titulo="Avisos por e-mail"
        descricao="Você recebe um e-mail quando acontecer algo que pede a sua atenção."
      >
        <Input
          type="email"
          inputMode="email"
          autoComplete="off"
          spellCheck={false}
          rotulo="E-mail que recebe os avisos"
          value={campos.email}
          erro={erro('email')}
          onChange={(ev) => mudar({ email: ev.target.value })}
        />
        <fieldset className="flex flex-col gap-1">
          <legend className="font-semibold text-texto">Quais avisos enviar</legend>
          <Checkbox
            rotulo="Novo interessado qualificado (quando alguém responde o funil)"
            checked={campos.aviso_novo_lead}
            onChange={(ev) => mudar({ aviso_novo_lead: ev.target.checked })}
          />
          <Checkbox
            rotulo="Novo cadastro (quando um aluno conclui o cadastro)"
            checked={campos.aviso_novo_cadastro}
            onChange={(ev) => mudar({ aviso_novo_cadastro: ev.target.checked })}
          />
        </fieldset>
      </Secao>

      <Secao id="secao-convite" titulo="Link de cadastro">
        <Input
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          rotulo="Validade do link de cadastro (dias)"
          ajuda="Depois deste prazo o link deixa de funcionar e você gera outro. Padrão: 7 dias."
          value={campos.convite_validade_dias}
          erro={erro('convite_validade_dias')}
          onChange={(ev) => mudar({ convite_validade_dias: ev.target.value.replace(/\D/g, '') })}
        />
      </Secao>

      <div className="flex flex-wrap items-center gap-3 border-t border-linha pt-8">
        <Button type="submit" carregando={salvar.isPending} disabled={!alterado}>
          Salvar configurações
        </Button>
        {alterado ? (
          <Button
            variante="texto"
            disabled={salvar.isPending}
            onClick={() => {
              setEdicao(null)
              setTentou(false)
            }}
          >
            <Undo2 className="size-4" aria-hidden="true" />
            Desfazer alterações
          </Button>
        ) : null}
        <p aria-live="polite" className="text-sm text-texto-2">
          {alterado ? 'Há alterações que ainda não foram salvas.' : 'Nada para salvar.'}
        </p>
      </div>
    </form>
  )
}

function VideoDoQuestionario({ config }: { config: Configuracoes }) {
  const salvar = useSalvarConfiguracoes('Vídeo do questionário salvo')
  const salvo = config.video_convencimento_url ?? ''
  const [edicao, setEdicao] = useState<string | null>(null)
  const [tentou, setTentou] = useState(false)
  const campo = edicao ?? salvo
  const alterado = campo.trim() !== salvo
  const valido = validarVideo(campo, window.location.origin)

  function enviar(ev: React.FormEvent) {
    ev.preventDefault()
    setTentou(true)
    if (!valido || !alterado) return
    salvar.mutate(
      { video_convencimento_url: campo.trim() || null },
      {
        onSuccess: () => {
          setEdicao(null)
          setTentou(false)
        },
      },
    )
  }

  return (
    <form onSubmit={enviar} noValidate>
      <Secao
        id="secao-videos"
        titulo="Vídeo geral do questionário"
        descricao="Aparece durante o questionário quando o tema não tem vídeo próprio. Não substitui o vídeo inicial da página de vendas."
      >
        <Input
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          rotulo="Link do vídeo do questionário"
          ajuda="Use um MP4 ou WebM em HTTPS neste mesmo site. Deixe vazio para remover."
          value={campo}
          erro={
            tentou && !valido
              ? 'Use um link direto para um arquivo MP4 ou WebM em HTTPS neste mesmo site.'
              : undefined
          }
          onChange={(ev) => setEdicao(ev.target.value)}
        />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" carregando={salvar.isPending} disabled={!alterado}>
            Salvar vídeo do questionário
          </Button>
          {alterado && (
            <Button
              type="button"
              variante="texto"
              disabled={salvar.isPending}
              onClick={() => {
                setEdicao(null)
                setTentou(false)
              }}
            >
              Desfazer
            </Button>
          )}
        </div>
      </Secao>
    </form>
  )
}

function Empresa({ config }: { config: Configuracoes }) {
  const salvar = useSalvarConfiguracoes('Dados da empresa salvos')
  const salvos = {
    nome: config.empresa_nome,
    razaoSocial: config.empresa_razao_social ?? '',
    cnpj: config.empresa_cnpj ?? '',
  }
  const [edicao, setEdicao] = useState<CamposDaEmpresa | null>(null)
  const [tentou, setTentou] = useState(false)
  const campos = edicao ?? salvos
  const alterado = !camposIguais(campos, salvos)
  const caracteresValidos = Object.values(campos).every(semCaracteresDeControle)
  const formatoCnpjValido = !campos.cnpj.trim() || cnpjValido(campos.cnpj)
  function enviar(ev: React.FormEvent) {
    ev.preventDefault()
    setTentou(true)
    const mudancas = mudancasDaEmpresa(campos)
    if (!mudancas) return
    salvar.mutate(mudancas, {
      onSuccess: () => {
        setEdicao(null)
        setTentou(false)
      },
    })
  }
  return (
    <form onSubmit={enviar} noValidate>
      <Secao
        id="secao-empresa"
        titulo="Dados da empresa"
        descricao="Preencha nome, razão social e CNPJ para usar esses dados na Privacidade, no rodapé e nos e-mails. Com algum campo em branco, o rodapé e os e-mails mostram apenas a marca."
      >
        <Input
          rotulo="Nome da empresa"
          value={campos.nome}
          erro={tentou && !campos.nome.trim() ? 'Informe o nome da empresa.' : undefined}
          onChange={(ev) => setEdicao({ ...campos, nome: ev.target.value })}
        />
        <Input
          rotulo="Razão social"
          value={campos.razaoSocial}
          onChange={(ev) => setEdicao({ ...campos, razaoSocial: ev.target.value })}
        />
        <Input
          rotulo="CNPJ"
          value={campos.cnpj}
          ajuda="Use 14 caracteres, com ou sem pontuação. Os dois últimos são números."
          erro={
            tentou && !formatoCnpjValido
              ? 'Informe um CNPJ de 14 caracteres, com dois dígitos no final.'
              : undefined
          }
          onChange={(ev) => setEdicao({ ...campos, cnpj: ev.target.value })}
        />
        {tentou && !caracteresValidos && (
          <p role="alert" className="text-sm text-erro">
            Remova tabulações, quebras de linha ou outros caracteres invisíveis dos dados da
            empresa.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" carregando={salvar.isPending} disabled={!alterado}>
            Salvar dados da empresa
          </Button>
          {alterado ? (
            <Button
              type="button"
              variante="texto"
              disabled={salvar.isPending}
              onClick={() => {
                setEdicao(null)
                setTentou(false)
              }}
            >
              Desfazer
            </Button>
          ) : null}
        </div>
      </Secao>
    </form>
  )
}

function FormatosDaMentoria() {
  const consulta = useFormatos()
  if (consulta.isPending) {
    return (
      <div role="status" aria-live="polite" className="border-t border-linha pt-8">
        <span className="sr-only">Carregando os valores dos formatos...</span>
        <Skeleton className="h-16 w-full max-w-xl" />
      </div>
    )
  }
  if (consulta.isError && !consulta.data) {
    return (
      <section aria-labelledby="secao-formatos" className="border-t border-linha pt-8">
        <h2 id="secao-formatos" className="text-h3">
          Valores dos formatos
        </h2>
        <EmptyState
          className="mt-4"
          titulo="Não foi possível carregar os valores"
          descricao={consulta.error.message}
          acao={
            <Button variante="contorno" onClick={() => void consulta.refetch()}>
              Tentar de novo
            </Button>
          }
        />
      </section>
    )
  }
  return consulta.data ? <ValoresDosFormatos formatos={consulta.data} /> : null
}

export function PainelDeConfiguracoes() {
  const consulta = useConfiguracoes()
  return (
    <div>
      <header>
        <h1 className="text-h2">Configurações</h1>
        <p className="mt-1 max-w-prose text-sm text-texto-2">
          Vídeo da VSL, contato, avisos por e-mail e preços da mentoria. Os horários de atendimento
          ficam em Disponibilidade.
        </p>
      </header>
      <AvisoDeDemonstracao />

      {consulta.isPending ? (
        <div role="status" aria-live="polite" className="mt-8 space-y-3">
          <span className="sr-only">Carregando as configurações...</span>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full max-w-xl" />
          ))}
        </div>
      ) : consulta.isError && !consulta.data ? (
        <div className="mt-8">
          <EmptyState
            titulo="Não foi possível carregar as configurações"
            descricao={consulta.error.message}
            acao={
              <Button variante="contorno" onClick={() => void consulta.refetch()}>
                Tentar de novo
              </Button>
            }
          />
        </div>
      ) : consulta.data ? (
        <div className="mt-8 flex flex-col gap-10">
          <VideoDaVsl config={consulta.data} />
          {PREVIA_LOCAL_DA_MENTORIA && <CatalogoDeTemasDaGabriela />}
          <Formulario config={consulta.data} />
          <VideoDoQuestionario config={consulta.data} />
          <Empresa config={consulta.data} />
          <Secao
            id="secao-videos-por-tema"
            titulo="Vídeos por tema"
            descricao="Use um MP4 ou WebM em HTTPS neste domínio. Deixe o campo do tema vazio para usar o vídeo geral."
          >
            <PainelVideosPorTema />
          </Secao>
          <FormatosDaMentoria />
        </div>
      ) : null}
    </div>
  )
}
