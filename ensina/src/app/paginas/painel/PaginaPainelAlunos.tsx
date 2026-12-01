import { lazy, Suspense } from 'react'
import { ALUNOS_SIMULADOS } from '@/features/painel/alunos/cliente'
import { PainelDeAlunos } from '@/features/painel/alunos/PainelDeAlunos'

// Só na demonstração: fora dela o código de teste nem entra no pacote publicado.
const ReembolsosDeTeste = ALUNOS_SIMULADOS
  ? lazy(() =>
      import('@/features/painel/alunos/ReembolsosDeTeste').then((m) => ({
        default: m.ReembolsosDeTeste,
      })),
    )
  : null

export function PaginaPainelAlunos() {
  return (
    <>
      <PainelDeAlunos />
      {ReembolsosDeTeste && (
        <Suspense fallback={null}>
          <ReembolsosDeTeste />
        </Suspense>
      )}
    </>
  )
}
