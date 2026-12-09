import type { ComponentProps } from 'react'
import { UFS } from '@/config/funil'
import { Select } from './Select'

const estados: Record<(typeof UFS)[number], string> = {
  AC: 'Acre',
  AL: 'Alagoas',
  AM: 'Amazonas',
  AP: 'Amapá',
  BA: 'Bahia',
  CE: 'Ceará',
  DF: 'Distrito Federal',
  ES: 'Espírito Santo',
  GO: 'Goiás',
  MA: 'Maranhão',
  MG: 'Minas Gerais',
  MS: 'Mato Grosso do Sul',
  MT: 'Mato Grosso',
  PA: 'Pará',
  PB: 'Paraíba',
  PE: 'Pernambuco',
  PI: 'Piauí',
  PR: 'Paraná',
  RJ: 'Rio de Janeiro',
  RN: 'Rio Grande do Norte',
  RO: 'Rondônia',
  RR: 'Roraima',
  RS: 'Rio Grande do Sul',
  SC: 'Santa Catarina',
  SE: 'Sergipe',
  SP: 'São Paulo',
  TO: 'Tocantins',
}

type Props = Omit<ComponentProps<typeof Select>, 'rotulo' | 'children' | 'autoComplete'>

export function SelectDeEstado(props: Props) {
  const anterior =
    typeof props.value === 'string' && props.value && !Object.hasOwn(estados, props.value)
      ? props.value
      : null
  return (
    <Select rotulo="Estado (UF)" autoComplete="address-level1" {...props}>
      <option value="">{props.required ? 'Selecione o estado' : 'Não informado'}</option>
      {anterior && (
        <option value={anterior} disabled>
          {anterior} (cadastro atual)
        </option>
      )}
      {UFS.map((uf) => (
        <option key={uf} value={uf}>
          {uf} · {estados[uf]}
        </option>
      ))}
    </Select>
  )
}
