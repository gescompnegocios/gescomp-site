import { Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import type { CamposDasRegras, ErrosDasRegras } from './configuracoes'

type Props = {
  campos: CamposDasRegras
  erros: ErrosDasRegras
  mostrarErros: boolean
  alterada: boolean
  salvando: boolean
  aoMudar: (campo: keyof CamposDasRegras, valor: string) => void
  aoSalvar: () => void
  aoDesfazer: () => void
}

/** Duração, intervalo, antecedência mínima e janela de agendamento. */
export function RegrasDosEncontros({
  campos,
  erros,
  mostrarErros,
  alterada,
  salvando,
  aoMudar,
  aoSalvar,
  aoDesfazer,
}: Props) {
  const erro = (campo: keyof CamposDasRegras) => (mostrarErros ? erros[campo] : undefined)
  const comum = { inputMode: 'numeric' as const, autoComplete: 'off', maxLength: 3 }
  return (
    <form
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault()
        aoSalvar()
      }}
    >
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <Input
          {...comum}
          rotulo="Duração do encontro (minutos)"
          ajuda="Quanto dura cada encontro. Padrão: 90 minutos, de 15 em 15."
          value={campos.duracao_minutos}
          erro={erro('duracao_minutos')}
          onChange={(ev) => aoMudar('duracao_minutos', ev.target.value)}
        />
        <Input
          {...comum}
          rotulo="Intervalo entre encontros (minutos)"
          ajuda="Folga depois de cada encontro. Padrão: 15 minutos."
          value={campos.intervalo_minutos}
          erro={erro('intervalo_minutos')}
          onChange={(ev) => aoMudar('intervalo_minutos', ev.target.value)}
        />
        <Input
          {...comum}
          rotulo="Antecedência mínima (horas)"
          ajuda="Quanto antes o aluno precisa marcar. Padrão: 12 horas."
          value={campos.antecedencia_horas}
          erro={erro('antecedencia_horas')}
          onChange={(ev) => aoMudar('antecedencia_horas', ev.target.value)}
        />
        <Input
          {...comum}
          rotulo="Janela de agendamento (dias)"
          ajuda="Até quantos dias à frente o aluno vê horários. Padrão: 7 dias."
          value={campos.janela_dias}
          erro={erro('janela_dias')}
          onChange={(ev) => aoMudar('janela_dias', ev.target.value)}
        />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="submit" carregando={salvando} disabled={!alterada}>
          Salvar regras
        </Button>
        {alterada ? (
          <Button variante="texto" onClick={aoDesfazer} disabled={salvando}>
            <Undo2 className="size-4" aria-hidden="true" />
            Desfazer alterações
          </Button>
        ) : null}
      </div>
    </form>
  )
}
