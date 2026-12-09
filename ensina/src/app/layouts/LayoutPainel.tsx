import {
  CalendarClock,
  CalendarDays,
  GraduationCap,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react'
import { ROTAS } from '@/config/rotas'
import { GuardaDeRota } from '@/features/auth/GuardaDeRota'
import { LayoutComMenuLateral, type ItemDeMenu } from './LayoutComMenuLateral'

const itens: ItemDeMenu[] = [
  { para: ROTAS.painel.resumo, rotulo: 'Resumo', icone: LayoutDashboard, exato: true },
  { para: ROTAS.painel.interessados, rotulo: 'Interessados', icone: Users },
  { para: ROTAS.painel.alunos, rotulo: 'Alunos', icone: GraduationCap },
  { para: ROTAS.painel.agenda, rotulo: 'Agenda', icone: CalendarDays },
  { para: ROTAS.painel.disponibilidade, rotulo: 'Disponibilidade', icone: CalendarClock },
  { para: ROTAS.painel.pedidosTitular, rotulo: 'Pedidos do titular', icone: ShieldCheck },
  { para: ROTAS.painel.configuracoes, rotulo: 'Configurações', icone: Settings },
  { para: ROTAS.painel.meusDados, rotulo: 'Meus dados', icone: UserRound },
]

export function LayoutPainel() {
  return (
    <GuardaDeRota area="painel">
      <LayoutComMenuLateral
        className="painel-gabriela"
        nomeDaArea="Painel da Gabriela"
        itens={itens}
        aoSair={ROTAS.entrar}
        marcaPara={ROTAS.painel.resumo}
      />
    </GuardaDeRota>
  )
}
