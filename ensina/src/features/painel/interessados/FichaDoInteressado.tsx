import { Eye, EyeOff } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Button, BotaoLinkExterno } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useAvisos } from '@/components/ui/toast-contexto'
import { formatarDataHora } from '@/lib/datas'
import { cn } from '@/lib/cn'
import { LinkDeCadastro } from './LinkDeCadastro'
import { linkDoWhatsApp, origemDoLead, perguntaDaDificuldade, respostasDoFunil } from './ficha'
import { SeloDeStatus } from './SeloDeStatus'
import { ROTULO_DO_STATUS, STATUS_ESCOLHIVEIS, podeMudarStatus, statusEhDoSistema } from './status'
import { formatarTelefone } from './texto'
import type { Lead, StatusDoLead } from './tipos'
import { mensagemDeErro, useAtualizarInteressado, useExcluirInteressado } from './useInteressados'

const LIMITE_DAS_ANOTACOES = 5000

function Secao({
  titulo,
  children,
  className,
}: {
  titulo: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('border-t border-linha pt-5', className)}>
      <h3 className="text-h3">{titulo}</h3>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Estado({ lead }: { lead: Lead }) {
  const { mutate } = useAtualizarInteressado()
  // O aviso vai aqui dentro (e não num toast): a ficha é uma janela e cobre os avisos da página.
  const [aviso, setAviso] = useState<{ texto: string; erro: boolean } | null>(null)
  const sistema = statusEhDoSistema(lead.status)
  const nome = useId()

  function escolher(status: StatusDoLead) {
    if (status === lead.status) return
    setAviso(null)
    mutate(
      { id: lead.id, mudancas: { status } },
      {
        onSuccess: () =>
          setAviso({ texto: `Status alterado para ${ROTULO_DO_STATUS[status]}.`, erro: false }),
        onError: () =>
          setAviso({
            texto: 'Não foi possível alterar o status. Ele voltou ao que era antes.',
            erro: true,
          }),
      },
    )
  }

  return (
    <fieldset>
      <legend className="sr-only">Status do interessado</legend>
      {sistema ? (
        <p className="mb-3 text-texto-2">
          Situação atual: <strong className="text-texto">{ROTULO_DO_STATUS[lead.status]}</strong>.{' '}
          {lead.status === 'nao_qualificado'
            ? 'Foi definida pelo sistema pelas respostas do funil; você pode movê-la para Em conversa ou Perdido.'
            : 'É definida pelo sistema e não pode ser alterada por aqui.'}
        </p>
      ) : null}
      {lead.status === 'convite_enviado' || lead.status === 'cadastrado' ? null : (
        <div className="flex flex-wrap gap-2">
          {STATUS_ESCOLHIVEIS.map((status) => {
            const marcado = lead.status === status
            const permitido = marcado || podeMudarStatus(lead, status)
            return (
              <label
                key={status}
                className={cn(
                  'flex min-h-12 items-center gap-2.5 rounded-botao border px-4 has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-petroleo-vibrante',
                  marcado
                    ? 'border-petroleo bg-agua font-semibold'
                    : 'border-borda-campo bg-superficie',
                  permitido ? 'cursor-pointer hover:bg-campo' : 'cursor-not-allowed opacity-55',
                )}
              >
                <input
                  type="radio"
                  name={nome}
                  value={status}
                  checked={marcado}
                  disabled={!permitido}
                  onChange={() => escolher(status)}
                  className="size-5 accent-petroleo focus-visible:outline-none"
                />
                {ROTULO_DO_STATUS[status]}
              </label>
            )
          })}
        </div>
      )}
      <p
        role="status"
        aria-live="polite"
        className={cn(
          'mt-2 min-h-6 text-sm',
          aviso?.erro ? 'font-semibold text-erro' : 'text-texto-2',
        )}
      >
        {aviso?.texto}
      </p>
    </fieldset>
  )
}

function Anotacoes({ lead }: { lead: Lead }) {
  const { mutate } = useAtualizarInteressado()
  const [rascunho, setRascunho] = useState(lead.observacoes ?? '')
  const [situacao, setSituacao] = useState<'parado' | 'salvo' | 'erro'>('parado')
  const salvas = lead.observacoes ?? ''
  const sujo = rascunho !== salvas

  // Guarda o que foi digitado para salvar também ao fechar a ficha sem sair do campo.
  const ultimo = useRef({ id: lead.id, rascunho, salvas })
  useEffect(() => {
    ultimo.current = { id: lead.id, rascunho, salvas }
  })
  const salvarAoFechar = useRef(mutate)
  useEffect(() => {
    salvarAoFechar.current = mutate
  })
  useEffect(
    () => () => {
      const { id, rascunho: r, salvas: s } = ultimo.current
      if (r !== s) {
        salvarAoFechar.current({
          id,
          mudancas: { observacoes: r.trim() === '' ? null : r },
          silencioso: false,
        })
      }
    },
    [],
  )

  function salvar() {
    if (!sujo) return
    setSituacao('parado')
    mutate(
      { id: lead.id, mudancas: { observacoes: rascunho.trim() === '' ? null : rascunho } },
      { onSuccess: () => setSituacao('salvo'), onError: () => setSituacao('erro') },
    )
  }

  return (
    <div>
      <Textarea
        rotulo="O que você combinou ou precisa lembrar"
        ajuda="Só você vê. Se a pessoa respondeu o funil de novo, o sistema acrescenta uma linha aqui."
        value={rascunho}
        maxLength={LIMITE_DAS_ANOTACOES}
        rows={5}
        onChange={(e) => {
          setRascunho(e.target.value)
          setSituacao('parado')
        }}
        onBlur={salvar}
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button
          variante="contorno"
          onClick={salvar}
          // Sem isto o clique tiraria o foco do texto (salvando uma vez) e salvaria de novo no clique.
          onMouseDown={(e) => e.preventDefault()}
          disabled={!sujo}
        >
          Salvar anotações
        </Button>
        <p
          role="status"
          aria-live="polite"
          className={cn(
            'text-sm',
            situacao === 'erro' ? 'font-semibold text-erro' : 'text-texto-2',
          )}
        >
          {situacao === 'salvo' && !sujo ? 'Anotações salvas.' : null}
          {situacao === 'erro'
            ? 'Não foi possível salvar. Seu texto continua aqui; tente de novo.'
            : null}
          {situacao === 'parado' && sujo ? 'Alterações ainda não salvas.' : null}
        </p>
      </div>
    </div>
  )
}

/** Exclusão definitiva (LGPD): pede para digitar EXCLUIR; ao concluir, fecha a ficha e avisa na página. */
function ExcluirDefinitivamente({ lead, aoExcluir }: { lead: Lead; aoExcluir: () => void }) {
  const { mutate, isPending } = useExcluirInteressado()
  const { mostrar } = useAvisos()
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')

  function excluir() {
    setErro('')
    mutate(lead.id, {
      onSuccess: () => {
        mostrar({ titulo: 'Interessado excluído', descricao: `A ficha de ${lead.nome} foi apagada definitivamente.`, tipo: 'sucesso' })
        aoExcluir()
      },
      onError: (e) => setErro(mensagemDeErro(e)),
    })
  }

  return (
    <div>
      <p className="text-sm text-texto-2">
        Apaga a ficha, os links de cadastro e os consentimentos desta pessoa. O e-mail dela é retirado do
        registro de envios. Não dá para desfazer.
      </p>
      {aberto ? (
        <section
          aria-labelledby="excluir-interessado-titulo"
          className="mt-4 max-w-lg rounded-card border-2 border-erro bg-superficie p-5"
        >
          <h4 id="excluir-interessado-titulo" className="text-h3">Excluir {lead.nome}?</h4>
          <p className="mt-2 text-sm text-texto-2">Digite EXCLUIR para confirmar.</p>
          <Input rotulo="Confirmação" value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
          {erro ? <p role="alert" className="mt-2 text-sm font-semibold text-erro">{erro}</p> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variante="perigo" disabled={texto !== 'EXCLUIR'} carregando={isPending} onClick={excluir}>
              Excluir definitivamente
            </Button>
            <Button variante="contorno" disabled={isPending} onClick={() => { setAberto(false); setTexto(''); setErro('') }}>
              Cancelar
            </Button>
          </div>
        </section>
      ) : (
        <Button className="mt-3" variante="contorno" onClick={() => setAberto(true)}>
          Excluir definitivamente
        </Button>
      )}
    </div>
  )
}

export function FichaDoInteressado({ lead, aoExcluir }: { lead: Lead; aoExcluir: () => void }) {
  const { mutate } = useAtualizarInteressado()
  const link = linkDoWhatsApp(lead)
  const respostas = respostasDoFunil(lead)
  const origem = origemDoLead(lead.utm)

  // Abrir a ficha marca como vista (uma vez por abertura). Falha silenciosa: o destaque só volta na lista.
  const eraNaoVista = useRef(lead.visto_em === null)
  useEffect(() => {
    if (!eraNaoVista.current) return
    eraNaoVista.current = false
    mutate({ id: lead.id, mudancas: { visto_em: new Date().toISOString() }, silencioso: true })
  }, [lead.id, mutate])

  return (
    <div className="space-y-6">
      <header>
        <p className="text-texto-2">
          Código <strong className="text-texto tabular-nums">{lead.codigo}</strong> · recebido em{' '}
          {formatarDataHora(lead.criado_em)}
        </p>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-texto-2">
          <SeloDeStatus status={lead.status} />
          {lead.canal_cadastro === 'manual' ? <span>Cadastro manual</span> : (
          <span>
            {lead.qualificado ? 'Qualificado' : 'Não qualificado'} · {lead.pontuacao} de 100 pontos
          </span>
          )}
        </p>
        <p className="mt-1 text-sm text-texto-2">
          {lead.visto_em ? `Visto em ${formatarDataHora(lead.visto_em)}.` : 'Ainda não visto.'}{' '}
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-botao px-2 font-semibold text-petroleo hover:bg-agua"
            onClick={() =>
              mutate({
                id: lead.id,
                mudancas: { visto_em: lead.visto_em ? null : new Date().toISOString() },
              })
            }
          >
            {lead.visto_em ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
            {lead.visto_em ? 'Marcar como não visto' : 'Marcar como visto'}
          </button>
        </p>
      </header>

      <section aria-label="Contato" className="space-y-3">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-texto-2">WhatsApp</dt>
          <dd className="font-semibold tabular-nums">{formatarTelefone(lead.whatsapp)}</dd>
          <dt className="text-texto-2">E-mail</dt>
          <dd className="break-words">
            {lead.email ? <a href={`mailto:${lead.email}`}>{lead.email}</a> : 'Não informado'}
          </dd>
          <dt className="text-texto-2">Cidade</dt>
          <dd>
            {lead.cidade ? `${lead.cidade}${lead.uf ? ` / ${lead.uf}` : ''}` : 'Não informada'}
          </dd>
        </dl>
        <div className="flex flex-wrap items-start gap-x-4 gap-y-3 pt-1">
          {link ? (
            <BotaoLinkExterno
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              variante="secundario"
              className="w-full sm:w-auto"
            >
              <img src="/img/whatsapp-logo-verde.svg" className="size-5 shrink-0" alt="" />
              Abrir WhatsApp
              <span className="sr-only"> (abre em outra aba)</span>
            </BotaoLinkExterno>
          ) : (
            <p className="text-erro">O número de WhatsApp desta ficha parece inválido.</p>
          )}
          {lead.canal_cadastro === 'manual' ? <LinkDeCadastro lead={lead} /> : null}
        </div>
      </section>

      <section
        className="border-l-4 border-petroleo bg-agua/50 py-3 pr-4 pl-4"
        aria-labelledby="dificuldade-titulo"
      >
        <h3
          id="dificuldade-titulo"
          className="text-sm font-semibold tracking-wide text-petroleo-escuro uppercase"
        >
          Maior dificuldade
        </h3>
        <p className="mt-0.5 text-sm text-texto-2">{perguntaDaDificuldade()}</p>
        <p className="mt-2 text-lg leading-relaxed break-words whitespace-pre-line text-texto">
          {lead.dificuldade ?? 'Não respondida.'}
        </p>
      </section>

      <Secao titulo="Status">
        <Estado lead={lead} />
      </Secao>

      <Secao titulo="Anotações">
        <Anotacoes key={lead.id} lead={lead} />
      </Secao>

      <Secao titulo="Respostas do funil">
        <dl className="space-y-4">
          {respostas.map((r) => (
            <div key={r.pergunta}>
              <dt className="text-sm text-texto-2">{r.pergunta}</dt>
              <dd className={cn('mt-0.5 font-semibold', r.vazia && 'font-normal text-texto-2')}>
                {r.resposta}
              </dd>
            </div>
          ))}
        </dl>
      </Secao>

      <Secao titulo="De onde veio">
        {origem.length > 0 ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {origem.map((o) => (
              <div key={o.rotulo} className="contents">
                <dt className="text-texto-2">{o.rotulo}</dt>
                <dd className="break-words">{o.valor}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-texto-2">Acesso direto ou sem campanha identificada.</p>
        )}
      </Secao>

      <Secao titulo="Excluir esta pessoa (LGPD)">
        <ExcluirDefinitivamente key={lead.id} lead={lead} aoExcluir={aoExcluir} />
      </Secao>
    </div>
  )
}
