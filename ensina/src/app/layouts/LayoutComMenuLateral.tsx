import { LogOut, Menu } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Marca } from '@/components/Marca'
import { Sheet } from '@/components/ui/Modal'
import { useSessao } from '@/features/auth/sessao-contexto'
import { cn } from '@/lib/cn'

export type ItemDeMenu = {
  para: string
  rotulo: string
  icone: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>
  /** true para o item raiz (ex.: /painel), que não deve ficar ativo nas subpáginas. */
  exato?: boolean
}

type Props = {
  className?: string
  nomeDaArea: string
  itens: ItemDeMenu[]
  /** Para onde o botão "Sair" leva depois de encerrar a sessão. */
  aoSair: string
  marcaPara: string
}

function ListaDeLinks({
  itens,
  aoNavegar,
  escuro = false,
}: {
  itens: ItemDeMenu[]
  aoNavegar?: () => void
  escuro?: boolean
}) {
  return (
    <ul className="flex flex-col gap-1">
      {itens.map(({ para, rotulo, icone: Icone, exato }) => (
        <li key={para}>
          <NavLink
            to={para}
            end={exato}
            onClick={aoNavegar}
            className={({ isActive }) =>
              cn(
                'flex min-h-12 items-center gap-3 rounded-botao px-3 font-semibold no-underline',
                escuro && 'border-l-2 border-transparent',
                escuro && isActive && 'border-laranja bg-petroleo text-white',
                escuro && !isActive && 'text-agua hover:bg-petroleo hover:text-white',
                !escuro && isActive && 'bg-agua text-petroleo-escuro',
                !escuro && !isActive && 'text-texto-2 hover:bg-campo hover:text-petroleo-escuro',
              )
            }
          >
            <Icone className="size-5 shrink-0" aria-hidden="true" />
            {rotulo}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

/** Estrutura das áreas logadas: barra lateral no computador e menu deslizante no celular. */
export function LayoutComMenuLateral({ nomeDaArea, itens, aoSair, marcaPara, className }: Props) {
  const [menuAberto, setMenuAberto] = useState(false)
  const navegar = useNavigate()
  const { sair, perfil } = useSessao()
  const principal = useRef<HTMLElement>(null)
  const { pathname } = useLocation()
  const primeiraVez = useRef(true)

  // Ao trocar de tela pelo menu, leva o teclado e o leitor de tela para o conteúdo novo.
  // Se a própria tela já pôs o foco em algo dentro do conteúdo, respeita.
  useEffect(() => {
    if (primeiraVez.current) {
      primeiraVez.current = false
      return
    }
    const main = principal.current
    if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [pathname])

  const botaoSair = (
    <button
      type="button"
      onClick={() => {
        setMenuAberto(false)
        // Encerra a sessão (o estado muda na hora, sem dados na tela) e volta para a tela de entrada.
        void sair().then(() => navegar(aoSair, { replace: true, state: { saiu: true } }))
      }}
      className="flex min-h-12 w-full items-center gap-3 rounded-botao px-3 font-semibold text-inherit hover:bg-agua/15"
    >
      <LogOut className="size-5 shrink-0" aria-hidden="true" />
      Sair
    </button>
  )

  return (
    <div className={cn("min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]", className)}>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-botao focus:bg-superficie focus:px-4 focus:py-3 focus:font-semibold"
      >
        Ir para o conteúdo
      </a>

      {/* Computador: barra lateral fixa */}
      <aside className="hidden bg-petroleo-escuro text-agua lg:block [&_:focus-visible]:outline-laranja">
        <div className="sticky top-0 flex h-dvh flex-col gap-6 overflow-y-auto px-4 py-6">
          <div className="border-b border-agua/20 px-3 pb-5">
            <Marca para={marcaPara} sobreEscuro />
            <p className="mt-2 text-sm text-agua">{nomeDaArea}</p>
            {perfil?.nome ? (
              <p className="mt-3 text-sm font-semibold break-words text-white">{perfil.nome}</p>
            ) : null}
          </div>
          <nav aria-label={nomeDaArea} className="flex-1">
            <ListaDeLinks itens={itens} escuro />
          </nav>
          {botaoSair}
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col bg-superficie">
        {/* Celular: barra de topo com botão de menu */}
        <header className="sticky top-0 z-40 flex min-h-[68px] items-center justify-between gap-3 border-b-2 border-laranja bg-petroleo-escuro px-4 lg:hidden [&_:focus-visible]:outline-laranja">
          <div className="flex min-w-0 items-center gap-3">
            <Marca para={marcaPara} sobreEscuro />
            <span className="min-w-0 border-l border-agua/30 pl-3 text-sm font-semibold text-agua">
              {nomeDaArea === 'Painel da Gabriela' ? 'Painel' : nomeDaArea}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMenuAberto(true)}
            aria-label="Abrir menu"
            aria-haspopup="dialog"
            className="-mr-2 inline-flex size-12 shrink-0 items-center justify-center rounded-botao text-white hover:bg-petroleo"
          >
            <Menu className="size-6" aria-hidden="true" />
          </button>
        </header>

        <main
          ref={principal}
          id="conteudo"
          tabIndex={-1}
          className="w-full max-w-pagina flex-1 px-4 py-8 outline-none sm:px-8 sm:py-12"
        >
          <Outlet />
        </main>
      </div>

      <Sheet
        aberto={menuAberto}
        onFechar={() => setMenuAberto(false)}
        titulo="Menu"
        lado="esquerda"
      >
        <nav aria-label={nomeDaArea} className="flex flex-col gap-4">
          <ListaDeLinks itens={itens} aoNavegar={() => setMenuAberto(false)} />
          <div className="border-t border-linha pt-3">{botaoSair}</div>
        </nav>
      </Sheet>
    </div>
  )
}
