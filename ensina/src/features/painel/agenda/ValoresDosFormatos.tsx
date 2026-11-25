import { Undo2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import {
  camposDosFormatos,
  mudancasDosFormatos,
  validarFormatos,
  type CamposDosFormatos,
} from './configuracoes'
import { useSalvarFormatos } from './hooks'
import { mascararValor } from '../interessados/convite'
import type { FormatoDoCatalogo } from './tipos'

/** Valores dos formatos de mentoria (1, 2 e 4 encontros). Tem o próprio botão: grava na tabela `formatos`. */
export function ValoresDosFormatos({ formatos }: { formatos: FormatoDoCatalogo[] }) {
  const salvar = useSalvarFormatos()
  const camposSalvos = useMemo(() => camposDosFormatos(formatos), [formatos])
  // `null` = nada editado: a tela mostra o que está salvo.
  const [edicao, setEdicao] = useState<CamposDosFormatos | null>(null)
  const [tentou, setTentou] = useState(false)

  const campos = edicao ?? camposSalvos
  const erros = useMemo(() => validarFormatos(campos), [campos])
  const mudancas = useMemo(() => mudancasDosFormatos(formatos, campos), [formatos, campos])
  const alterado = Object.keys(campos).some((k) => campos[Number(k)] !== camposSalvos[Number(k)])

  function enviar() {
    setTentou(true)
    if (!mudancas || mudancas.length === 0) return
    salvar.mutate(mudancas, {
      onSuccess: () => {
        setEdicao(null)
        setTentou(false)
      },
    })
  }

  return (
    <form
      noValidate
      aria-labelledby="secao-formatos"
      onSubmit={(ev) => {
        ev.preventDefault()
        enviar()
      }}
      className="border-t border-linha pt-8"
    >
      <h2 id="secao-formatos" className="text-h3">
        Valores dos formatos
      </h2>
      <p className="mt-1.5 max-w-prose text-texto-2">
        O valor de cada formato de mentoria, guardado no sistema. Os valores do encarte são o ponto
        de partida.
      </p>
      <div className="mt-5 flex max-w-xl flex-col gap-5">
        {formatos.map((formato) => (
          <Input
            key={formato.encontros}
            inputMode="numeric"
            autoComplete="off"
            rotulo={`${formato.encontros === 1 ? '1 encontro' : `${formato.encontros} encontros`} · ${formato.nome}`}
            value={campos[formato.encontros] ?? ''}
            erro={tentou ? erros[formato.encontros] : undefined}
            onChange={(ev) =>
              setEdicao({ ...campos, [formato.encontros]: mascararValor(ev.target.value).texto })
            }
          />
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button type="submit" carregando={salvar.isPending} disabled={!alterado}>
          Salvar valores
        </Button>
        {alterado ? (
          <Button
            variante="texto"
            disabled={salvar.isPending}
            onClick={() => {
              setEdicao(null)
              setTentou(false)
            }}
          >
            <Undo2 className="size-4" aria-hidden="true" />
            Desfazer alterações
          </Button>
        ) : null}
        <p aria-live="polite" className="text-sm text-texto-2">
          {alterado ? 'Há valores que ainda não foram salvos.' : 'Nada para salvar.'}
        </p>
      </div>
    </form>
  )
}
