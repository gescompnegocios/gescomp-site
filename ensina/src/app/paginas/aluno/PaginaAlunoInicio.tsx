import { useEffect, useState } from 'react'
import { situacao, zoomDisponivel } from './situacao'
import { Link, useLocation } from 'react-router-dom'
import {
  AUTH_SIMULADA,
  obterAgendaSimulada,
  obterEstadoDoAlunoSimulado,
} from '@/features/auth/cliente'
import { useSessao } from '@/features/auth/sessao-contexto'
import { mensagemCadastro } from '@/features/cadastro/api'
import { BotaoWhatsAppDaGabriela } from '@/features/contato/BotaoWhatsAppDaGabriela'
import { criarIcs, enderecoDeDadosIcs, linkGoogleAgenda, NOME_ARQUIVO_ICS } from '@/lib/ics'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

type Contrato = {
  id: string
  tema_slug: string | null
  tema_outro: string | null
  encontros_total: number
  status: string
  prazo_agendamento?: string | null
}
type Encontro = {
  id: string
  contratacao_id: string
  numero: number
  inicio: string
  fim: string
  status: string
  link_reuniao: string | null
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
const dataHora = (s: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(new Date(s))
const tema = (c: Contrato) => c.tema_outro || c.tema_slug?.replace(/-/g, ' ') || 'Mentoria'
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
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState(false)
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
  }, [usuario])
  const contratos = dados?.contratos.filter((c) => c.status !== 'cancelada') ?? []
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
      ? {
          id: agendado.id,
          tema: tema(contrato),
          inicio: agendado.inicio,
          fim: agendado.fim,
          numero: agendado.numero,
          encontrosTotal: contrato.encontros_total,
          remarcacoes: agendado.remarcacoes,
          linkReuniao: agendado.link_reuniao,
        }
      : null
  return (
    <div className="max-w-4xl space-y-10">
      {state?.cadastroConcluido && (
        <p role="status">{mensagemCadastro(state.emailEnviado === true)}</p>
      )}
      <header>
        <h1 className="text-h1">Olá, {perfil?.nome.split(' ')[0] || 'aluno'}!</h1>
        <p className="mt-2 text-texto-2">Acompanhe sua mentoria e encontre seus próximos passos.</p>
      </header>
      {erro ? (
        <p role="alert">
          Não foi possível carregar sua mentoria. Atualize a página para tentar novamente.
        </p>
      ) : !dados ? (
        <p role="status">Carregando sua mentoria...</p>
      ) : !contrato ? (
        <section className="rounded-xl border border-linha bg-superficie p-6">
          <h2 className="text-h3">Sua mentoria</h2>
          <p className="mt-3">
            Você ainda não tem uma mentoria cadastrada. Fale com a GESCOMP se precisar de ajuda.
          </p>
        </section>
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
                <p className="mt-3 text-base text-agua">
                  {dataHora(agendado.inicio)} (horário de Brasília)
                </p>
                <p className="mt-2 text-sm text-agua">
                  {agora < inicio
                    ? `O encontro começa ${proximoEncontro(inicio, agora)}.`
                    : 'O horário do encontro chegou.'}
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  {zoom ? (
                    <a
                      className="inline-flex min-h-11 items-center rounded-botao bg-laranja px-4 py-2 font-semibold text-petroleo-escuro hover:bg-laranja-hover"
                      href={zoom}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Entrar no Zoom
                    </a>
                  ) : (
                    <span className="w-full text-sm text-agua">
                      {agendado.link_reuniao
                        ? 'Zoom disponível de 15 minutos antes até 2 horas após o início.'
                        : 'O link do Zoom aparecerá aqui assim que estiver disponível.'}
                    </span>
                  )}
                  {calendario && (
                    <>
                      <a
                        className="inline-flex min-h-11 items-center rounded-botao border border-agua/50 px-3 py-2 text-sm font-semibold text-white hover:bg-petroleo"
                        href={linkGoogleAgenda(calendario)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Google Agenda
                      </a>
                      <a
                        className="inline-flex min-h-11 items-center rounded-botao border border-agua/50 px-3 py-2 text-sm font-semibold text-white hover:bg-petroleo"
                        href={enderecoDeDadosIcs(criarIcs(calendario))}
                        download={NOME_ARQUIVO_ICS}
                      >
                        Baixar .ics
                      </a>
                    </>
                  )}
                </div>
                <div className="mt-2">
                  <BotaoWhatsAppDaGabriela>Preciso remarcar</BotaoWhatsAppDaGabriela>
                </div>
              </>
            ) : card === 'material' ? (
              <p className="mt-3">
                A Gabriela está preparando o seu material. Você receberá um e-mail.
              </p>
            ) : card === 'concluida' ? (
              <Link
                className="mt-4 inline-flex min-h-11 items-center font-semibold text-agua underline"
                to="/aluno/materiais"
              >
                Ver meus materiais
              </Link>
            ) : (
              <>
                <p className="mt-3">
                  Escolha o melhor horário para começar.
                  {contrato.prazo_agendamento &&
                    ` Agende até ${contrato.prazo_agendamento.split('-').reverse().join('/')}.`}
                </p>
                <Link
                  className="mt-4 inline-flex min-h-12 items-center rounded-botao bg-laranja px-5 py-2 font-semibold text-petroleo-escuro hover:bg-laranja-hover"
                  to="/aluno/agendar"
                >
                  Agendar meu encontro
                </Link>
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
                return (
                  <article key={c.id} className="rounded-xl border border-linha p-5">
                    <h3 className="font-semibold capitalize">{tema(c)}</h3>
                    <p className="mt-2 text-texto-2">
                      {c.encontros_total} {c.encontros_total === 1 ? 'encontro' : 'encontros'} ·{' '}
                      {historico.filter((e) => e.status === 'realizado').length} de{' '}
                      {c.encontros_total} realizados
                    </p>
                    {historico.length > 0 && (
                      <ul className="mt-4 space-y-2">
                        {historico.map((e) => (
                          <li key={e.id}>
                            {dataHora(e.inicio)} —{' '}
                            {e.status === 'realizado'
                              ? 'Realizado'
                              : e.status === 'agendado'
                                ? 'Agendado'
                                : e.status === 'falta'
                                  ? 'Não realizado'
                                  : 'Cancelado'}
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                )
              })}
            </div>
          </section>
        </>
      )}
      <section>
        <h2 className="text-h3">Como funciona</h2>
        <ol className="mt-4 list-inside list-decimal space-y-2 text-texto-2">
          <li>Escolha o tema da sua mentoria.</li>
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
