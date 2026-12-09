import { Check, Copy, Link2 } from 'lucide-react'
import { useId, useRef, useState, type FormEvent } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button, BotaoLinkExterno } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { TEMAS, TEMA_OUTRO, TEMA_OUTRO_ROTULO } from '@/config/funil'
import { formatarData, formatarDataHora } from '@/lib/datas'
import { cn } from '@/lib/cn'
import {
  FORMATOS_DO_CONVITE,
  LIMITES_DO_CONVITE,
  formatarReais,
  formularioAPartirDoConvite,
  formularioInicial,
  hojeEmBrasilia,
  mascararValor,
  montarPedidoDeConvite,
  rotuloDoFormato,
  situacaoDoConvite,
  temaDoConvite,
  textoDoLembrete,
  trocarFormato,
  validarFormulario,
  type ConviteDoLead,
  type ConviteGerado,
  type ErrosDoConvite,
  type FormularioDoConvite,
} from './convite'
import type { Lead } from './tipos'
import { useCancelarConvite, useConviteAtivo, useGerarConvite } from './useInteressados'

const MENSAGEM_PADRAO = 'Não foi possível concluir agora. Tente novamente em instantes.'

function mensagemDoErro(erro: unknown): string {
  return erro instanceof Error && erro.name === 'ErroApiInteressados' && erro.message
    ? erro.message
    : MENSAGEM_PADRAO
}

// ------------------------------------------------------------------------------------ formulário

function FormularioDoLink({
  lead,
  convite,
  aberto,
  onFechar,
  onGerado,
}: {
  lead: Lead
  convite: ConviteDoLead | null
  aberto: boolean
  onFechar: () => void
  onGerado: (gerado: ConviteGerado) => void
}) {
  const gerar = useGerarConvite()
  const [form, setForm] = useState<FormularioDoConvite>(() =>
    convite
      ? formularioAPartirDoConvite(convite, lead, new Date())
      : formularioInicial(lead, new Date()),
  )
  const [erros, setErros] = useState<ErrosDoConvite>({})
  const [erroDoServidor, setErroDoServidor] = useState<string | null>(null)
  const [valorTexto, setValorTexto] = useState(() => formatarReais(form.valorCentavos))
  const hoje = hojeEmBrasilia(new Date())
  const idDoAviso = useId()

  function mudar<K extends keyof FormularioDoConvite>(campo: K, valor: FormularioDoConvite[K]) {
    setForm((f) => ({ ...f, [campo]: valor }))
    if (erros[campo]) setErros((e) => ({ ...e, [campo]: undefined }))
  }

  function escolherFormato(encontros: number) {
    const proximo = trocarFormato(form, encontros)
    setForm(proximo)
    setValorTexto(formatarReais(proximo.valorCentavos))
    setErros((e) => ({ ...e, encontros: undefined, valorCentavos: undefined }))
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (gerar.isPending) return
    const encontrados = validarFormulario(form, hojeEmBrasilia(new Date()))
    setErros(encontrados)
    setErroDoServidor(null)
    if (Object.keys(encontrados).length > 0) return
    gerar.mutate(montarPedidoDeConvite(lead.id, form), {
      onSuccess: onGerado,
      onError: (e) => setErroDoServidor(mensagemDoErro(e)),
    })
  }

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Gerar link de cadastro">
      <form onSubmit={enviar} noValidate className="space-y-4">
        <p className="text-texto-2">
          Para <strong className="text-texto">{lead.nome}</strong>. Preencha o que a pessoa
          contratou e pagou; o pagamento é feito por fora (InfinitePay) e aqui só fica registrado.
        </p>
        {convite ? (
          <p id={idDoAviso} className="rounded-botao bg-ambar/35 px-3 py-2 text-sm">
            Esta ficha já tem um link ativo. Ao gerar um novo, o anterior deixa de funcionar.
          </p>
        ) : null}

        <Select
          rotulo="Tema da mentoria"
          value={form.temaId}
          onChange={(e) => mudar('temaId', e.target.value)}
          erro={erros.temaId}
        >
          {TEMAS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.rotulo}
            </option>
          ))}
          <option value={TEMA_OUTRO}>{TEMA_OUTRO_ROTULO}</option>
        </Select>
        {form.temaId === TEMA_OUTRO ? (
          <Input
            rotulo="Qual assunto?"
            value={form.temaOutro}
            maxLength={LIMITES_DO_CONVITE.temaOutro}
            onChange={(e) => mudar('temaOutro', e.target.value)}
            erro={erros.temaOutro}
          />
        ) : null}

        <Select
          rotulo="Formato"
          value={String(form.encontros)}
          onChange={(e) => escolherFormato(Number(e.target.value))}
          erro={erros.encontros}
        >
          {FORMATOS_DO_CONVITE.map((f) => (
            <option key={f.encontros} value={f.encontros}>
              {rotuloDoFormato(f.encontros)}
            </option>
          ))}
        </Select>

        <Input
          rotulo="Valor pago"
          ajuda="Já vem preenchido pelo formato. Mude se o combinado foi outro."
          inputMode="numeric"
          autoComplete="off"
          value={valorTexto}
          onChange={(e) => {
            const { centavos, texto } = mascararValor(e.target.value)
            setValorTexto(texto)
            mudar('valorCentavos', centavos)
          }}
          erro={erros.valorCentavos}
        />

        <Input
          rotulo="Forma de pagamento"
          value={form.formaDePagamento}
          maxLength={LIMITES_DO_CONVITE.formaDePagamento}
          onChange={(e) => mudar('formaDePagamento', e.target.value)}
          erro={erros.formaDePagamento}
        />

        <Input
          rotulo="Data do pagamento"
          type="date"
          value={form.pagoEm}
          max={hoje}
          onChange={(e) => mudar('pagoEm', e.target.value)}
          erro={erros.pagoEm}
        />

        <Textarea
          rotulo="Observação (opcional)"
          ajuda="Só você vê. Por exemplo: pagou em 2 vezes no cartão."
          rows={3}
          value={form.observacao}
          maxLength={LIMITES_DO_CONVITE.observacao}
          onChange={(e) => mudar('observacao', e.target.value)}
          erro={erros.observacao}
        />

        <p
          role="alert"
          className={cn('text-sm font-semibold text-erro', !erroDoServidor && 'hidden')}
        >
          {erroDoServidor}
        </p>

        {/* Fixa as ações no pé da janela: o formulário é longo e o botão não some ao rolar. */}
        <div className="sticky bottom-0 -mx-6 -mb-5 flex flex-wrap gap-3 border-t border-linha bg-superficie px-6 py-4">
          <Button type="submit" carregando={gerar.isPending} className="w-full sm:w-auto">
            <Link2 className="size-5" aria-hidden="true" />
            Gerar link
          </Button>
          <Button variante="contorno" onClick={onFechar} className="w-full sm:w-auto">
            Cancelar
          </Button>
        </div>
      </form>
    </Modal>
  )
}

