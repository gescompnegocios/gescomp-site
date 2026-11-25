import { Link } from 'react-router-dom'
import { ROTAS } from '@/config/rotas'

/** Nome do app em texto. O logotipo oficial entra quando a cliente fornecer o arquivo. */
export function Marca({ para = ROTAS.inicio }: { para?: string }) {
  return (
    <Link
      to={para}
      aria-label="GESCOMP Ensina, ir para o início"
      className="inline-flex min-h-12 items-center font-titulo text-xl font-bold tracking-tight text-petroleo-escuro no-underline"
    >
      GESCOMP&nbsp;<span className="text-petroleo-vibrante">Ensina</span>
    </Link>
  )
}
