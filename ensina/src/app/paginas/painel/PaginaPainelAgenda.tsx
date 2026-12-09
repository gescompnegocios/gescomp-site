import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { CalendarClock, ChevronRight, Clock3, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button, BotaoLink } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Sheet } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAvisos } from '@/components/ui/toast-contexto'
import { AvisoDeDemonstracao } from '@/features/painel/agenda/AvisoDeDemonstracao'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { FUSO_HORARIO, formatarDataHora, formatarHora } from '@/lib/datas'
import { seloDoEncontro } from '@/lib/rotulos'
import FullCalendar from '@fullcalendar/react'
import type { EventApi } from '@fullcalendar/core'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import listPlugin from '@fullcalendar/list'
import interactionPlugin, { Draggable } from '@fullcalendar/interaction'
import luxonPlugin from '@fullcalendar/luxon3'
import ptBr from '@fullcalendar/core/locales/pt-br'
import './agenda.css'
import { obterEstadoDoAlunoSimulado, type obterAgendaSimulada } from '@/features/auth/cliente'
import { TEMAS } from '@/config/funil'
import { obterApiAlunos } from '@/features/painel/alunos/cliente'
import { obterApiAgenda } from '@/features/painel/agenda/cliente'
import {
  contratosDaAgenda,
  encontrosDaAgenda,
  type EncontroAgenda,
} from '@/features/painel/agenda/encontros-reais'
import { PainelDeMateriais } from '@/features/painel/materiais/PainelDeMateriais'
import type { Aluno } from '@/features/painel/alunos/tipos'
import type { FaixaDeDisponibilidade } from '@/features/painel/agenda/tipos'
import { linkHttpsSeguro } from '@/lib/links'
import { obterSupabase } from '@/lib/supabase'
import type { EncontroSimulado } from '@/features/painel/agenda/encontros-simulados'

const STATUS = ['agendado', 'realizado', 'falta', 'cancelado'] as const
const CONSULTA_CELULAR = '(max-width: 639.98px)'
const CONSULTA_LATERAL = '(min-width: 1280px)'
const celularAgora = () => window.matchMedia(CONSULTA_CELULAR).matches
const lateralAgora = () => window.matchMedia(CONSULTA_LATERAL).matches
function observarLargura(avisar: () => void) {
  const consultas = [CONSULTA_CELULAR, CONSULTA_LATERAL].map((q) => window.matchMedia(q))
  consultas.forEach((q) => q.addEventListener('change', avisar))
  return () => consultas.forEach((q) => q.removeEventListener('change', avisar))
}
const hora24 = { hour: '2-digit', minute: '2-digit', hour12: false } as const
const CORES = {
  agendado: 'var(--color-petroleo)',
  realizado: 'var(--color-sucesso)',
  falta: 'var(--color-erro)',
  cancelado: 'var(--color-texto-2)',
} as const
function atualizarRotuloDoEvento(el: HTMLElement, evento: EventApi) {
  const resumo = [
    evento.title,
    seloDoEncontro(evento.extendedProps.status).rotulo,
    evento.start ? formatarDataHora(evento.start) : '',
  ]
    .filter(Boolean)
    .join(' · ')
  el.title = resumo
  el.setAttribute('aria-label', resumo)
}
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

const DURACAO_PADRAO_MS = 5400000
const cruza = (inicio: number, fim: number, b: { inicio: string; fim: string }) =>
  inicio < Date.parse(b.fim) && fim > Date.parse(b.inicio)

/** Primeiro horário de atendimento livre nos próximos 14 dias, para sugerir no formulário. */
function proximoHorarioLivre(
  faixas: FaixaDeDisponibilidade[],
  bloqueios: { inicio: string; fim: string }[],
  encontros: EncontroAgenda[],
) {
  for (let i = 1; i <= 14; i++) {
    const dia = local(new Date(Date.now() + i * 86400000).toISOString()).slice(0, 10)
    const semana = new Date(`${dia}T12:00:00Z`).getUTCDay()
    const doDia = faixas
      .filter((f) => f.dia_semana === semana)
      .sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
    for (const f of doDia) {
      const inicio = `${dia}T${f.hora_inicio.slice(0, 5)}`
      const ms = Date.parse(iso(inicio))
      const ocupado =
        bloqueios.some((b) => cruza(ms, ms + DURACAO_PADRAO_MS, b)) ||
        encontros.some((e) => e.status === 'agendado' && cruza(ms, ms + DURACAO_PADRAO_MS, e))
      if (!ocupado) return inicio
    }
  }
  return null
}

