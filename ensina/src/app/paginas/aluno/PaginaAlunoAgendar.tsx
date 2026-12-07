import { useEffect, useRef, useState } from 'react'
import { BotaoLink, Button } from '@/components/ui/Button'
import { comAvisoDeTextoLivre } from '@/config/aviso-texto-livre'
import { ROTAS } from '@/config/rotas'
import { classesDoBotao } from '@/components/ui/botao-classes'
import { Select } from '@/components/ui/Select'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useTemasPublicosDoCatalogo } from '@/features/catalogo/temas-locais'
import {
  LIMITE_DO_ASSUNTO,
  LIMITE_DA_DUVIDA,
  OUTRO_ASSUNTO,
  validarAssuntoDoEncontro,
  type AssuntoDoEncontro,
  type CamposDoEncontro,
  type ErrosDosCamposDoEncontro,
} from '@/features/aluno/agendamento/assunto-do-encontro'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'
import { BotaoWhatsAppDaGabriela } from '@/features/contato/BotaoWhatsAppDaGabriela'
import { formatarDiaCurto, formatarHora } from '@/lib/datas'
import { rotuloDoTema } from '@/lib/rotulos'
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
const ASSUNTO_NA_PREVIA =
  AUTH_SIMULADA && import.meta.env.DEV && import.meta.env.VITE_CHECKOUT_LOCAL === 'true'
