import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

type Props = {
  titulo: string
  /** Título da aba, se for diferente do título da página. */
  tituloDaAba?: string
}

/** Página ainda sem conteúdo: só o título e um aviso curto. */
export function PaginaVazia({ titulo, tituloDaAba }: Props) {
  useTituloDaPagina(tituloDaAba ?? titulo)
  return (
    <div>
      <h1 className="text-h1">{titulo}</h1>
      <p className="mt-4 max-w-prose text-lg text-texto-2">Esta tela ainda está em construção.</p>
    </div>
  )
}
