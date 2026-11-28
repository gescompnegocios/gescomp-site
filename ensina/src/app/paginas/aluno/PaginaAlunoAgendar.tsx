import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/Button'
import {
  AUTH_SIMULADA,
  obterAgendaSimulada,
  obterEstadoDoAlunoSimulado,
} from '@/features/auth/cliente'
import { useSessao } from '@/features/auth/sessao-contexto'
import { CHAVE_DOS_ALUNOS_SIMULADOS } from '@/features/painel/alunos/chave-simulada'
import type { Aluno } from '@/features/painel/alunos/tipos'
import {
  confirmar,
  contratacoesDisponiveis,
  mensagemErro,
  type Contratacao,
  type Encontro,
  type Horario,
} from '@/features/aluno/agendamento/api'
import type { EncontroSimulado } from '@/features/painel/agenda/encontros-simulados'
type Dados = { contratacoes: Contratacao[]; horarios: Horario[]; whatsapp: string }
const dia = (s: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(s))
const hora = (s: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(s))
const chave = (s: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(s))
function mentoriasSimuladasDisponiveis(
  aluno: Aluno | null,
  encontros: EncontroSimulado[],
): Contratacao[] {
  if (!aluno?.ativo) return []
  return contratacoesDisponiveis(aluno.contratacoes, [
    ...aluno.encontros,
    ...encontros.map(({ contratacao, status }) => ({ contratacao_id: contratacao, status })),
  ])
}

function horarioLivre(horario: Horario, ocupados: Horario[]): boolean {
  return ocupados.every((janela) => horario.inicio >= janela.fim || horario.fim <= janela.inicio)
}

