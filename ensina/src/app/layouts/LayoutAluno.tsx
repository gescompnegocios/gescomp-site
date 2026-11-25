import { CalendarPlus, FileText, Home, UserRound } from 'lucide-react'
import { ROTAS } from '@/config/rotas'
import { GuardaDeRota } from '@/features/auth/GuardaDeRota'
import { LayoutComMenuLateral, type ItemDeMenu } from './LayoutComMenuLateral'

// Menu do aluno conforme telas.md: Início, Materiais, Meus dados e Sair. O atalho "Agendar encontro"
// foi acrescentado porque a tela existe e ajuda no celular.
const itens: ItemDeMenu[] = [
  { para: ROTAS.aluno.inicio, rotulo: 'Início', icone: Home, exato: true },
  { para: ROTAS.aluno.agendar, rotulo: 'Agendar encontro', icone: CalendarPlus },
  { para: ROTAS.aluno.materiais, rotulo: 'Materiais', icone: FileText },
  { para: ROTAS.aluno.perfil, rotulo: 'Meus dados', icone: UserRound },
]

export function LayoutAluno() {
  return (
    <GuardaDeRota area="aluno">
      <LayoutComMenuLateral
        nomeDaArea="Área do aluno"
        itens={itens}
        aoSair={ROTAS.entrar}
        marcaPara={ROTAS.aluno.inicio}
      />
    </GuardaDeRota>
  )
}
