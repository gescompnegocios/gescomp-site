import { useEffect, useRef, useState } from 'react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import listPlugin from '@fullcalendar/list'
import interactionPlugin, { Draggable } from '@fullcalendar/interaction'
import luxonPlugin from '@fullcalendar/luxon3'
import ptBr from '@fullcalendar/core/locales/pt-br'
import { Link } from 'react-router-dom'
import { lerBloqueios, salvarBloqueios } from '@/features/painel/agenda/bloqueios-simulados'
import { gerarDadosSimulados } from '@/features/painel/agenda/dados-simulados'
import './agenda.css'
import { AUTH_SIMULADA } from '@/features/auth/cliente'
import { obterApiAlunos } from '@/features/painel/alunos/cliente'
import { obterApiAgenda } from '@/features/painel/agenda/cliente'
import { encontrosDaAgenda, type EncontroAgenda } from '@/features/painel/agenda/encontros-reais'
import { PainelDeMateriais } from '@/features/painel/materiais/PainelDeMateriais'
import type { Aluno } from '@/features/painel/alunos/tipos'
import type { FaixaDeDisponibilidade } from '@/features/painel/agenda/tipos'
import { obterSupabase } from '@/lib/supabase'
import {
  criarEncontro,
  lerEncontros,
  moverEncontro,
  salvarEncontros,
  type EncontroSimulado,
} from '@/features/painel/agenda/encontros-simulados'

const campo = 'w-full rounded-lg border border-linha bg-white px-3 py-2 text-sm'
const botao =
  'rounded-lg bg-petroleo px-4 py-2 text-sm font-semibold text-white disabled:opacity-50'
const local = (s: string) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(new Date(s))
    .replace(' ', 'T')
const iso = (s: string) => new Date(`${s}:00-03:00`).toISOString()

const dataDoCalendario = (valor: string, diaInteiro: boolean) =>
  diaInteiro ? `${valor.slice(0, 10)}T19:00` : local(valor)

