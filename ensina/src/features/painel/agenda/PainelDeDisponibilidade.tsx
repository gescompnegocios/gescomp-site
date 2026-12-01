import { useMemo, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { AvisoDeDemonstracao } from './AvisoDeDemonstracao'
import { BloqueiosDaAgenda } from './BloqueiosDaAgenda'
import {
  camposDasRegras,
  camposIguais,
  regrasDosCampos,
  validarRegras,
  type CamposDasRegras,
} from './configuracoes'
import { calcularMudancas, semanasIguais, validarSemana } from './disponibilidade'
import { FaixasDaSemana } from './FaixasDaSemana'
import {
  useAgora,
  useBloqueios,
  useConfiguracoes,
  useDisponibilidade,
  useEncontrosOcupados,
  useSalvarConfiguracoes,
  useSalvarDisponibilidade,
} from './hooks'
import { horariosLivres } from './horarios'
import { ProximosHorarios } from './ProximosHorarios'
import { RegrasDosEncontros } from './RegrasDosEncontros'
import type { Configuracoes, FaixaDeDisponibilidade } from './tipos'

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
      {descricao ? <p className="mt-1.5 mb-5 max-w-prose text-texto-2">{descricao}</p> : null}
      {children}
    </section>
  )
}

function Esqueleto() {
  return (
    <div role="status" aria-live="polite" className="mt-8 space-y-3">
      <span className="sr-only">Carregando a disponibilidade...</span>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  )
}

