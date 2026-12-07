import { PedidosDeExclusao } from '@/features/painel/alunos/PedidosDeExclusao'
import { AlunosInativos } from '@/features/painel/alunos/AlunosInativos'
import { lazy, Suspense } from 'react'
import { ALUNOS_SIMULADOS } from '@/features/painel/alunos/cliente'
import { PainelDeAlunos } from '@/features/painel/alunos/PainelDeAlunos'

// Só na demonstração: fora dela o código de teste nem entra no pacote publicado.
const ReembolsosDeTeste = import.meta.env.DEV && ALUNOS_SIMULADOS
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
      {import.meta.env.VITE_EXCLUSAO_CONTA === "true" && !ALUNOS_SIMULADOS && <PedidosDeExclusao />}
      {import.meta.env.VITE_EXCLUSAO_CONTA === "true" && !ALUNOS_SIMULADOS && <AlunosInativos />}
      {ReembolsosDeTeste && (
        <Suspense fallback={null}>
          <ReembolsosDeTeste />
        </Suspense>
      )}
    </>
  )
}