type Dados = { contratacoes: Contratacao[]; horarios: Horario[]; whatsapp: string }
const dia = (inicio: string) => {
  const dia = formatarDiaCurto(inicio)
  return dia.charAt(0).toLocaleUpperCase('pt-BR') + dia.slice(1)
}
const classeOpcao = classesDoBotao(
  'contorno',
  'normal',
  'min-h-12 shrink-0 snap-start whitespace-nowrap px-4! aria-pressed:border-petroleo aria-pressed:bg-petroleo aria-pressed:text-white aria-pressed:hover:bg-petroleo-escuro',
)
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
async function agendar(
  c: string,
  h: string,
  email: string,
  assunto?: AssuntoDoEncontro,
): Promise<string> {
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
      tema: rotuloDoTema(mentoria),
      ...assunto,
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
  useTituloDaPagina('Agendar encontro')
  const email = useSessao().usuario?.email ?? ''
  const consultaTemas = useTemasPublicosDoCatalogo()
  const temasAtivos = consultaTemas.data?.filter((tema) => tema.ativo) ?? []
  const [campos, setCampos] = useState<CamposDoEncontro>({ tema: '', outro: '', duvida: '' })
  const [errosDosCampos, setErrosDosCampos] = useState<ErrosDosCamposDoEncontro>({})
  function mudarCampo(campo: keyof CamposDoEncontro, valor: string) {
    setCampos((anterior) => ({ ...anterior, [campo]: valor }))
    setErrosDosCampos((anterior) => ({
      ...anterior,
      [campo]: undefined,
      ...(campo === 'tema' ? { outro: undefined } : {}),
    }))
  }
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')
  const [ct, setCt] = useState('')
  const [data, setData] = useState('')
  const [horario, setHorario] = useState<Horario | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [sucesso, setSucesso] = useState<boolean | null>(null)
  const [reservado, setReservado] = useState<(Horario & { tema?: string }) | null>(null)
  const confirmacao = useRef<HTMLFormElement>(null)
  // No celular o quadro de confirmação nasce abaixo da dobra; traz para a vista sem rolar a página inteira.
  useEffect(() => {
    if (horario) confirmacao.current?.scrollIntoView({ block: 'nearest' })
  }, [horario])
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
      let assunto: AssuntoDoEncontro | undefined
      if (ASSUNTO_NA_PREVIA) {
        let temas = consultaTemas.data ?? []
        if (campos.tema && campos.tema !== OUTRO_ASSUNTO) {
          // Confere novamente caso Gabriela tenha desativado o tema depois que a tela abriu.
          const atual = await consultaTemas.refetch()
          if (atual.isError) {
            setErrosDosCampos({ tema: 'Não foi possível conferir o tema. Tente novamente.' })
            return
          }
          temas = atual.data ?? []
        }
        const detalhes = validarAssuntoDoEncontro(campos, temas)
        if (!detalhes.ok) {
          setErrosDosCampos(detalhes.erros)
          return
        }
        setErrosDosCampos({})
        assunto = detalhes.assunto
      }
      const resultado = await confirmar(
        { agendar: (c, h) => agendar(c, h, email, assunto), notificar },
        ct,
        horario.inicio,
      )
      setSucesso(resultado.avisado)
      setReservado({ ...horario, tema: assunto?.tema })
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
  return (
    <section className="w-full min-w-0 max-w-3xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-h2">Agendar encontro</h1>
          <p className="mt-1 text-sm text-texto-2">
            Escolha um horário disponível para sua mentoria. Horários de Brasília.
          </p>
        </div>
      </header>
      {AUTH_SIMULADA && (
        <p className="rounded-botao border-l-4 border-laranja bg-campo px-4 py-3 text-sm text-texto-2">
          Simulação: dados fictícios, sem envio de mensagens.
        </p>
      )}
      {erro && (
        <div
          role="alert"
          className="rounded-botao border-l-4 border-erro bg-erro-fundo px-4 py-3 text-erro"
        >
          <p className="font-semibold">{erro}</p>
          <Button
            variante="texto"
            onClick={() => {
              setErro('')
              void atualizar()
            }}
          >
            Tentar novamente
          </Button>
        </div>
      )}
      {sucesso !== null ? (
        <div
          role="status"
          className="rounded-card border border-linha border-l-4 border-l-sucesso bg-sucesso-fundo p-5 text-texto"
        >
          <h2 className="text-h3 text-sucesso">Encontro marcado!</h2>
          {reservado && (
            <p className="mt-2 text-lg font-semibold">
              {dia(reservado.inicio)} às {formatarHora(reservado.inicio)} até{' '}
              {formatarHora(reservado.fim)} (horário de Brasília)
            </p>
          )}
          {reservado?.tema && (
            <p className="mt-2 break-words">
              <strong>Tema:</strong> {reservado.tema}
            </p>
          )}
          <p className="mt-2">
            {sucesso
              ? AUTH_SIMULADA
                ? 'Sua reserva foi registrada no ambiente de teste.'
                : 'Enviamos a confirmação para o seu e-mail.'
              : 'Não foi possível confirmar o envio dos avisos. Seu encontro está reservado; entre em contato para confirmar os detalhes.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <BotaoLink to={ROTAS.aluno.inicio}>Ver meu próximo encontro</BotaoLink>
            {!sucesso && dados?.whatsapp && <BotaoWhatsAppDaGabriela />}
          </div>
        </div>
      ) : !dados ? (
        !erro && <SkeletonTexto linhas={4} />
      ) : dados.contratacoes.length === 0 ? (
        <EmptyState
          titulo="Nenhuma mentoria disponível para agendamento"
          descricao="Você não tem mentoria disponível para agendamento agora. Se já tem um encontro marcado, o próximo ficará disponível após sua realização."
          acao={
            <BotaoLink variante="contorno" to={ROTAS.aluno.inicio}>
              Ver meu encontro
            </BotaoLink>
          }
        />
      ) : (
        <>
          <Select
            rotulo="Mentoria"
            value={ct}
            onChange={(e) => {
              setCt(e.target.value)
              setHorario(null)
            }}
          >
            {dados.contratacoes.map((c) => (
              <option key={c.id} value={c.id}>
                {rotuloDoTema(c)}
              </option>
            ))}
          </Select>
          {dias.length === 0 ? (
            <EmptyState
              titulo="Não há horários disponíveis no momento."
              acao={dados.whatsapp ? <BotaoWhatsAppDaGabriela /> : undefined}
            />
          ) : (
            <>
              <section aria-labelledby="dias-disponiveis" className="min-w-0">
                <h2 id="dias-disponiveis" className="text-h3">
                  Escolha o dia
                </h2>
                <div
                  role="group"
                  aria-labelledby="dias-disponiveis"
                  className="mt-3 flex max-w-full snap-x gap-2 overflow-x-auto overscroll-x-contain p-1"
                >
                  {dias.map(([d, inicio]) => (
                    <button
                      className={classeOpcao}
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
              </section>
              {data && (
                <section aria-labelledby="horarios-disponiveis">
                  <h2 id="horarios-disponiveis" className="text-h3">
                    Escolha o horário
                  </h2>
                  <div
                    role="group"
                    aria-labelledby="horarios-disponiveis"
                    className="mt-3 flex flex-wrap gap-2 p-1"
                  >
                    {dados.horarios
                      .filter((h) => chave(h.inicio) === data)
                      .map((h) => (
                        <button
                          className={classeOpcao}
                          type="button"
                          aria-pressed={horario?.inicio === h.inicio}
                          key={h.inicio}
                          onClick={() => setHorario(h)}
                        >
                          {formatarHora(h.inicio)}
                        </button>
                      ))}
                  </div>
                </section>
              )}
              {horario && (
                <form
                  ref={confirmacao}
                  noValidate
                  onSubmit={(evento) => {
                    evento.preventDefault()
                    void reservar()
                  }}
                  className="rounded-card border border-linha bg-campo p-5"
                >
                  <p>
                    Confirmar encontro em{' '}
                    <strong>
                      {dia(horario.inicio)} às {formatarHora(horario.inicio)}
                    </strong>{' '}
                    até {formatarHora(horario.fim)}?
                  </p>
                  {ASSUNTO_NA_PREVIA && (
                    <fieldset disabled={ocupado} className="mt-5 min-w-0 space-y-4">
                      <Select
                        rotulo="Tema do encontro"
                        required
                        value={campos.tema}
                        onChange={(e) => mudarCampo('tema', e.currentTarget.value)}
                        erro={errosDosCampos.tema}
                        ajuda={
                          consultaTemas.isError
                            ? 'Não foi possível carregar o catálogo. Você ainda pode escolher Outro assunto.'
                            : undefined
                        }
                      >
                        <option value="">
                          {consultaTemas.isPending ? 'Carregando temas…' : 'Selecione um tema'}
                        </option>
                        {temasAtivos.map((tema) => (
                          <option key={tema.slug} value={tema.slug}>
                            {tema.titulo}
                          </option>
                        ))}
                        <option value={OUTRO_ASSUNTO}>Outro assunto</option>
                      </Select>
                      {consultaTemas.isError && (
                        <Button variante="texto" onClick={() => void consultaTemas.refetch()}>
                          Recarregar temas
                        </Button>
                      )}
                      {campos.tema === OUTRO_ASSUNTO && (
                        <Input
                          rotulo="Qual assunto?"
                          required
                          maxLength={LIMITE_DO_ASSUNTO}
                          ajuda={comAvisoDeTextoLivre()}
                          value={campos.outro}
                          onChange={(e) => mudarCampo('outro', e.currentTarget.value)}
                          erro={errosDosCampos.outro}
                        />
                      )}
                      <Textarea
                        rotulo="Dúvida para a Gabriela (opcional)"
                        ajuda={comAvisoDeTextoLivre('Ela poderá ler a dúvida ao abrir este encontro na agenda.')}
                        rows={3}
                        maxLength={LIMITE_DA_DUVIDA}
                        value={campos.duvida}
                        onChange={(e) => mudarCampo('duvida', e.currentTarget.value)}
                        erro={errosDosCampos.duvida}
                      />
                    </fieldset>
                  )}
                  <Button type="submit" carregando={ocupado} className="mt-4 w-full sm:w-auto">
                    {ocupado ? 'Confirmando...' : 'Confirmar encontro'}
                  </Button>
                </form>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
