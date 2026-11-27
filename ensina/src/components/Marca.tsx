import { Link } from 'react-router-dom'
import { ROTAS } from '@/config/rotas'

export function Marca({ para = ROTAS.inicio }: { para?: string }) {
  return (
    <Link
      to={para}
      aria-label="GESCOMP Ensina, ir para o início"
      className="inline-flex min-h-12 shrink-0 items-center no-underline"
    >
      <span className="relative block h-11 w-[7.25rem] overflow-hidden rounded-sm">
        <img
          src="/img/logo-gescomp-ensina.webp"
          alt=""
          width={1405}
          height={1119}
          className="absolute inset-x-0 top-0 h-auto w-full"
        />
      </span>
    </Link>
  )
}
