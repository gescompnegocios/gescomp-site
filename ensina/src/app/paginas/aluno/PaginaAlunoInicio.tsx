import { lazy, Suspense, useEffect, useState } from 'react'
import { situacao, zoomDisponivel } from './situacao'
import { useLocation } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { BotaoLink, Button } from '@/components/ui/Button'
import { classesDoBotao } from '@/components/ui/botao-classes'
import { ROTAS } from '@/config/rotas'
import { SITE_PRINCIPAL_URL } from '@/config/ambiente'
import { EmptyState } from '@/components/ui/EmptyState'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { formatarDataHora } from '@/lib/datas'
import { rotuloDoTema, seloDoEncontro, seloDaContratacao } from '@/lib/rotulos'
import {
  AUTH_SIMULADA,
  obterAgendaSimulada,
  obterEstadoDoAlunoSimulado,
} from '@/features/auth/cliente'
import { useSessao } from '@/features/auth/sessao-contexto'
import { mensagemCadastro } from '@/features/cadastro/api'
import { BotaoWhatsAppDaGabriela } from '@/features/contato/BotaoWhatsAppDaGabriela'
import {
  criarIcs,
  enderecoDeDadosIcs,
  linkGoogleAgenda,
  NOME_ARQUIVO_ICS,
  type DadosEncontroIcs,
} from '@/lib/ics'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { useFormatosPublicos } from '@/features/catalogo/hooks'
import { CancelarEncontro } from '@/features/aluno/CancelarEncontro'
import { saldoDeEncontros } from '@/features/aluno/saldo'
import { CHAVE_DOS_ALUNOS_SIMULADOS } from '@/features/painel/alunos/chave-simulada'

type Contrato = {
  id: string
  tema_slug: string | null
  tema_outro: string | null
  encontros_total: number
  status: string
  prazo_agendamento?: string | null
  pago_em?: string | null
  valor?: number
  forma_pagamento?: string
}
type Encontro = {
  id: string
  contratacao_id: string
  numero: number
  inicio: string
  fim: string
  status: string
  link_reuniao: string | null
  tema?: string
  remarcacoes?: number
}
type Dados = {
  contratos: Contrato[]
  encontros: Encontro[]
  materiais: { encontro_id: string | null }[]
}
async function carregar(id: string, email: string): Promise<Dados> {
  if (AUTH_SIMULADA) {
    const [{ lerEncontros }, { lerAlunoSimuladoPorEmail }] = await Promise.all([
      obterAgendaSimulada(),
      obterEstadoDoAlunoSimulado(),
    ])
    const aluno = lerAlunoSimuladoPorEmail(email)
    const ids = new Set(aluno?.contratacoes.map((c) => c.id) ?? [])
    const extras = lerEncontros()
      .filter((e) => ids.has(e.contratacao))
      .map((e) => ({
        id: e.id,
        contratacao_id: e.contratacao,
        numero: 1,
        inicio: e.inicio,
        fim: e.fim,
        status: e.status,
        link_reuniao: e.link,
        tema: e.tema,
        remarcacoes: e.remarcacoes,
      }))
    return {
      contratos: aluno?.contratacoes ?? [],
      encontros: [...(aluno?.encontros ?? []), ...extras],
      materiais: aluno?.materiais ?? [],
    }
  }
  const { obterSupabase } = await import('@/lib/supabase')
  const db = obterSupabase()
  const [c, e] = await Promise.all([
    db
      .from('contratacoes')
      .select('id,tema_slug,tema_outro,encontros_total,status,prazo_agendamento')
      .eq('aluno_id', id),
    db
      .from('encontros')
      .select('id,contratacao_id,numero,inicio,fim,status,link_reuniao,remarcacoes')
      .eq('aluno_id', id),
  ])
  if (c.error || e.error) throw new Error('Falha ao carregar')
  const ids = (c.data ?? []).map((contrato) => contrato.id)
  const m = ids.length
    ? await db.from('materiais').select('encontro_id').in('contratacao_id', ids)
    : { data: [], error: null }
  if (m.error) throw new Error('Falha ao carregar')
  return { contratos: c.data ?? [], encontros: e.data ?? [], materiais: m.data ?? [] }
}
function linksDeCalendario(dados: DadosEncontroIcs) {
  try {
    return { google: linkGoogleAgenda(dados), arquivo: enderecoDeDadosIcs(criarIcs(dados)) }
  } catch (erro) {
    // Uma data inconsistente impede a exportação, mas não a leitura do encontro nem a remarcação.
    if (erro instanceof RangeError || erro instanceof TypeError) return null
    throw erro
  }
}
// Botões de contorno sobre o fundo petróleo escuro do cartão principal.
const botaoNoCartao = classesDoBotao(
  'contorno',
  'normal',
  'border-agua/65! px-4! text-sm! text-white! hover:bg-petroleo!',
)
// Só na demonstração: fora dela o código de teste nem entra no pacote publicado.
const MinhasComprasDeTeste = import.meta.env.DEV && AUTH_SIMULADA
  ? lazy(() =>
      import('@/features/aluno/MinhasComprasDeTeste').then((m) => ({
        default: m.MinhasComprasDeTeste,
      })),
    )
  : null