/** Conteúdo da tela, já com as faixas e as configurações carregadas. */
function TelaDeDisponibilidade({
  config,
  faixasSalvas,
}: {
  config: Configuracoes
  faixasSalvas: FaixaDeDisponibilidade[]
}) {
  const agora = useAgora()
  const bloqueios = useBloqueios()
  const encontros = useEncontrosOcupados()
  const salvarSemana = useSalvarDisponibilidade()
  const salvarRegras = useSalvarConfiguracoes('Regras salvas')

  // `null` = nada editado: a tela mostra o que está salvo (sem copiar dados por efeito).
  const [rascunhoDasFaixas, setRascunhoDasFaixas] = useState<FaixaDeDisponibilidade[] | null>(null)
  const [rascunhoDasRegras, setRascunhoDasRegras] = useState<CamposDasRegras | null>(null)
  const [tentouSemana, setTentouSemana] = useState(false)
  const [tentouRegras, setTentouRegras] = useState(false)

  const faixas = rascunhoDasFaixas ?? faixasSalvas
  const camposSalvos = useMemo(() => camposDasRegras(config), [config])
  const campos = rascunhoDasRegras ?? camposSalvos

  const errosDaSemana = useMemo(() => validarSemana(faixas), [faixas])
  const errosDasRegras = useMemo(() => validarRegras(campos), [campos])
  const regrasDoRascunho = useMemo(() => regrasDosCampos(campos), [campos])

  const semanaAlterada = !semanasIguais(faixas, faixasSalvas)
  const regrasAlteradas = !camposIguais(campos, camposSalvos)
  const semanaComErro = errosDaSemana.size > 0
  const regrasComErro = regrasDoRascunho === null

  function salvarAsFaixas() {
    setTentouSemana(true)
    if (semanaComErro) return
    salvarSemana.mutate(calcularMudancas(faixasSalvas, faixas), {
      onSuccess: () => {
        setRascunhoDasFaixas(null)
        setTentouSemana(false)
      },
    })
  }

  function salvarAsRegras() {
    setTentouRegras(true)
    if (!regrasDoRascunho) return
    salvarRegras.mutate(regrasDoRascunho, {
      onSuccess: () => {
        setRascunhoDasRegras(null)
        setTentouRegras(false)
      },
    })
  }

  // Prévia: usa o rascunho quando ele é válido; senão, o que está salvo.
  const previa = useMemo(
    () =>
      horariosLivres({
        agora,
        disponibilidade: semanaComErro ? faixasSalvas : faixas,
        bloqueios: bloqueios.data ?? [],
        encontros: encontros.data ?? [],
        regras: regrasDoRascunho ?? config,
      }),
    [
      agora,
      semanaComErro,
      faixasSalvas,
      faixas,
      bloqueios.data,
      encontros.data,
      regrasDoRascunho,
      config,
    ],
  )

  const duracao = regrasDoRascunho?.duracao_minutos ?? config.duracao_minutos
  const janela = regrasDoRascunho?.janela_dias ?? config.janela_dias

  return (
    <div className="mt-6 grid min-w-0 gap-8 xl:grid-cols-[minmax(0,1fr)_25rem] xl:items-start xl:gap-14">
      <div className="flex min-w-0 flex-col gap-10">
        <Secao
          id="secao-semana"
          titulo="Horários da semana"
          descricao="Em quais dias e horários você atende. O aluno só vê horários livres dentro destas faixas. Os horários são os de Brasília."
        >
          <FaixasDaSemana
            faixas={faixas}
            erros={errosDaSemana}
            mostrarErros={tentouSemana}
            duracaoMinutos={duracao}
            alterada={semanaAlterada}
            salvando={salvarSemana.isPending}
            aoMudar={setRascunhoDasFaixas}
            aoSalvar={salvarAsFaixas}
            aoDesfazer={() => {
              setRascunhoDasFaixas(null)
              setTentouSemana(false)
            }}
          />
        </Secao>

        <Secao
          id="secao-regras"
          titulo="Regras dos encontros"
          descricao="Valem para todos os horários que o aluno enxerga."
        >
          <RegrasDosEncontros
            campos={campos}
            erros={errosDasRegras}
            mostrarErros={tentouRegras}
            alterada={regrasAlteradas}
            salvando={salvarRegras.isPending}
            aoMudar={(campo, valor) =>
              setRascunhoDasRegras({ ...campos, [campo]: valor.replace(/\D/g, '') })
            }
            aoSalvar={salvarAsRegras}
            aoDesfazer={() => {
              setRascunhoDasRegras(null)
              setTentouRegras(false)
            }}
          />
        </Secao>

        <Secao
          id="secao-bloqueios"
          titulo="Bloqueios"
          descricao="Períodos em que você não atende (folga, feriado, compromisso). Os horários dentro deles somem para o aluno."
        >
          <BloqueiosDaAgenda />
        </Secao>
      </div>

      <aside
        aria-labelledby="secao-previa"
        className="min-w-0 self-start rounded-card border border-linha bg-superficie p-4 sm:p-5 xl:sticky xl:top-6"
      >
        <h2 id="secao-previa" className="text-h3">
          Próximos horários livres
        </h2>
        <p className="mt-1.5 mb-5 text-texto-2">O que o aluno veria agora para escolher.</p>
        <ProximosHorarios
          horarios={previa}
          usaRascunho={semanaAlterada || regrasAlteradas}
          rascunhoComErro={semanaComErro || regrasComErro}
          encontrosIndisponiveis={encontros.isError}
          janelaDias={janela}
        />
      </aside>
    </div>
  )
}

export function PainelDeDisponibilidade() {
  const config = useConfiguracoes()
  const faixas = useDisponibilidade()

  // Só mostra o erro quando não há nada para mostrar (uma releitura que falha mantém a tela).
  const erro =
    config.isError && !config.data
      ? config.error
      : faixas.isError && !faixas.data
        ? faixas.error
        : null

  return (
    <div>
      <header className="flex min-w-0 flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-h2">Disponibilidade</h1>
          <p className="mt-1 max-w-prose text-sm text-texto-2">
            Seus horários de atendimento, as regras dos encontros e os bloqueios de agenda.
          </p>
        </div>
      </header>
      <AvisoDeDemonstracao />

      {!erro && (config.isPending || faixas.isPending) ? <Esqueleto /> : null}

      {erro ? (
        <div role="alert" className="mt-6 border-l-4 border-erro bg-erro-fundo p-4 text-erro">
          <h2 className="font-semibold">Não foi possível carregar a disponibilidade</h2>
          <p className="mt-1 text-sm">{erro.message}</p>
          <Button
            variante="contorno"
            className="mt-3"
            onClick={() => {
              void config.refetch()
              void faixas.refetch()
            }}
          >
            Tentar novamente
          </Button>
        </div>
      ) : config.data && faixas.data ? (
        <TelaDeDisponibilidade config={config.data} faixasSalvas={faixas.data} />
      ) : null}
    </div>
  )
}
