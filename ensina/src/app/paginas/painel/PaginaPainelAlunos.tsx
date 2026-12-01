import { ALUNOS_SIMULADOS } from '@/features/painel/alunos/cliente'
import { ReembolsosDeTeste } from '@/features/painel/alunos/ReembolsosDeTeste'
import { PainelDeAlunos } from '@/features/painel/alunos/PainelDeAlunos'

export function PaginaPainelAlunos() {
  return (
    <>
      <PainelDeAlunos />
      {ALUNOS_SIMULADOS && <ReembolsosDeTeste />}
    </>
  )
}