/** Rolagem inicial da grade: uma hora antes da primeira faixa, para a disponibilidade já aparecer. */
function inicioDaRolagem(faixas: FaixaDeDisponibilidade[]) {
  const primeira = faixas.map((f) => f.hora_inicio).sort()[0]
  if (!primeira) return '08:00:00'
  return `${String(Math.max(7, Number(primeira.slice(0, 2)) - 1)).padStart(2, '0')}:00:00`
}

/** Troca o código do tema (ex.: "icms-st") pelo nome que a Gabriela reconhece. */
const temaLegivel = (tema: string, aluno?: { tema: string }) =>
  TEMAS.find((t) => t.id === tema)?.rotulo ??
  (/^[a-z0-9-]+$/.test(tema) ? aluno?.tema || tema : tema)
const comTemaLegivel = (lista: EncontroAgenda[], alunos: Pick<Aluno, 'id' | 'tema'>[]) =>
  lista.map((e) => ({
    ...e,
    tema: temaLegivel(
      e.tema,
      alunos.find((a) => a.id === e.alunoId),
    ),
  }))

type AgendaSimulada = Awaited<ReturnType<typeof obterAgendaSimulada>>

export function PaginaPainelAgenda({ simulacao }: { simulacao?: AgendaSimulada }) {
  useTituloDaPagina('Agenda')
  const { mostrar } = useAvisos()
  const celular = useSyncExternalStore(observarLargura, celularAgora, () => false)
  const colunaLateral = useSyncExternalStore(observarLargura, lateralAgora, () => true)
  const calendario = useRef<FullCalendar>(null)
  const larguraDaVisao = useRef(celular)
  const [cancelamento, setCancelamento] = useState<string | null>(null)
  const [falhaDeLeitura, setFalhaDeLeitura] = useState('')
  const [tentativa, setTentativa] = useState(0)
  const [encontros, setEncontros] = useState<EncontroAgenda[]>(
    () => simulacao?.lerEncontros() ?? [],
  )
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [inicio, setInicio] = useState('')
  const [link, setLink] = useState('')
  const [novo, setNovo] = useState(false)
  const [contrato, setContrato] = useState(simulacao ? 'simulado' : '')
  const [salvando, setSalvando] = useState(false)
  const [agora] = useState(() => Date.now())
  const [erro, setErro] = useState('')
  const [visaoEmGrade, setVisaoEmGrade] = useState(!celular)
  const origemDoFoco = useRef<HTMLElement | null>(null)
  /** Leva o calendário ao período do horário recém criado ou remarcado. */
  const irPara = (instante: string) => calendario.current?.getApi().gotoDate(instante)
  function avisar(mensagem: string) {
    mostrar({ titulo: mensagem, tipo: mensagem.includes('Não foi possível') ? 'info' : 'sucesso' })
  }
  const [alunos, setAlunos] = useState<Aluno[]>([])
  const [faixas, setFaixas] = useState<FaixaDeDisponibilidade[]>(
    () => simulacao?.gerarDadosSimulados(new Date()).faixas ?? [],
  )
  const rolagem = inicioDaRolagem(faixas)
  useEffect(() => {
    // Ao entrar na grade a altura passa a ser fixa depois da primeira pintura: refaz a rolagem inicial.
    if (visaoEmGrade) calendario.current?.getApi().scrollToTime(rolagem)
  }, [visaoEmGrade, rolagem])
  const [bloqueios, setBloqueios] = useState(() => simulacao?.lerBloqueios() ?? [])
  const [carregando, setCarregando] = useState(!simulacao)
  async function carregarReal() {
    const [apiAlunos, apiAgenda] = await Promise.all([obterApiAlunos(), obterApiAgenda()])
    const [lista, disponibilidade, bloqueiosReais] = await Promise.all([
      apiAlunos.listar(),
      apiAgenda.listarDisponibilidade(),
      apiAgenda.listarBloqueios(),
    ])
    setAlunos(lista)
    setEncontros(comTemaLegivel(encontrosDaAgenda(lista), lista))
    setFaixas(disponibilidade)
    setBloqueios(bloqueiosReais)
  }
  useEffect(() => {
    if (!simulacao) return
    const { lerEncontros, CHAVE_DOS_ENCONTROS_SIMULADOS } = simulacao
    let ativo = true
    function sincronizar() {
      // A área do aluno e a agenda compartilham os encontros neste navegador.
      void obterEstadoDoAlunoSimulado()
        .then(({ obterAlunosSimulados }) => {
          if (!ativo) return
          const lista = obterAlunosSimulados()
          const jaSalvos = lerEncontros()
          const ids = new Set(jaSalvos.map((e) => e.id))
          const dasFichas = comTemaLegivel(encontrosDaAgenda(lista), lista)
            .filter((e) => !ids.has(e.id))
            .map((e) =>
              Date.parse(e.fim) > Date.parse(e.inicio)
                ? e
                : { ...e, fim: new Date(Date.parse(e.inicio) + DURACAO_PADRAO_MS).toISOString() },
            )
          setEncontros([...jaSalvos, ...dasFichas])
        })
        .catch(() => undefined)
    }
    function conferirOutraAba(evento: StorageEvent) {
      if (evento.key === CHAVE_DOS_ENCONTROS_SIMULADOS) sincronizar()
    }
    sincronizar()
    window.addEventListener('storage', conferirOutraAba)
    return () => {
      ativo = false
      window.removeEventListener('storage', conferirOutraAba)
    }
  }, [simulacao])
  useEffect(() => {
    if (simulacao) return
    let ativo = true
    void Promise.resolve()
      .then(carregarReal)
      .catch((e: unknown) => {
        if (ativo)
          setFalhaDeLeitura(e instanceof Error ? e.message : 'Não foi possível carregar a agenda.')
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [simulacao, tentativa])
  const arrastavel = useRef<HTMLDivElement>(null)
  const [pendente, setPendente] = useState<{ id: string; inicio: string; fim?: string } | null>(
    null,
  )
  useEffect(() => {
    if (!arrastavel.current) return
    const d = new Draggable(arrastavel.current, {
      itemSelector: '[data-contrato]',
      eventData: { create: false },
    })
    return () => d.destroy()
  }, [carregando, falhaDeLeitura])
  const [diasEspera] = useState(() => {
    if (!simulacao) return 0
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
    simulacao?.salvarEncontros(lista)
    setEncontros(lista)
    setErro('')
    avisar(mensagem)
  }
  function checarBloqueios(inicio: string, fim: string) {
    if (
      bloqueios.some(
        (b) => Date.parse(inicio) < Date.parse(b.fim) && Date.parse(fim) > Date.parse(b.inicio),
      )
    )
      throw new Error('Este horário está bloqueado.')
  }
  async function concluirAlteracao(
    id: string,
    tipo: 'encontro_confirmado' | 'encontro_remarcado',
    enviarAviso: boolean,
  ) {
    let enviado = false
    if (enviarAviso) {
      try {
        const { data, error } = await obterSupabase().functions.invoke('notificar', {
          body: { tipo, id },
        })
        enviado = !error && data?.ok === true
      } catch {
        // A reserva já foi gravada. Uma falha do aviso não deve repetir a mutação.
      }
    }
    avisar(
      enviarAviso && !enviado
        ? 'Alteração salva. Não foi possível confirmar o envio do aviso.'
        : 'Alteração salva.',
    )
    try {
      await carregarReal()
    } catch {
      setErro('Alteração salva. Atualize a página para ver a agenda atualizada.')
    }
  }
  async function criar() {
    if (salvando) return
    setErro('')
    setSalvando(true)
    try {
      if (!simulacao) {
        const data = iso(inicio)
        if (tipoNovo === 'bloqueio') {
          const api = await obterApiAgenda()
          const salvo = await api.criarBloqueio({
            inicio: data,
            fim: new Date(Date.parse(data) + 5400000).toISOString(),
            motivo: null,
          })
          setBloqueios((lista) => [...lista, salvo])
          avisar('Bloqueio criado.')
        } else {
          if (!contrato) throw new Error('Selecione a contratação.')
          const { data: id, error } = await obterSupabase().rpc('agendar_encontro_admin', {
            p_contratacao: contrato,
            p_inicio: data,
          })
          if (error || !id) throw new Error(error?.message ?? 'Não foi possível agendar.')
          await concluirAlteracao(id, 'encontro_confirmado', true)
        }
        irPara(data)
        setNovo(false)
        return
      }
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
        simulacao.salvarBloqueios(novosBloqueios)
        setBloqueios(novosBloqueios)
        irPara(data)
        setNovo(false)
        avisar('Bloqueio fictício salvo neste navegador.')
        return
      }
      const e = simulacao.criarEncontro(encontros, contrato, iso(inicio))
      checarBloqueios(e.inicio, e.fim)
      guardar([...encontros, e], 'Encontro fictício agendado.')
      irPara(e.inicio)
      setNovo(false)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Confira o horário.')
    } finally {
      setSalvando(false)
    }
  }
  async function remarcar(id: string, data: string, fim?: string) {
    if (salvando) return
    setErro('')
    setSalvando(true)
    try {
      if (!simulacao) {
        const { data: idSalvo, error } = await obterSupabase().rpc('remarcar_encontro_admin', {
          p_encontro: id,
          p_inicio: data,
          ...(fim ? { p_fim: fim } : {}),
        })
        if (error || !idSalvo) throw new Error(error?.message ?? 'Não foi possível remarcar.')
        setPendente(null)
        irPara(data)
        await concluirAlteracao(idSalvo, 'encontro_remarcado', notificar)
        return
      }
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
        simulacao.moverEncontro(encontros, id, data, fim),
        'Encontro fictício remarcado. Nenhum e-mail foi enviado.',
      )
      irPara(data)
      setPendente(null)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Confira o horário.')
    } finally {
      setSalvando(false)
    }
  }
  async function atualizar(mudancas: Partial<EncontroSimulado>) {
    // `<input type="url">` aceita `javascript:`; só https vai para o banco e para o `href`.
    const linkSeguro = mudancas.link ? linkHttpsSeguro(mudancas.link) : null
    if (mudancas.link && !linkSeguro) {
      setErro('O link da reunião deve começar com https://.')
      return
    }
    if (!simulacao && encontro) {
      try {
        const dados = mudancas.status ? { status: mudancas.status } : { link_reuniao: linkSeguro }
        const { data, error } = await obterSupabase()
          .from('encontros')
          .update(dados)
          .eq('id', encontro.id)
          .select('id')
        if (error || !data?.length)
          throw new Error(
            'Não foi possível salvar a alteração. Atualize a agenda e tente novamente.',
          )
        await carregarReal()
        setErro('')
        avisar('Alteração salva.')
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Não foi possível salvar a alteração.')
      }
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
  const contratos = simulacao
    ? aguardando
      ? [{ id: 'simulado', aluno: 'Aluno de exemplo', tema: 'Mentoria de exemplo', criadoEm: '' }]
      : []
    : contratosDaAgenda(alunos).map((c) => ({ ...c, tema: temaLegivel(c.tema) }))
  const sugestao = () =>
    proximoHorarioLivre(faixas, bloqueios, encontros) ??
    local(new Date(Date.now() + 86400000).toISOString())
  function lembrarFoco() {
    const atual = document.activeElement
    origemDoFoco.current = atual instanceof HTMLElement && atual !== document.body ? atual : null
  }
  function abrirHorario(horario: string, id = contratos[0]?.id ?? '') {
    lembrarFoco()
    setCancelamento(null)
    setContrato(id)
    setInicio(horario)
    setTipoNovo(id ? 'encontro' : 'bloqueio')
    setNovo(true)
    setSelecionado(null)
    setPendente(null)
    setErro('')
  }
  function fecharEditor() {
    setNovo(false)
    setSelecionado(null)
    setPendente(null)
    setCancelamento(null)
    setErro('')
    // Painel lateral: devolve o foco a quem o abriu (o Sheet do celular já faz isso sozinho).
    if (colunaLateral && origemDoFoco.current?.isConnected) origemDoFoco.current.focus()
  }

  function abrirEncontro(item: EncontroAgenda) {
    lembrarFoco()
    setInicio(local(item.inicio))
    setLink(item.link)
    setSelecionado(item.id)
    setPendente(null)
    setNovo(false)
    setCancelamento(null)
    setErro('')
  }

  function confirmarMovimento(id: string, novaData: string, fim?: string) {
    setPendente({ id, inicio: novaData, fim })
    setNotificar(true)
    setSelecionado(null)
    setNovo(false)
    setCancelamento(null)
    setErro('')
  }

  function ajustarVisao() {
    const mobile = celularAgora()
    if (larguraDaVisao.current === mobile) return
    larguraDaVisao.current = mobile
    calendario.current?.getApi().changeView(mobile ? 'listWeek' : 'timeGridWeek')
  }
  const proximo = encontros
    .filter((e) => e.status === 'agendado' && Date.parse(e.fim) >= agora)
    .sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))[0]
  const tituloEditor = pendente
    ? 'Confirmar remarcação'
    : novo
      ? 'Novo horário'
      : encontro
        ? 'Detalhes do encontro'
        : ''
  const focoDoEditor = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (tituloEditor && colunaLateral) focoDoEditor.current?.focus({ preventScroll: false })
  }, [tituloEditor, colunaLateral, selecionado])
  const erroDaAcao = erro && (
    <p role="alert" className="border-l-4 border-erro bg-erro-fundo px-3 py-2 text-sm text-erro">
      {erro}
    </p>
  )
  const acoes = 'flex flex-wrap items-center gap-2'
  const conteudoEditor = (
    <div className="min-w-0 space-y-4">
      {erroDaAcao}
      {pendente ? (
        <>
          <div className="rounded-botao bg-campo p-3">
            <p className="text-sm text-texto-2">Novo horário</p>
            <p className="mt-1 font-semibold text-petroleo-escuro">
              {formatarDataHora(pendente.inicio)}
            </p>
          </div>
          <Checkbox
            rotulo="Avisar o aluno por e-mail"
            checked={notificar}
            onChange={(e) => setNotificar(e.target.checked)}
          />
          {simulacao && (
            <p className="text-sm text-texto-2">Na simulação nenhum e-mail será enviado.</p>
          )}
          <div className={acoes}>
            <Button
              carregando={salvando}
              onClick={() => void remarcar(pendente.id, pendente.inicio, pendente.fim)}
            >
              Confirmar
            </Button>
            <Button variante="texto" onClick={fecharEditor} disabled={salvando}>
              Cancelar
            </Button>
          </div>
        </>
      ) : novo ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            void criar()
          }}
        >
          <Select
            rotulo="Tipo"
            value={tipoNovo}
            onChange={(e) => setTipoNovo(e.target.value as 'encontro' | 'bloqueio')}
          >
            <option value="encontro">Encontro</option>
            <option value="bloqueio">Bloquear horário</option>
          </Select>
          {tipoNovo === 'encontro' && (
            <Select
              rotulo="Aluno"
              value={contrato}
              onChange={(e) => setContrato(e.target.value)}
              required
            >
              <option value="" disabled>
                Selecione uma contratação
              </option>
              {contratos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.aluno} · {c.tema}
                </option>
              ))}
            </Select>
          )}
          <Input
            type="datetime-local"
            rotulo="Data e horário"
            ajuda="Horário de Brasília."
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
            required
          />
          <div className={acoes}>
            <Button
              type="submit"
              carregando={salvando}
              disabled={!inicio || (tipoNovo === 'encontro' && !contrato)}
            >
              {tipoNovo === 'bloqueio' ? 'Salvar bloqueio' : 'Agendar'}
            </Button>
            <Button variante="texto" onClick={fecharEditor} disabled={salvando}>
              Fechar
            </Button>
          </div>
        </form>
      ) : encontro ? (
        <>
          <div className="min-w-0 border-b border-linha pb-4">
            <p className="break-words text-lg font-semibold text-petroleo-escuro">
              {encontro.aluno}
            </p>
            <p className="mt-1 break-words text-sm text-texto-2">{encontro.tema}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge tom={seloDoEncontro(encontro.status).tom}>
                {seloDoEncontro(encontro.status).rotulo}
              </Badge>
              <span className="text-sm tabular-nums">
                {formatarDataHora(encontro.inicio)} – {formatarHora(encontro.fim)}
              </span>
            </div>
          </div>
          {typeof encontro.duvida === 'string' && encontro.duvida.trim() && (
            <section aria-label="Dúvida enviada pelo aluno" className="rounded-botao bg-campo p-3">
              <h3 className="text-sm font-semibold text-petroleo-escuro">
                Dúvida enviada pelo aluno
              </h3>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-texto">
                {encontro.duvida}
              </p>
            </section>
          )}
          <div
            className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2"
            role="group"
            aria-label="Situação do encontro"
          >
            {encontro.status !== 'realizado' && (
              <Button
                variante="contorno"
                aria-label="Marcar como realizado"
                onClick={() => void atualizar({ status: 'realizado' })}
              >
                Realizado
              </Button>
            )}
            {encontro.status !== 'falta' && (
              <Button
                variante="contorno"
                aria-label="Marcar que o aluno faltou"
                onClick={() => void atualizar({ status: 'falta' })}
              >
                Faltou
              </Button>
            )}
          </div>
          {simulacao ? (
            <p className="text-sm text-texto-2">
              Materiais: nenhum material entregue neste exemplo.
            </p>
          ) : (
            alunoSelecionado && (
              <PainelDeMateriais
                key={encontro.id}
                encontroInicialId={encontro.id}
                alunoId={alunoSelecionado.id}
                materiais={alunoSelecionado.materiais.filter(
                  (m) => m.contratacao_id === encontro.contratacao,
                )}
                contratacoes={alunoSelecionado.contratacoes.filter(
                  (c) => c.id === encontro.contratacao,
                )}
                encontros={alunoSelecionado.encontros.filter(
                  (e) => e.contratacao_id === encontro.contratacao,
                )}
                aoAlterar={carregarReal}
              />
            )
          )}
          {encontro.status === 'agendado' && (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault()
                try {
                  confirmarMovimento(encontro.id, iso(inicio))
                } catch {
                  setErro('Informe uma data válida.')
                }
              }}
            >
              <Input
                type="datetime-local"
                rotulo="Remarcar para"
                value={inicio}
                onChange={(e) => setInicio(e.target.value)}
                required
              />
              <Button variante="contorno" type="submit">
                Confirmar remarcação
              </Button>
            </form>
          )}
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault()
              void atualizar({ link })
            }}
          >
            <Input
              type="url"
              rotulo="Link da reunião"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
            <Button variante="contorno" type="submit">
              Salvar link
            </Button>
          </form>
          {cancelamento === encontro.id ? (
            <div
              className="space-y-2 border-l-4 border-erro bg-erro-fundo p-3"
              role="group"
              aria-label="Confirmar cancelamento"
            >
              <p className="text-sm font-semibold">
                Cancelar este encontro de {formatarDataHora(encontro.inicio)}?
              </p>
              <div className={acoes}>
                <Button
                  variante="perigo"
                  onClick={() => {
                    setCancelamento(null)
                    void atualizar({ status: 'cancelado' })
                  }}
                >
                  Sim, cancelar
                </Button>
                <Button variante="texto" onClick={() => setCancelamento(null)}>
                  Manter encontro
                </Button>
              </div>
            </div>
          ) : (
            encontro.status !== 'cancelado' && (
              <Button variante="perigo" onClick={() => setCancelamento(encontro.id)}>
                Cancelar encontro
              </Button>
            )
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-linha pt-2">
            <BotaoLink
              variante="texto"
              to={encontro.alunoId ? `/painel/alunos/${encontro.alunoId}` : '/painel/alunos'}
            >
              {encontro.alunoId ? 'Ver ficha do aluno' : 'Ver alunos'}
            </BotaoLink>
            <Button variante="texto" onClick={fecharEditor}>
              Fechar
            </Button>
          </div>
        </>
      ) : null}
    </div>
  )

  return (
    <div className="min-w-0">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 sm:flex sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
        <div className="contents min-w-0 sm:block">
          <h1 className="col-start-1 row-start-1 text-h2">Agenda</h1>
          <p className="col-span-2 row-start-2 mt-1 text-sm text-texto-2">
            Organize os encontros e acompanhe quem precisa agendar.
          </p>
        </div>
        <Button
          className="col-start-2 row-start-1 px-4 sm:px-6"
          disabled={carregando || !!falhaDeLeitura || salvando}
          onClick={() => abrirHorario(sugestao())}
        >
          <Plus aria-hidden="true" className="size-5" /> Novo horário
        </Button>
      </header>
      {simulacao && <AvisoDeDemonstracao />}
      {carregando ? (
        <div role="status" className="mt-6 space-y-4">
          <span className="sr-only">Carregando agenda...</span>
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : falhaDeLeitura ? (
        <div role="alert" className="mt-6 border-l-4 border-erro bg-erro-fundo p-4 text-erro">
          <h2 className="font-semibold">Não foi possível carregar a agenda</h2>
          <p className="mt-1 text-sm">{falhaDeLeitura}</p>
          <Button
            variante="contorno"
            className="mt-3"
            onClick={() => {
              setCarregando(true)
              setFalhaDeLeitura('')
              setTentativa((n) => n + 1)
            }}
          >
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {!tituloEditor && erroDaAcao}
          <div className="mt-6 grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(16rem,19rem)]">
            <section
              className="agenda-calendario min-w-0 rounded-card border border-linha bg-superficie"
              aria-label="Calendário de encontros"
            >
              <FullCalendar
                ref={calendario}
                plugins={[
                  dayGridPlugin,
                  timeGridPlugin,
                  listPlugin,
                  interactionPlugin,
                  luxonPlugin,
                ]}
                locale={ptBr}
                timeZone={FUSO_HORARIO}
                initialView={celular ? 'listWeek' : 'timeGridWeek'}
                windowResize={ajustarVisao}
                headerToolbar={{
                  left: 'prev,next today',
                  center: 'title',
                  right: celular
                    ? 'listWeek,listMonth,timeGridDay'
                    : 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
                }}
                datesSet={(info) => setVisaoEmGrade(info.view.type.startsWith('timeGrid'))}
                buttonText={{
                  today: 'Hoje',
                  month: 'Mês',
                  week: 'Semana',
                  day: 'Dia',
                  // No celular a lista é a visão principal, então segue os mesmos nomes do desktop.
                  listWeek: celular ? 'Semana' : 'Lista',
                  listMonth: 'Mês',
                }}
                buttonHints={{
                  today: 'Ir para hoje',
                  prev: 'Período anterior',
                  next: 'Próximo período',
                  month: 'Ver o mês',
                  week: 'Ver a semana',
                  day: 'Ver o dia',
                  listWeek: celular ? 'Ver a semana' : 'Ver em lista',
                  listMonth: 'Ver o mês',
                }}
                noEventsContent={() => (
                  <div className="agenda-vazio">
                    <p>Nenhum encontro neste período.</p>
                    {proximo && (
                      <Button
                        variante="contorno"
                        className="flex-col gap-0.5 py-2"
                        onClick={() => irPara(proximo.inicio)}
                      >
                        Ir para o próximo encontro
                        <span className="font-normal tabular-nums">
                          {formatarDataHora(proximo.inicio)}
                        </span>
                      </Button>
                    )}
                  </div>
                )}
                slotMinTime="07:00:00"
                slotMaxTime="22:00:00"
                scrollTime={rolagem}
                allDaySlot={false}
                nowIndicator
                navLinks
                listDayFormat={{ weekday: 'long' }}
                listDaySideFormat={{ day: 'numeric', month: 'short' }}
                slotLabelFormat={hora24}
                eventTimeFormat={hora24}
                dayMaxEvents={3}
                height={visaoEmGrade ? 'clamp(28rem, calc(100dvh - 15rem), 52rem)' : 'auto'}
                selectable={!salvando}
                editable={!salvando}
                events={[
                  ...faixas.map((f) => ({
                    daysOfWeek: [f.dia_semana],
                    startTime: f.hora_inicio,
                    endTime: f.hora_fim,
                    display: 'background',
                    classNames: ['agenda-disponivel'],
                    interactive: false,
                  })),
                  ...bloqueios.map((b) => ({
                    id: b.id,
                    start: b.inicio,
                    end: b.fim,
                    display: 'background',
                    classNames: ['agenda-bloqueio'],
                    interactive: false,
                  })),
                  ...encontros.map((e) => ({
                    id: e.id,
                    title: e.aluno + ' · ' + e.tema,
                    start: e.inicio,
                    end: e.fim,
                    backgroundColor: CORES[e.status],
                    borderColor: CORES[e.status],
                    textColor: 'var(--color-superficie)',
                    extendedProps: { aluno: e.aluno, status: e.status },
                    editable: !salvando && e.status === 'agendado',
                  })),
                ]}
                eventContent={(info) => {
                  const { aluno, status } = info.event.extendedProps
                  if (!aluno || !status) return null
                  const emLista = info.view.type.startsWith('list')
                  const ref = (no: HTMLElement | null) => {
                    // O FullCalendar reutiliza o elemento ao mudar apenas o status.
                    const el = no?.closest<HTMLElement>('.fc-event')
                    if (!el) return
                    atualizarRotuloDoEvento(el, info.event)
                    if (emLista) no?.setAttribute('aria-label', el.getAttribute('aria-label') ?? '')
                  }
                  const conteudo = (
                    <>
                      {info.timeText && !emLista && (
                        <span className="agenda-evento__hora">{info.timeText}</span>
                      )}
                      <span className="agenda-evento__nome">{aluno}</span>
                      <span className="agenda-evento__situacao">
                        {seloDoEncontro(status).rotulo}
                      </span>
                    </>
                  )
                  // Na lista a linha não recebe foco sozinha: o botão deixa o teclado abrir o encontro.
                  return emLista ? (
                    <button type="button" className="agenda-evento agenda-evento--botao" ref={ref}>
                      {conteudo}
                    </button>
                  ) : (
                    <span className="agenda-evento" ref={ref}>
                      {conteudo}
                    </span>
                  )
                }}
                eventDidMount={(info) => {
                  if (info.event.display === 'background') {
                    info.el.title = info.event.classNames.includes('agenda-bloqueio')
                      ? 'Bloqueado'
                      : 'Faixa disponível'
                    return
                  }
                  atualizarRotuloDoEvento(info.el, info.event)
                }}
                eventClick={(info) => {
                  const item = encontros.find((e) => e.id === info.event.id)
                  if (item) abrirEncontro(item)
                }}
                select={(info) => {
                  abrirHorario(dataDoCalendario(info.startStr, info.allDay))
                  info.view.calendar.unselect()
                }}
                droppable={!salvando}
                drop={(info) => {
                  const id = info.draggedEl.dataset.contrato
                  if (id) abrirHorario(dataDoCalendario(info.dateStr, info.allDay), id)
                }}
                eventDrop={(info) => {
                  const data = info.event.start?.toISOString(),
                    fim = info.event.end?.toISOString()
                  info.revert()
                  if (data) confirmarMovimento(info.event.id, data, fim)
                }}
                eventResize={(info) => {
                  const data = info.event.start?.toISOString(),
                    fim = info.event.end?.toISOString()
                  info.revert()
                  if (data && fim) confirmarMovimento(info.event.id, data, fim)
                }}
              />
              <div className="agenda-legenda">
                <ul aria-label="Legenda do calendário">
                  {STATUS.map((s) => (
                    <li key={s}>
                      <i aria-hidden="true" style={{ background: CORES[s] }} />
                      {seloDoEncontro(s).rotulo}
                    </li>
                  ))}
                  <li>
                    <i aria-hidden="true" className="agenda-disponivel" />
                    Disponível
                  </li>
                  <li>
                    <i aria-hidden="true" className="agenda-bloqueio" />
                    Bloqueado
                  </li>
                </ul>
                <p>
                  <Clock3 className="size-4" aria-hidden="true" /> Horário de Brasília
                </p>
              </div>
            </section>
            <aside className="min-w-0 space-y-4">
              {tituloEditor && colunaLateral && (
                <section
                  aria-label={tituloEditor}
                  className="min-w-0 rounded-card border border-linha bg-superficie p-4"
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && !e.defaultPrevented) fecharEditor()
                  }}
                >
                  <h2 ref={focoDoEditor} tabIndex={-1} className="mb-4 text-h3">
                    {tituloEditor}
                  </h2>
                  {conteudoEditor}
                </section>
              )}
              <section className="min-w-0 rounded-card border border-linha bg-superficie p-4">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 text-h3">Aguardando agendamento</h2>
                  <Badge
                    className="shrink-0 tabular-nums"
                    aria-label={contratos.length + ' na fila'}
                  >
                    {contratos.length}
                  </Badge>
                </div>
                <div ref={arrastavel} className="mt-3 space-y-2">
                  {!contratos.length && (
                    <p className="text-sm text-texto-2">Nenhuma contratação aguardando.</p>
                  )}
                  {contratos.map((c) => {
                    const dias = simulacao
                      ? diasEspera
                      : Math.max(0, Math.floor((agora - Date.parse(c.criadoEm)) / 86400000))
                    return (
                      <button
                        type="button"
                        key={c.id}
                        data-contrato={c.id}
                        disabled={salvando}
                        className="group flex w-full cursor-grab items-center gap-3 rounded-botao border border-linha bg-campo p-3 text-left hover:border-petroleo active:cursor-grabbing"
                        onClick={() => abrirHorario(sugestao(), c.id)}
                      >
                        <span className="min-w-0 flex-1">
                          <strong className="block break-words text-sm text-petroleo-escuro">
                            {c.aluno}
                          </strong>
                          <span className="mt-0.5 block break-words text-sm text-texto-2">
                            {c.tema}
                          </span>
                          <span className="mt-1.5 block text-xs text-texto-2">
                            {dias} {dias === 1 ? 'dia' : 'dias'} de espera
                            {dias > 5 && <strong className="text-erro"> · Atenção</strong>}
                          </span>
                        </span>
                        <ChevronRight
                          className="size-4 shrink-0 text-petroleo"
                          aria-hidden="true"
                        />
                      </button>
                    )
                  })}
                </div>
                {!!contratos.length && (
                  <p className="mt-3 text-xs leading-relaxed text-texto-2">
                    Selecione uma contratação para escolher o horário
                    <span className="hidden sm:inline"> ou arraste para o calendário</span>.
                  </p>
                )}
              </section>
              <BotaoLink
                variante="texto"
                to="/painel/disponibilidade"
                className="gap-2 px-1 text-sm"
              >
                <CalendarClock className="size-4" aria-hidden="true" /> Ajustar disponibilidade
              </BotaoLink>
            </aside>
          </div>
        </>
      )}
      {!colunaLateral && !!tituloEditor && (
        <Sheet aberto onFechar={fecharEditor} titulo={tituloEditor}>
          {conteudoEditor}
        </Sheet>
      )}
    </div>
  )
}
