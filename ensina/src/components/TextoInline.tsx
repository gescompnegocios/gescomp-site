import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

/**
 * Mostra um texto simples com dois recursos: **negrito** e [texto](destino).
 * É montado com elementos do React (nunca HTML cru), então não há risco de injeção.
 * Só aceita destinos internos (/...), mailto: e https://; qualquer outro vira texto comum.
 */
const PADRAO = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g
const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/

function destinoPermitido(destino: string): boolean {
  return /^(\/(?!\/)|mailto:|https:\/\/)/.test(destino)
}

export function TextoInline({ texto }: { texto: string }) {
  const partes: ReactNode[] = texto.split(PADRAO).map((parte, i) => {
    if (parte.startsWith('**') && parte.endsWith('**') && parte.length > 4) {
      return <strong key={i}>{parte.slice(2, -2)}</strong>
    }
    if (parte.length > 2 && parte.startsWith('`') && parte.endsWith('`')) {
      return (
        <code key={i} className="break-all rounded bg-campo px-1 text-[0.9em]">
          {parte.slice(1, -1)}
        </code>
      )
    }
    const link = LINK.exec(parte)
    if (link) {
      const [, rotulo = '', destino = ''] = link
      if (!destinoPermitido(destino)) return <Fragment key={i}>{rotulo}</Fragment>
      return destino.startsWith('/') ? (
        <Link key={i} to={destino} className="font-semibold underline underline-offset-4">
          {rotulo}
        </Link>
      ) : (
        <a key={i} href={destino} className="font-semibold underline underline-offset-4">
          {rotulo}
        </a>
      )
    }
    return <Fragment key={i}>{parte}</Fragment>
  })
  return <>{partes}</>
}
