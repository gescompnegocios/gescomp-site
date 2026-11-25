import { Undo2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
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
import type { Configuracoes } from './tipos'
import { ValoresDosFormatos } from './ValoresDosFormatos'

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

/** "5579988771430" em "(79) 98877-1430". */
const formatarNumero = (digitos: string) => mascararWhatsApp(digitos)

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
          ajuda={`Os botões do app e dos e-mails levam a este número. Deixe vazio para usar o do escritório, ${formatarNumero(config.whatsapp_escritorio)}.`}
          placeholder="(79) 90000-0000"
          value={campos.whatsapp}
          erro={erro('whatsapp')}
          onChange={(ev) => mudar({ whatsapp: mascararWhatsApp(ev.target.value) })}
        />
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
          WhatsApp, link do Zoom, avisos por e-mail e valores dos formatos. Os horários de
          atendimento ficam em Disponibilidade.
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
          <Formulario config={consulta.data} />
          <FormatosDaMentoria />
        </div>
      ) : null}
    </div>
  )
}