async function carregar(email: string): Promise<Dados> {
  if (AUTH_SIMULADA) {
    const [{ lerEncontros, lerBloqueios }, { lerAlunoSimuladoPorEmail }] = await Promise.all([
      obterAgendaSimulada(),
      obterEstadoDoAlunoSimulado(),
    ])
    const encontros = lerEncontros()
    const ocupados = [
      ...encontros.filter((encontro) => encontro.status === 'agendado'),
      ...lerBloqueios(),
    ]
    const meiaHora = 30 * 60 * 1000
    const inicio = Math.ceil((Date.now() + 86400000) / meiaHora) * meiaHora
    return {
      contratacoes: mentoriasSimuladasDisponiveis(lerAlunoSimuladoPorEmail(email), encontros),
      horarios: [0, 1, 2]
        .map((i) => ({
          inicio: new Date(inicio + i * 86400000).toISOString(),
          fim: new Date(inicio + i * 86400000 + 5400000).toISOString(),
        }))
        .filter((horario) => horarioLivre(horario, ocupados)),
      whatsapp: '5579988771430',
    }
  }
  const { obterSupabase } = await import('@/lib/supabase')
  const cliente = obterSupabase()
  const [ct, encontros, horarios, config] = await Promise.all([
    cliente.from('contratacoes').select('id,tema_outro,tema_slug,encontros_total,status'),
    cliente.from('encontros').select('contratacao_id,status'),
    cliente.rpc('horarios_livres'),
    cliente.rpc('config_publica'),
  ])
  if (ct.error || encontros.error || horarios.error || config.error)
    throw new Error('Falha ao carregar')
  const telefone = (config.data as { whatsapp?: unknown } | null)?.whatsapp
  return {
    contratacoes: contratacoesDisponiveis(
      (ct.data ?? []) as Contratacao[],
      (encontros.data ?? []) as Encontro[],
    ),
    horarios: (horarios.data ?? []) as Horario[],
    whatsapp: typeof telefone === 'string' ? telefone.replace(/\D/g, '') : '',
  }
}
async function agendar(c: string, h: string, email: string): Promise<string> {
  if (AUTH_SIMULADA) {
    const [
      { lerEncontros, lerBloqueios, criarEncontro, salvarEncontros },
      { lerAlunoSimuladoPorEmail },
    ] = await Promise.all([obterAgendaSimulada(), obterEstadoDoAlunoSimulado()])
    const encontros = lerEncontros()
    const aluno = lerAlunoSimuladoPorEmail(email)
    if (!aluno?.ativo) throw new Error('Seu acesso está desativado.')
    const mentoria = mentoriasSimuladasDisponiveis(aluno, encontros).find(({ id }) => id === c)
    if (!mentoria) throw new Error('Esta mentoria não aceita novos agendamentos.')
    const encontro = {
      ...criarEncontro(encontros, c, h),
      aluno: aluno.nome,
      tema: mentoria.tema_outro || mentoria.tema_slug || 'Mentoria',
    }
    if (!horarioLivre(encontro, lerBloqueios())) {
      throw new Error('Esse horário acabou de ser reservado. Escolha outro.')
    }
    salvarEncontros([...encontros, encontro])
    return encontro.id
  }
  const { obterSupabase } = await import('@/lib/supabase')
  const { data, error } = await obterSupabase().rpc('agendar_encontro', {
    p_contratacao: c,
    p_inicio: h,
  })
  if (error) throw new Error(mensagemErro(error.message))
  if (typeof data !== 'string') throw new Error('Não foi possível confirmar o agendamento.')
  return data
}
async function notificar(id: string): Promise<boolean> {
  if (AUTH_SIMULADA) return true
  const { obterSupabase } = await import('@/lib/supabase')
  const { data, error } = await obterSupabase().functions.invoke('notificar', {
    body: { tipo: 'encontro_confirmado', id },
  })
  return !error && data?.ok === true
}
export function PaginaAlunoAgendar() {
  const email = useSessao().usuario?.email ?? ''
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')
  const [ct, setCt] = useState('')
  const [data, setData] = useState('')
  const [horario, setHorario] = useState<Horario | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [sucesso, setSucesso] = useState<boolean | null>(null)
  async function atualizar() {
    try {
      const d = await carregar(email)
      setDados(d)
      setCt((c) => (d.contratacoes.some((x) => x.id === c) ? c : (d.contratacoes[0]?.id ?? '')))
    } catch {
      setErro('Não foi possível carregar os horários. Confira sua conexão e tente novamente.')
    }
  }
  useEffect(() => {
    let ativa = true
    function preencher() {
      void carregar(email)
        .then((d) => {
          if (ativa) {
            setDados(d)
            setCt((c) =>
              d.contratacoes.some((x) => x.id === c) ? c : (d.contratacoes[0]?.id ?? ''),
            )
          }
        })
        .catch(() => {
          if (ativa)
            setErro('Não foi possível carregar os horários. Confira sua conexão e tente novamente.')
        })
    }
    function lerMudancas(evento: StorageEvent) {
      if (evento.key === CHAVE_DOS_ALUNOS_SIMULADOS) preencher()
    }
    preencher()
    if (AUTH_SIMULADA) window.addEventListener('storage', lerMudancas)
    return () => {
      ativa = false
      if (AUTH_SIMULADA) window.removeEventListener('storage', lerMudancas)
    }
  }, [email])
  async function reservar() {
    if (!horario || !ct || ocupado) return
    setOcupado(true)
    setErro('')
    try {
      const resultado = await confirmar(
        { agendar: (c, h) => agendar(c, h, email), notificar },
        ct,
        horario.inicio,
      )
      setSucesso(resultado.avisado)
      setHorario(null)
    } catch (e) {
      setHorario(null)
      setErro(e instanceof Error ? mensagemErro(e.message) : mensagemErro(''))
      await atualizar()
    } finally {
      setOcupado(false)
    }
  }
  const dias = [
    ...new Map((dados?.horarios ?? []).map((h) => [chave(h.inicio), h.inicio])).entries(),
  ]
  const whatsapp = dados?.whatsapp ? `https://wa.me/${dados.whatsapp}` : null
  return (
    <section className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-semibold">Agendar encontro</h1>
        <p className="mt-2">
          Escolha um horário disponível para sua mentoria. Horários de Brasília.
        </p>
      </div>
      {AUTH_SIMULADA && <p role="status">Simulação: dados fictícios, sem envio de mensagens.</p>}
      {erro && (
        <div role="alert">
          <p>{erro}</p>
          <button
            type="button"
            onClick={() => {
              setErro('')
              void atualizar()
            }}
            className="underline"
          >
            Atualizar horários
          </button>
        </div>
      )}
      {sucesso !== null ? (
        <div role="status" className="rounded-xl border p-5">
          <h2 className="text-xl font-semibold">Encontro marcado!</h2>
          <p className="mt-2">
            {sucesso
              ? AUTH_SIMULADA
                ? 'Sua reserva foi registrada no ambiente de teste.'
                : 'Enviamos a confirmação para o seu e-mail.'
              : 'Não foi possível confirmar o envio dos avisos. Seu encontro está reservado; entre em contato para confirmar os detalhes.'}
          </p>
          {!sucesso && whatsapp && (
            <a className="underline" href={whatsapp} target="_blank" rel="noreferrer">
              Falar pelo WhatsApp
            </a>
          )}
        </div>
      ) : !dados ? (
        <p>{erro ? 'Tente atualizar os horários.' : 'Carregando horários...'}</p>
      ) : dados.contratacoes.length === 0 ? (
        <p>
          Você não tem mentoria disponível para agendamento agora. Se já tem um encontro marcado, o
          próximo ficará disponível após sua realização.
        </p>
      ) : (
        <>
          <label className="block">
            Mentoria
            <select
              className="mt-2 block w-full rounded-lg border p-3"
              value={ct}
              onChange={(e) => {
                setCt(e.target.value)
                setHorario(null)
              }}
            >
              {dados.contratacoes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.tema_outro || c.tema_slug || 'Mentoria'}
                </option>
              ))}
            </select>
          </label>
          {dias.length === 0 ? (
            <div>
              <p>Não há horários disponíveis no momento.</p>
              {whatsapp && (
                <a className="underline" href={whatsapp} target="_blank" rel="noreferrer">
                  Falar pelo WhatsApp
                </a>
              )}
            </div>
          ) : (
            <>
              <div>
                <h2 className="text-xl font-semibold">Escolha o dia</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {dias.map(([d, inicio]) => (
                    <button
                      className="rounded-lg border px-4 py-3 aria-pressed:border-petroleo aria-pressed:bg-petroleo aria-pressed:text-white"
                      type="button"
                      aria-pressed={data === d}
                      key={d}
                      onClick={() => {
                        setData(d)
                        setHorario(null)
                      }}
                    >
                      {dia(inicio)}
                    </button>
                  ))}
                </div>
              </div>
              {data && (
                <div>
                  <h2 className="text-xl font-semibold">Escolha o horário</h2>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {dados.horarios
                      .filter((h) => chave(h.inicio) === data)
                      .map((h) => (
                        <button
                          className="rounded-lg border px-4 py-3 aria-pressed:border-petroleo aria-pressed:bg-petroleo aria-pressed:text-white"
                          type="button"
                          aria-pressed={horario?.inicio === h.inicio}
                          key={h.inicio}
                          onClick={() => setHorario(h)}
                        >
                          {hora(h.inicio)}
                        </button>
                      ))}
                  </div>
                </div>
              )}
              {horario && (
                <div className="rounded-xl border p-5">
                  <p>
                    Confirmar encontro em {dia(horario.inicio)} às {hora(horario.inicio)} até{' '}
                    {hora(horario.fim)}?
                  </p>
                  <Button carregando={ocupado} onClick={() => void reservar()} className="mt-4">
                    {ocupado ? 'Confirmando...' : 'Confirmar encontro'}
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