// ------------------------------------------------------------------------------------ sucesso

function LinkGerado({ gerado, onFechar }: { gerado: ConviteGerado; onFechar: () => void }) {
  const [copiado, setCopiado] = useState<'nao' | 'sim' | 'erro'>('nao')
  const campo = useRef<HTMLInputElement>(null)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(gerado.url)
      setCopiado('sim')
    } catch {
      // Sem permissão para a área de transferência: deixa o link selecionado para copiar à mão.
      campo.current?.focus()
      campo.current?.select()
      setCopiado('erro')
    }
  }

  return (
    <div className="space-y-4">
      <p>
        O link vale até <strong>{formatarDataHora(gerado.expira_em)}</strong>. Ele só aparece agora:
        por segurança não fica guardado. Se perder, gere um novo.
      </p>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Link de cadastro</span>
        <input
          ref={campo}
          readOnly
          value={gerado.url}
          onFocus={(e) => e.currentTarget.select()}
          className="min-h-12 w-full rounded-botao border border-borda-campo bg-campo px-3 text-sm"
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <Button onClick={copiar} className="w-full sm:w-auto">
          {copiado === 'sim' ? (
            <Check className="size-5" aria-hidden="true" />
          ) : (
            <Copy className="size-5" aria-hidden="true" />
          )}
          Copiar link
        </Button>
        {gerado.whatsapp_url ? (
          <BotaoLinkExterno
            href={gerado.whatsapp_url}
            target="_blank"
            rel="noopener noreferrer"
            variante="secundario"
            className="w-full sm:w-auto"
          >
            <img src="/img/whatsapp-logo-verde.svg" className="size-5 shrink-0" alt="" />
            Enviar pelo WhatsApp
            <span className="sr-only"> (abre em outra aba)</span>
          </BotaoLinkExterno>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="min-h-6 text-sm text-texto-2">
        {copiado === 'sim' ? 'Link copiado.' : null}
        {copiado === 'erro'
          ? 'Não foi possível copiar sozinho. O link está selecionado: use Ctrl+C.'
          : null}
      </p>
      {gerado.whatsapp_url ? null : (
        <p className="text-sm font-semibold text-erro">
          O número de WhatsApp desta ficha parece inválido. Copie o link e envie por outro meio.
        </p>
      )}
      <p className="text-sm text-texto-2">{textoDoLembrete(gerado.lembrete)}</p>
      {gerado.avisos.length > 0 ? (
        <ul className="list-disc space-y-1 pl-5 text-sm font-semibold text-erro">
          {gerado.avisos.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      ) : null}
      <Button variante="contorno" onClick={onFechar}>
        Fechar
      </Button>
    </div>
  )
}

// ------------------------------------------------------------------------------------ cancelar

function ConfirmarCancelamento({
  lead,
  aberto,
  onFechar,
}: {
  lead: Lead
  aberto: boolean
  onFechar: () => void
}) {
  const cancelar = useCancelarConvite()
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null)

  function confirmar() {
    setAviso(null)
    cancelar.mutate(lead.id, {
      onSuccess: (r) => {
        if (r.avisos.length > 0) setAviso({ texto: r.avisos.join(' '), erro: true })
        else onFechar()
      },
      onError: (e) => setAviso({ texto: mensagemDoErro(e), erro: true }),
    })
  }

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Cancelar o link de cadastro?">
      <div className="space-y-4">
        <p>
          O link enviado para <strong>{lead.nome}</strong> deixa de funcionar e a ficha volta para
          &quot;Em conversa&quot;. Depois, você pode gerar um novo.
        </p>
        <p
          role="alert"
          className={cn('text-sm font-semibold', aviso?.erro && 'text-erro', !aviso && 'hidden')}
        >
          {aviso?.texto}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variante="perigo" carregando={cancelar.isPending} onClick={confirmar}>
            Cancelar link
          </Button>
          <Button variante="contorno" onClick={onFechar}>
            Manter o link
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ------------------------------------------------------------------------------------ na ficha

/** Bloco "Link de cadastro" da ficha: gerar, gerar novo e cancelar. */
export function LinkDeCadastro({ lead }: { lead: Lead }) {
  const consulta = useConviteAtivo(lead.id)
  const convite = consulta.data ?? null
  const [formularioAberto, setFormularioAberto] = useState(false)
  const [gerado, setGerado] = useState<ConviteGerado | null>(null)
  const [cancelando, setCancelando] = useState(false)
  const idDaNota = useId()
  const jaCadastrado = lead.status === 'cadastrado'
  const expirado = convite ? situacaoDoConvite(convite, new Date()) === 'expirado' : false

  return (
    <div className="w-full sm:w-auto">
      {convite ? (
        <div className="space-y-2 rounded-botao border border-linha bg-campo/60 p-3">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            Link de cadastro
            <Badge tom={expirado ? 'erro' : 'sucesso'}>{expirado ? 'Expirado' : 'Ativo'}</Badge>
          </p>
          <p className="text-sm text-texto-2">
            {expirado ? 'Venceu em ' : 'Vale até '}
            {formatarDataHora(convite.expira_em)}. {temaDoConvite(convite)} ·{' '}
            {rotuloDoFormato(convite.encontros_total)} · {formatarReais(convite.valor_centavos)}
            {convite.pago_em ? ` (pago em ${formatarData(convite.pago_em)})` : ''}.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variante="contorno" onClick={() => setFormularioAberto(true)}>
              Gerar novo link
            </Button>
            <Button variante="texto" onClick={() => setCancelando(true)}>
              Cancelar link
            </Button>
          </div>
        </div>
      ) : (
        <>
          <Button
            variante="contorno"
            disabled={jaCadastrado || consulta.isPending}
            aria-describedby={jaCadastrado ? idDaNota : undefined}
            onClick={() => setFormularioAberto(true)}
            className="w-full sm:w-auto"
          >
            <Link2 className="size-5" aria-hidden="true" />
            Gerar link de cadastro
          </Button>
          {jaCadastrado ? (
            <p id={idDaNota} className="mt-1 text-sm text-texto-2">
              Esta pessoa já concluiu o cadastro.
            </p>
          ) : null}
          {consulta.isError ? (
            <p role="alert" className="mt-1 text-sm font-semibold text-erro">
              Não foi possível ver se já existe um link ativo.{' '}
              <button type="button" className="underline" onClick={() => void consulta.refetch()}>
                Tentar de novo
              </button>
            </p>
          ) : null}
        </>
      )}

      {/* `key` refaz o formulário (e seus valores iniciais) a cada abertura. */}
      <FormularioDoLink
        key={`${formularioAberto ? 'aberto' : 'fechado'}-${convite?.id ?? 'novo'}`}
        lead={lead}
        convite={convite}
        aberto={formularioAberto}
        onFechar={() => setFormularioAberto(false)}
        onGerado={(g) => {
          setFormularioAberto(false)
          setGerado(g)
        }}
      />
      <Modal
        aberto={gerado !== null}
        onFechar={() => setGerado(null)}
        titulo="Link de cadastro pronto"
      >
        {gerado ? <LinkGerado gerado={gerado} onFechar={() => setGerado(null)} /> : null}
      </Modal>
      <ConfirmarCancelamento
        lead={lead}
        aberto={cancelando}
        onFechar={() => setCancelando(false)}
      />
    </div>
  )
}
