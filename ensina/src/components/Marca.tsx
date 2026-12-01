import { Link } from 'react-router-dom'
import { ROTAS } from '@/config/rotas'
import { cn } from '@/lib/cn'

export function LogoEnsina({ className, sobreEscuro = false }: { className?: string; sobreEscuro?: boolean }) {
  return <img src="/img/gescomp-ensina-transparente.webp" width={720} height={240} alt="" className={cn(className, sobreEscuro && "brightness-0 invert")} />
}

export function Marca({ para = ROTAS.inicio, sobreEscuro = false }: { para?: string; sobreEscuro?: boolean }) {
  return (
    <Link
      to={para}
      aria-label="GESCOMP Ensina, ir para o início"
      className="inline-flex min-h-12 shrink-0 items-center no-underline"
    >
      <LogoEnsina sobreEscuro={sobreEscuro} className="block h-auto w-[8.5rem] max-w-full" />
    </Link>
  )
}