export function PaginaPainelAgenda() {
  const [encontros, setEncontros] = useState<EncontroAgenda[]>(() =>
    AUTH_SIMULADA ? lerEncontros() : [],
  )
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [inicio, setInicio] = useState('')
  const [link, setLink] = useState('')
  const [novo, setNovo] = useState(false)
  const [contrato, setContrato] = useState('simulado')
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [base] = useState(() => gerarDadosSimulados(new Date()))
  const [alunos, setAlunos] = useState<Aluno[]>([])
  const [faixas, setFaixas] = useState<FaixaDeDisponibilidade[]>([])
  const [carregando, setCarregando] = useState(!AUTH_SIMULADA)
  async function carregarReal() {
    const [apiAlunos, apiAgenda] = await Promise.all([obterApiAlunos(), obterApiAgenda()])
    const [lista, disponibilidade, bloqueiosReais] = await Promise.all([
      apiAlunos.listar(), apiAgenda.listarDisponibilidade(), apiAgenda.listarBloqueios(),
    ])
    setAlunos(lista)
    setEncontros(encontrosDaAgenda(lista))
    setFaixas(disponibilidade)
    setBloqueios(bloqueiosReais)
  }
  useEffect(() => {
    if (!AUTH_SIMULADA) {
      void carregarReal().catch((e: unknown) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar a agenda.')).finally(() => setCarregando(false))
    }
  }, [])
  const [bloqueios, setBloqueios] = useState(() => (AUTH_SIMULADA ? lerBloqueios() : []))
  const arrastavel = useRef<HTMLDivElement>(null)
  const [pendente, setPendente] = useState<{ id: string; inicio: string; fim?: string } | null>(
    null,
  )
  useEffect(() => {
    if (!arrastavel.current) return
    const d = new Draggable(arrastavel.current, { eventData: { create: false } })
    return () => d.destroy()
  }, [])
  const [diasEspera] = useState(() => {
    if (!AUTH_SIMULADA) return 0
    const chave = 'gescomp-ensina-cadastro-simulado-v1'
    let data = localStorage.getItem(chave)
    if (!data) {
      data = new Date(Date.now() - 6 * 86400000).toISOString()
      localStorage.setItem(chave, data)
    }
    return Math.max(0, Math.floor((Date.now() - Date.parse(data)) / 86400000))
  })
  const [tipoNovo, setTipoNovo] = useState<'encontro' | 'bloqueio'>('encontro')
  const [notificar, setNotificar] = useState(true)
  const encontro = encontros.find((e) => e.id === selecionado)
  function guardar(lista: EncontroSimulado[], mensagem: string) {
    salvarEncontros(lista)
    setEncontros(lista)
    setErro('')
    setAviso(mensagem)
  }
  function checarBloqueios(inicio: string, fim: string) {
    if (
      bloqueios.some(
        (b) => Date.parse(inicio) < Date.parse(b.fim) && Date.parse(fim) > Date.parse(b.inicio),
      )
    )
      throw new Error('Este horário está bloqueado.')
  }
  function criar() {
    try {
      if (tipoNovo === 'bloqueio') {
        const data = iso(inicio)
        const bloqueio = {
          id: `bloqueio-${Date.now()}`,
          inicio: data,
          fim: new Date(Date.parse(data) + 5400000).toISOString(),
          motivo: 'Bloqueio',
          criado_em: new Date().toISOString(),
        }
        if (
          encontros.some(
            (e) =>
              e.status === 'agendado' &&
              Date.parse(data) < Date.parse(e.fim) &&
              Date.parse(bloqueio.fim) > Date.parse(e.inicio),
          )
        )
          throw new Error('Este horário está ocupado.')
        const novosBloqueios = [...bloqueios, bloqueio]
        salvarBloqueios(novosBloqueios)
        setBloqueios(novosBloqueios)
        setNovo(false)
        setAviso('Bloqueio fictício salvo neste navegador.')
        return
      }
      const e = criarEncontro(encontros, contrato, iso(inicio))
      checarBloqueios(e.inicio, e.fim)
      guardar([...encontros, e], 'Encontro fictício agendado.')
      setNovo(false)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Confira o horário.')
    }
  }
  function remarcar(id: string, data: string, fim?: string) {
    try {
      const atual = encontros.find((e) => e.id === id)
      if (!atual) throw new Error('Encontro não encontrado.')
      checarBloqueios(
        data,
        fim ??
          new Date(
            Date.parse(data) + Date.parse(atual.fim) - Date.parse(atual.inicio),
          ).toISOString(),
      )
      guardar(
        moverEncontro(encontros, id, data, fim),
        'Encontro fictício remarcado. Nenhum e-mail foi enviado.',
      )
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Confira o horário.')
    }
  }
  async function atualizar(mudancas: Partial<EncontroSimulado>) {
    if (!AUTH_SIMULADA && encontro) {
      try {
        const dados = mudancas.status ? { status: mudancas.status } : { link_reuniao: mudancas.link || null }
        const { data, error } = await obterSupabase().from('encontros').update(dados).eq('id', encontro.id).select('id')
        if (error || !data?.length) throw new Error('Não foi possível salvar a alteração. Atualize a agenda e tente novamente.')
        await carregarReal()
        setErro('')
        setAviso('Alteração salva.')
      } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar a alteração.') }
      return
    }
    if (encontro)
      guardar(
        encontros.map((e) => (e.id === encontro.id ? { ...e, ...mudancas } : e)),
        'Alteração salva somente na simulação.',
      )
  }
  const alunoSelecionado = alunos.find((a) => a.id === encontro?.alunoId)
  const aguardando = !encontros.some((e) => e.contratacao === 'simulado' && e.status === 'agendado')
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-h1">Agenda</h1>
        <p className="mt-1 text-sm text-texto-2">
          Organize os encontros e acompanhe quem precisa agendar.
        </p>
      </div>
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
        Modo de demonstração: dados fictícios neste navegador. Nenhum e-mail é enviado.
      </p>
      {erro && (
        <p role="alert" className="rounded-lg bg-erro-fundo p-3 text-sm text-erro">
          {erro}
        </p>
      )}
      {aviso && (
        <p role="status" className="text-sm text-petroleo">
          {aviso}
        </p>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <section
          className="min-w-0 rounded-xl border border-linha bg-white p-3 sm:p-5"
          aria-label="Calendário de encontros"
        >
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin, luxonPlugin]}
            locale={ptBr}
            timeZone="America/Sao_Paulo"
            initialView={
              window.matchMedia('(max-width: 640px)').matches ? 'listWeek' : 'timeGridWeek'
            }
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
            }}
            buttonText={{ today: 'Hoje', month: 'Mês', week: 'Semana', day: 'Dia', list: 'Lista' }}
            height="auto"
            selectable={AUTH_SIMULADA}
            editable={AUTH_SIMULADA}
            events={[
              ...(AUTH_SIMULADA ? base.faixas : faixas).map((f) => ({
                daysOfWeek: [f.dia_semana],
                startTime: f.hora_inicio,
                endTime: f.hora_fim,
                display: 'background',
                backgroundColor: 'var(--color-agua)',
              })),
              ...bloqueios.map((b) => ({
                id: b.id,
                start: b.inicio,
                end: b.fim,
                display: 'background',
                classNames: ['agenda-bloqueio'],
              })),
              ...encontros.map((e) => ({
                id: e.id,
                title: `${e.aluno} · ${e.tema}`,
                start: e.inicio,
                end: e.fim,
                backgroundColor:
                  e.status === 'agendado'
                    ? 'var(--color-petroleo)'
                    : e.status === 'realizado'
                      ? 'var(--color-sucesso)'
                      : e.status === 'falta'
                        ? 'var(--color-ambar)'
                        : 'var(--color-texto-2)',
                textColor:
                  e.status === 'falta' ? 'var(--color-petroleo-escuro)' : 'var(--color-superficie)',
                extendedProps: { status: e.status },
              })),
            ]}
            eventClick={(info) => {
              const escolhido = encontros.find((item) => item.id === info.event.id)
              if (!escolhido) return
              setInicio(local(escolhido.inicio))
              setLink(escolhido.link)
              setSelecionado(escolhido.id)
              setNovo(false)
              setErro('')
            }}
            select={(info) => {
              setInicio(dataDoCalendario(info.startStr, info.allDay))
              setNovo(true)
              setSelecionado(null)
              setErro('')
            }}
            droppable={AUTH_SIMULADA}
            drop={(info) => {
              if (!aguardando) return
              setContrato('simulado')
              setInicio(dataDoCalendario(info.dateStr, info.allDay))
              setNovo(true)
              setSelecionado(null)
              setTipoNovo('encontro')
            }}
            eventDrop={(info) => {
              const data = info.event.start?.toISOString()
              const fim = info.event.end?.toISOString()
              info.revert()
              if (data) {
                setPendente({ id: info.event.id, inicio: data, fim })
                setNotificar(true)
                setSelecionado(null)
                setNovo(false)
              }
            }}
            eventResize={(info) => {
              const data = info.event.start?.toISOString()
              const fim = info.event.end?.toISOString()
              info.revert()
              if (data && fim) {
                setPendente({ id: info.event.id, inicio: data, fim })
                setNotificar(true)
                setSelecionado(null)
                setNovo(false)
              }
            }}
          />
        </section>
        <aside className="space-y-4">
          {AUTH_SIMULADA && <section className="rounded-xl border border-linha bg-white p-4">
            <h2 className="font-semibold">Aguardando agendamento</h2>
            <div
              ref={arrastavel}
              className="mt-2 cursor-grab rounded-lg border border-linha p-3 text-sm text-texto-2"
            >
              {aguardando
                ? 'Aluno de exemplo · Mentoria de exemplo'
                : 'Nenhum aluno aguardando neste exemplo.'}
              {aguardando && (
                <span className="mt-1 block text-xs">
                  Cadastro fictício há {diasEspera} dias{' '}
                  {diasEspera > 5 && (
                    <strong className="text-erro">· Atenção: mais de 5 dias</strong>
                  )}
                </span>
              )}
            </div>
            <button
              className={`${botao} mt-4`}
              onClick={() => {
                setInicio(local(new Date(Date.now() + 86400000).toISOString()))
                setTipoNovo('encontro')
                setNovo(true)
                setSelecionado(null)
              }}
            >
              Novo encontro
            </button>
          </section>}
          {pendente && (
            <section
              className="space-y-3 rounded-xl border border-linha bg-white p-4"
              aria-label="Confirmar remarcação"
            >
              <h2 className="font-semibold">Confirmar alteração</h2>
              <p className="text-sm">Novo horário: {local(pendente.inicio).replace('T', ' ')}</p>
              <label className="flex gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={notificar}
                  onChange={(e) => setNotificar(e.target.checked)}
                />{' '}
                Avisar o aluno por e-mail
              </label>
              <p className="text-xs text-texto-2">Na simulação nenhum e-mail será enviado.</p>
              <div className="flex gap-3">
                <button
                  className={botao}
                  onClick={() => {
                    remarcar(pendente.id, pendente.inicio, pendente.fim)
                    setPendente(null)
                  }}
                >
                  Confirmar
                </button>
                <button onClick={() => setPendente(null)}>Cancelar</button>
              </div>
            </section>
          )}
          {novo && (
            <section className="space-y-3 rounded-xl border border-linha bg-white p-4">
              <h2 className="font-semibold">Novo horário</h2>
              <label className="block text-sm">
                Tipo
                <select
                  className={campo}
                  value={tipoNovo}
                  onChange={(e) => setTipoNovo(e.target.value as 'encontro' | 'bloqueio')}
                >
                  <option value="encontro">Encontro</option>
                  <option value="bloqueio">Bloquear horário</option>
                </select>
              </label>
              {tipoNovo === 'encontro' && (
                <label className="block text-sm">
                  Aluno
                  <select
                    className={campo}
                    value={contrato}
                    onChange={(e) => setContrato(e.target.value)}
                  >
                    <option value="simulado">Aluno de exemplo</option>
                  </select>
                </label>
              )}
              <label className="block text-sm">
                Data e horário
                <input
                  className={campo}
                  type="datetime-local"
                  value={inicio}
                  onChange={(e) => setInicio(e.target.value)}
                />
              </label>
              <div className="flex gap-2">
                <button className={botao} onClick={criar}>
                  Agendar
                </button>
                <button onClick={() => setNovo(false)}>Fechar</button>
              </div>
            </section>
          )}
          {encontro && (
            <section className="space-y-3 rounded-xl border border-linha bg-white p-4">
              <h2 className="font-semibold">{encontro.aluno}</h2>
              <p className="text-sm">
                {encontro.tema} · {encontro.status}
              </p>
              {AUTH_SIMULADA ? (
              <p className="text-sm">Materiais: nenhum material entregue neste exemplo.</p>
            ) : alunoSelecionado && (
              <PainelDeMateriais
                alunoId={alunoSelecionado.id}
                materiais={alunoSelecionado.materiais.filter((m) => m.contratacao_id === encontro.contratacao)}
                contratacoes={alunoSelecionado.contratacoes.filter((c) => c.id === encontro.contratacao)}
                encontros={alunoSelecionado.encontros.filter((e) => e.contratacao_id === encontro.contratacao)}
                aoAlterar={carregarReal}
              />
            )}
            {AUTH_SIMULADA ? (
              <>
                <label className="block text-sm">Remarcar para
                  <input className={campo} type="datetime-local" value={inicio} onChange={(e) => setInicio(e.target.value)} />
                </label>
                <button className={botao} onClick={() => {
                  try { setPendente({ id: encontro.id, inicio: iso(inicio) }); setSelecionado(null) }
                  catch { setErro('Informe uma data válida.') }
                }}>Confirmar remarcação</button>
              </>
            ) : <p className="text-sm text-texto-2">O agendamento e a remarcação pelo painel ainda não estão disponíveis.</p>}
            <label className="block text-sm">
                Link da reunião
                <input
                  className={campo}
                  type="url"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                />
              </label>
              <button
                className="text-sm text-petroleo underline"
                onClick={() => atualizar({ link })}
              >
                Salvar link
              </button>
              <div className="flex flex-wrap gap-2">
                {(['realizado', 'falta', 'cancelado'] as const).map((status) => (
                  <button
                    key={status}
                    className="rounded-lg border border-linha px-3 py-2 text-sm"
                    onClick={() => atualizar({ status })}
                  >
                    {status === 'realizado'
                      ? 'Realizado'
                      : status === 'falta'
                        ? 'Faltou'
                        : 'Cancelar encontro'}
                  </button>
                ))}
              </div>
              <Link className="block text-sm text-petroleo underline" to="/painel/alunos">
                Ver alunos
              </Link>
              <button className="text-sm underline" onClick={() => setSelecionado(null)}>
                Fechar
              </button>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
