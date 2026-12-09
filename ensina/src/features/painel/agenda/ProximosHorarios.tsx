import { deBrasiliaParaInstante, formatarDiaCurto, formatarHora } from '@/lib/datas'
import { agruparPorDia, type HorarioLivre } from './horarios'

/** Quantos horários a prévia mostra (o resto vira "e mais N"). */
export const LIMITE_DA_PREVIA = 12

const maiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1)

type Props = {
  horarios: HorarioLivre[]
  /** A prévia usa o que está na tela e ainda não foi salvo. */
  usaRascunho: boolean
  /** Há erro nas faixas ou nas regras: a prévia mostra o último valor salvo. */
  rascunhoComErro: boolean
  encontrosIndisponiveis: boolean
  janelaDias: number
}

/** O que o aluno veria, calculado por `horariosLivres` (o mesmo cálculo de `horarios_livres()`). */
export function ProximosHorarios({
  horarios,
  usaRascunho,
  rascunhoComErro,
  encontrosIndisponiveis,
  janelaDias,
}: Props) {
  const mostrados = horarios.slice(0, LIMITE_DA_PREVIA)
  const grupos = agruparPorDia(mostrados)
  const resto = horarios.length - mostrados.length

  return (
    <div aria-live="polite">
      {rascunhoComErro ? (
        <p className="mb-3 text-sm font-semibold text-erro">
          Corrija os campos com erro para ver a prévia atualizada. Abaixo, o que está salvo.
        </p>
      ) : usaRascunho ? (
        <p className="mb-3 text-sm text-texto-2">
          Prévia com o que está na tela, mesmo sem salvar.
        </p>
      ) : null}
      {encontrosIndisponiveis ? (
        <p className="mb-3 text-sm text-texto-2">
          Não foi possível ler os encontros marcados: a prévia não os desconta.
        </p>
      ) : null}

      {horarios.length === 0 ? (
        <p className="text-texto-2">
          Nenhum horário livre nos próximos {janelaDias} {janelaDias === 1 ? 'dia' : 'dias'}.
          Confira as faixas da semana, a antecedência mínima e os bloqueios.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-linha border-y border-linha">
            {grupos.map(([dia, doDia]) => (
              <li key={dia} className="py-3">
                <p className="font-semibold text-petroleo-escuro">
                  {maiuscula(formatarDiaCurto(deBrasiliaParaInstante(`${dia}T12:00:00`)))}
                </p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {doDia.map((h) => (
                    <li
                      key={h.inicio.toISOString()}
                      className="rounded-md bg-agua px-2.5 py-1 text-sm font-semibold text-petroleo-escuro"
                    >
                      das {formatarHora(h.inicio)} às {formatarHora(h.fim)}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {resto > 0 ? (
            <p className="mt-3 text-sm text-texto-2">
              e mais {resto} {resto === 1 ? 'horário' : 'horários'} nos dias seguintes.
            </p>
          ) : null}
        </>
      )}
    </div>
  )
}
