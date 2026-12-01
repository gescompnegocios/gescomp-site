import type { Ref } from 'react'
import { cidadesDaUf, estadoOficial, MENSAGEM_CIDADE_UF, municipioOficial } from '@/lib/municipios'
import { Select } from './Select'
import { SelectDeEstado } from './SelectDeEstado'

type Props = {
  uf: string
  cidade: string
  onChange: (local: { uf: string; cidade: string }) => void
  obrigatorio?: boolean
  desativado?: boolean
  erros?: { uf?: string; cidade?: string }
  refUf?: Ref<HTMLSelectElement>
  refCidade?: Ref<HTMLSelectElement>
  onBlurUf?: () => void
  onBlurCidade?: () => void
}

export function CamposMunicipio({
  uf,
  cidade,
  onChange,
  obrigatorio,
  desativado,
  erros,
  refUf,
  refCidade,
  onBlurUf,
  onBlurCidade,
}: Props) {
  const sigla = estadoOficial(uf)
  const nome = municipioOficial(uf, cidade)
  const anterior = nome === null && cidade.trim() ? cidade : null

  return (
    <div className="grid min-w-0 items-start gap-4 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <SelectDeEstado
        name="uf"
        value={sigla ?? uf}
        required={obrigatorio}
        disabled={desativado}
        erro={
          erros?.uf ??
          (uf && !sigla ? 'O estado cadastrado é inválido. Selecione o correto.' : undefined)
        }
        ref={refUf}
        onBlur={onBlurUf}
        onChange={(e) => {
          const proximaUf = e.currentTarget.value
          onChange({ uf: proximaUf, cidade: municipioOficial(proximaUf, cidade) ?? '' })
        }}
      />
      <Select
        rotulo="Cidade"
        name="cidade"
        className="truncate"
        autoComplete="address-level2"
        value={nome ?? anterior ?? ''}
        required={obrigatorio}
        disabled={!sigla || desativado}
        ajuda={anterior && !sigla ? 'Confira a cidade após escolher o estado.' : undefined}
        erro={erros?.cidade ?? (anterior && sigla ? MENSAGEM_CIDADE_UF : undefined)}
        ref={refCidade}
        onBlur={onBlurCidade}
        onChange={(e) => onChange({ uf: sigla ?? uf, cidade: e.currentTarget.value })}
      >
        <option value="">{sigla ? 'Selecione a cidade' : 'Selecione o estado primeiro'}</option>
        {anterior && (
          <option value={anterior} disabled>
            {anterior} (cadastro atual)
          </option>
        )}
        {cidadesDaUf(uf).map((cidadeOficial) => (
          <option key={cidadeOficial} value={cidadeOficial}>
            {cidadeOficial}
          </option>
        ))}
      </Select>
    </div>
  )
}