const tempoDeEspera = new Intl.RelativeTimeFormat('pt-BR')
function proximoEncontro(inicio: number, agora: number) {
  const minutos = Math.ceil((inicio - agora) / 60000)
  if (minutos >= 1440) return tempoDeEspera.format(Math.floor(minutos / 1440), 'day')
  if (minutos >= 60) return tempoDeEspera.format(Math.floor(minutos / 60), 'hour')
  return tempoDeEspera.format(minutos, 'minute')
}

export function PaginaAlunoInicio() {
  useTituloDaPagina('Início')
  const { usuario, perfil } = useSessao()
  const { state } = useLocation() as {
    state: { cadastroConcluido?: boolean; emailEnviado?: boolean } | null
  }
  const formatos = useFormatosPublicos()
  const [comprando, setComprando] = useState(false)
  const [pacote, setPacote] = useState(0)
  const [salvandoCompra, setSalvandoCompra] = useState(false)
  const [retornoCompra, setRetornoCompra] = useState<{ texto: string; erro?: boolean } | null>(null)
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setAgora(Date.now()), 30000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    let ativo = true
    if (usuario)
      void carregar(usuario.id, usuario.email)
        .then((d) => {
          if (ativo) setDados(d)
        })
        .catch(() => {
          if (ativo) setErro(true)
        })
    return () => {
      ativo = false
    }
  }, [usuario, tentativa])
  useEffect(() => {
    if (!AUTH_SIMULADA) return
    const atualizarSaldo = (evento: StorageEvent) => {
      if (evento.key === CHAVE_DOS_ALUNOS_SIMULADOS) setTentativa((n) => n + 1)
    }
    window.addEventListener('storage', atualizarSaldo)
    return () => window.removeEventListener('storage', atualizarSaldo)
  }, [])
  const contratos = dados?.contratos.filter((c) => c.status !== 'cancelada') ?? []
  const saldo = saldoDeEncontros(contratos, dados?.encontros ?? [])
  const escolhido = formatos.find((formato) => formato.encontros === pacote)
  const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
  async function simularCompra() {
    if (!AUTH_SIMULADA || !usuario || !escolhido || salvandoCompra) return
    setSalvandoCompra(true)
    setRetornoCompra(null)
    try {
      const { obterAlunosSimulados, salvarAlunosSimulados } = await obterEstadoDoAlunoSimulado()
      const alunos = obterAlunosSimulados()
      const aluno = alunos.find(
        (a) => a.id === usuario.id || a.email.toLowerCase() === usuario.email.toLowerCase(),
      )
      if (!aluno?.ativo) throw new Error('Conta indisponível')
      const data = new Date().toISOString()
      aluno.contratacoes.push({
        id: crypto.randomUUID(),
        tema_slug: null,
        tema_outro: null,
        encontros_total: escolhido.encontros,
        valor: escolhido.valor,
        forma_pagamento: 'teste',
        pago_em: data,
        status: 'aguardando_agendamento',
        criado_em: data,
      })
      salvarAlunosSimulados(alunos)
      setDados(await carregar(usuario.id, usuario.email))
      setComprando(false)
      setRetornoCompra({ texto: 'Compra de teste confirmada. Os encontros já estão na sua conta.' })
    } catch {
      setRetornoCompra({
        texto: 'Não foi possível atualizar o saldo. Confira sua conta antes de tentar novamente.',
        erro: true,
      })
    } finally {
      setSalvandoCompra(false)
    }
  }
  const agendado = dados?.encontros
    .filter((e) => e.status === 'agendado' && contratos.some((c) => c.id === e.contratacao_id))
    .sort((a, b) => a.inicio.localeCompare(b.inicio))[0]
  const contrato =
    contratos.find((c) => c.id === agendado?.contratacao_id) ??
    contratos.find((c) => c.status !== 'concluida') ??
    contratos[0]
  const encontros = dados?.encontros.filter((e) => e.contratacao_id === contrato?.id) ?? []
  const semMaterial = encontros.some(
    (e) => e.status === 'realizado' && !dados?.materiais.some((m) => m.encontro_id === e.id),
  )
  const inicio = agendado ? Date.parse(agendado.inicio) : 0
  const zoom =
    agendado?.link_reuniao &&
    /^https:\/\//i.test(agendado.link_reuniao) &&
    zoomDisponivel(inicio, agora)
      ? agendado.link_reuniao
      : null
  const card = situacao(Boolean(agendado), semMaterial, contrato?.status ?? '')
  const calendario =
    agendado && contrato
      ? linksDeCalendario({
          id: agendado.id,
          tema: agendado.tema || rotuloDoTema(contrato),
          inicio: agendado.inicio,
          fim: agendado.fim,
          numero: agendado.numero,
          encontrosTotal: contrato.encontros_total,
          remarcacoes: agendado.remarcacoes,
          linkReuniao: agendado.link_reuniao,
        })
      : null
  return (
    <div className="w-full min-w-0 max-w-3xl space-y-6">
      {state?.cadastroConcluido && (
        <p
          role="status"
          className="rounded-botao border-l-4 border-sucesso bg-sucesso-fundo px-4 py-3 font-semibold text-sucesso"
        >
          {mensagemCadastro(state.emailEnviado === true)}
        </p>
      )}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-h2">Olá, {perfil?.nome.split(' ')[0] || 'aluno'}!</h1>
          <p className="mt-1 text-sm text-texto-2">
            Acompanhe sua mentoria e encontre seus próximos passos.
          </p>
        </div>
      </header>
      {dados && !erro && (
        <section
          aria-labelledby="saldo-de-encontros"
          className="rounded-card border border-linha bg-campo p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 id="saldo-de-encontros" className="text-h3">
                Seu saldo de encontros
              </h2>
              <p className="mt-2 font-semibold text-petroleo-escuro">
                {saldo.disponiveis}{' '}
                {saldo.disponiveis === 1 ? 'encontro disponível' : 'encontros disponíveis'}
              </p>
              <p className="mt-1 text-sm text-texto-2">
                {saldo.agendados} {saldo.agendados === 1 ? 'já agendado' : 'já agendados'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {saldo.podeAgendar && (
                <BotaoLink to={ROTAS.aluno.agendar}>Agendar encontro</BotaoLink>
              )}
              <Button
                type="button"
                variante="contorno"
                aria-expanded={comprando}
                onClick={() => {
                  setComprando(!comprando)
                  setRetornoCompra(null)
                }}
              >
                {comprando ? 'Fechar opções' : 'Comprar mais encontros'}
              </Button>
            </div>
          </div>
          {comprando && (
            <div className="mt-5 space-y-4 border-t border-linha pt-4">
              <p className="text-sm text-texto-2">
                Escolha a quantidade. Você decide o assunto ao agendar.
              </p>
              {formatos.length > 0 ? (
                <fieldset className="grid gap-2 sm:grid-cols-3">
                  <legend className="sr-only">Quantidade de encontros</legend>
                  {formatos.map((formato) => (
                    <label
                      key={formato.encontros}
                      className="flex cursor-pointer items-center gap-2 rounded-botao border border-linha bg-superficie px-3 py-3 text-sm"
                    >
                      <input
                        type="radio"
                        name="encontros-adicionais"
                        checked={pacote === formato.encontros}
                        disabled={salvandoCompra}
                        onChange={() => setPacote(formato.encontros)}
                      />
                      <span>
                        <strong className="block">
                          {formato.encontros} {formato.encontros === 1 ? 'encontro' : 'encontros'}
                        </strong>
                        {moeda.format(formato.valor)}
                      </span>
                    </label>
                  ))}
                </fieldset>
              ) : (
                <p role="status" className="text-sm">
                  Nenhum pacote disponível no momento.
                </p>
              )}
              {AUTH_SIMULADA ? (
                <>
                  <Button
                    type="button"
                    disabled={!escolhido}
                    carregando={salvandoCompra}
                    onClick={simularCompra}
                  >
                    Simular compra
                  </Button>
                  <p className="text-sm text-texto-2">Não será feita nenhuma cobrança.</p>
                </>
              ) : (
                <p className="text-sm text-texto-2">A compra online ainda não está disponível.</p>
              )}
            </div>
          )}
          {retornoCompra && (
            <p role={retornoCompra.erro ? 'alert' : 'status'} className="mt-4 text-sm">
              {retornoCompra.texto}
            </p>
          )}
        </section>
      )}
      {erro ? (
        <div
          role="alert"
          className="rounded-botao border-l-4 border-erro bg-erro-fundo px-4 py-3 text-erro"
        >
          <p className="font-semibold">Não foi possível carregar sua mentoria.</p>
          <Button
            variante="texto"
            onClick={() => {
              setErro(false)
              setTentativa((n) => n + 1)
            }}
          >
            Tentar novamente
          </Button>
        </div>
      ) : !dados ? (
        <SkeletonTexto linhas={4} />
      ) : !contrato ? (
        <EmptyState
          titulo="Sua mentoria"
          descricao="Você ainda não tem uma mentoria cadastrada. Fale com a GESCOMP se precisar de ajuda."
          acao={<BotaoWhatsAppDaGabriela>Falar com a Gabriela</BotaoWhatsAppDaGabriela>}
        />
      ) : (
        <>
          <section className="rounded-card border-t-4 border-laranja bg-petroleo-escuro p-5 text-white sm:p-8 [&_:focus-visible]:outline-laranja">
            <h2 className="text-h3 text-white">
              {card === 'agendado'
                ? 'Seu próximo encontro'
                : card === 'material'
                  ? 'Seu material está sendo preparado'
                  : card === 'concluida'
                    ? 'Mentoria concluída'
                    : 'Vamos agendar seu encontro?'}
            </h2>
            {agendado ? (
              <>
                <p className="mt-3 text-xl font-semibold text-white">
                  <time dateTime={agendado.inicio}>{formatarDataHora(agendado.inicio)}</time>
                </p>
                <p className="mt-1 text-sm text-agua">
                  Horário de Brasília ·{' '}
                  {agora < inicio
                    ? `começa ${proximoEncontro(inicio, agora)}`
                    : 'o horário do encontro chegou'}
                </p>
                {zoom ? (
                  <a
                    className={classesDoBotao('primario', 'normal', 'mt-5')}
                    href={zoom}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Entrar no Zoom
                  </a>
                ) : (
                  <p className="mt-4 text-sm text-agua">
                    {agendado.link_reuniao
                      ? 'O Zoom abre 15 minutos antes do início e fica disponível até 2 horas depois.'
                      : 'O link do Zoom aparecerá aqui assim que estiver disponível.'}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-3">
                  {calendario && (
                    <>
                      <a
                        className={botaoNoCartao}
                        href={calendario.google}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Google Agenda
                      </a>
                      <a
                        className={botaoNoCartao}
                        href={calendario.arquivo}
                        download={NOME_ARQUIVO_ICS}
                      >
                        Adicionar ao calendário
                      </a>
                    </>
                  )}
                  <BotaoWhatsAppDaGabriela
                    className="border-agua/65! px-4! text-sm! text-white! hover:bg-petroleo!"
                    fallback={
                      <a className={botaoNoCartao} href={SITE_PRINCIPAL_URL}>
                        Preciso remarcar: canais da GESCOMP
                      </a>
                    }
                  >
                    Preciso remarcar
                  </BotaoWhatsAppDaGabriela>
                  {!AUTH_SIMULADA && import.meta.env.VITE_EXCLUSAO_CONTA === "true" && agora < inicio && (
                    <CancelarEncontro id={agendado.id} inicio={agendado.inicio} className="border-agua/65! px-4! text-sm! text-white! hover:bg-petroleo!" aoCancelar={() => setTentativa((n) => n + 1)} />
                  )}
                </div>
                {!calendario && (
                  <p className="mt-3 text-sm text-agua">
                    Os links de calendário não estão disponíveis para este encontro.
                  </p>
                )}
              </>
            ) : card === 'material' ? (
              <p className="mt-3">
                A Gabriela está preparando o seu material. Você receberá um e-mail.
              </p>
            ) : card === 'concluida' ? (
              <BotaoLink
                variante="contorno"
                className="mt-4 border-agua/65! px-4! text-sm! text-white! hover:bg-petroleo!"
                to={ROTAS.aluno.materiais}
              >
                Ver meus materiais
              </BotaoLink>
            ) : (
              <>
                <p className="mt-3">
                  {saldo.podeAgendar
                    ? 'Use o botão no seu saldo para escolher um horário.'
                    : 'Não há um novo horário para reservar neste momento.'}
                  {contrato.prazo_agendamento &&
                    ` Agende até ${contrato.prazo_agendamento.split('-').reverse().join('/')}.`}
                </p>
              </>
            )}
          </section>
          <section>
            <h2 className="text-h3">Minha mentoria</h2>
            <div className="mt-4 space-y-5">
              {contratos.map((c) => {
                const historico = dados.encontros
                  .filter((e) => e.contratacao_id === c.id)
                  .sort((a, b) => a.inicio.localeCompare(b.inicio))
                // O status do contrato só muda depois do primeiro encontro; com horário marcado, o aluno vê "Agendado".
                const contratoSelo =
                  c.status === 'aguardando_agendamento' &&
                  historico.some((e) => e.status === 'agendado')
                    ? seloDoEncontro('agendado')
                    : seloDaContratacao(c.status)
                const realizados = historico.filter((e) => e.status === 'realizado').length
                return (
                  <article
                    key={c.id}
                    className="rounded-card border border-linha bg-superficie p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="min-w-0 break-words font-semibold">
                        {c.tema_slug || c.tema_outro ? rotuloDoTema(c) : 'Pacote de encontros'}
                      </h3>
                      <Badge tom={contratoSelo.tom}>{contratoSelo.rotulo}</Badge>
                    </div>
                    <p className="mt-2 text-texto-2">
                      {realizados} de {c.encontros_total}{' '}
                      {c.encontros_total === 1 ? 'encontro realizado' : 'encontros realizados'}
                    </p>
                    {historico.length > 0 && (
                      <ul className="mt-4 space-y-2">
                        {historico.map((e) => {
                          const selo = seloDoEncontro(e.status)
                          return (
                            <li
                              key={e.id}
                              className="flex flex-wrap items-center justify-between gap-2 border-t border-linha py-2"
                            >
                              <time dateTime={e.inicio} className="text-sm">
                                {formatarDataHora(e.inicio)}
                              </time>
                              <Badge tom={selo.tom}>{selo.rotulo}</Badge>
                              {!AUTH_SIMULADA && import.meta.env.VITE_EXCLUSAO_CONTA === "true" && e.id !== agendado?.id && e.status === "agendado" && Date.parse(e.inicio) > agora && (
                                <CancelarEncontro id={e.id} inicio={e.inicio} aoCancelar={() => setTentativa((n) => n + 1)} />
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </article>
                )
              })}
            </div>
          </section>
        </>
      )}
      {MinhasComprasDeTeste && usuario && dados && (
        <Suspense fallback={null}>
          <MinhasComprasDeTeste
            aluno={usuario.id}
            compras={dados.contratos.filter((c) => c.forma_pagamento === 'teste').reverse()}
          />
        </Suspense>
      )}
      <section>
        <h2 className="text-h3">Como funciona</h2>
        <ol className="mt-4 list-outside list-decimal space-y-2 pl-6 text-texto-2">
          <li>Escolha o assunto ao agendar seu encontro.</li>
          <li>Converse com a Gabriela sobre sua necessidade.</li>
          <li>Participe do encontro ao vivo.</li>
          <li>Receba o material para consultar depois.</li>
        </ol>
      </section>
      <section>
        <h2 className="text-h3">Precisa de ajuda?</h2>
        <p className="mt-2 mb-4 text-texto-2">
          A Gabriela está à disposição para tirar suas dúvidas.
        </p>
        <BotaoWhatsAppDaGabriela>Falar com a Gabriela</BotaoWhatsAppDaGabriela>
      </section>
    </div>
  )
}
