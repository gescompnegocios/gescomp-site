import { useQuery } from '@tanstack/react-query'
import { PaginaLegal } from '@/components/PaginaLegal'
import { obterSupabase, supabaseConfigurado } from '@/lib/supabase'
import type { DocumentoLegal } from '@/config/textos'
import { documentoValido } from './validacao'

export type SlugPolitica = 'privacidade' | 'regras' | 'privacidade-institucional'

export function DocumentoPublicado({
  slug,
  fallback,
}: {
  slug: SlugPolitica
  fallback: DocumentoLegal
}) {
  const consulta = useQuery({
    queryKey: ['politica-publicada', slug],
    enabled: supabaseConfigurado,
    retry: 1,
    staleTime: 0,
    queryFn: async () => {
      const { data, error } = await obterSupabase().rpc('politica_publicada', { p_slug: slug })
      // Sem a migração, vale a minuta distribuída com esta versão do site.
      if (error?.code === 'PGRST202') return fallback
      if (error || !Array.isArray(data)) throw new Error('Leitura indisponível')
      if (!data.length) return fallback
      if (!documentoValido(data[0].conteudo)) throw new Error('Documento inválido')
      return data[0].conteudo as DocumentoLegal
    },
  })
  if (!supabaseConfigurado) return <PaginaLegal documento={fallback} />
  if (consulta.isError)
    return (
      <div role="alert">
        <h1 className="text-h2">{fallback.titulo}</h1>
        <p className="my-4">Não foi possível conferir a versão em vigor.</p>
        <button className="underline" onClick={() => void consulta.refetch()}>
          Tentar novamente
        </button>
      </div>
    )
  if (!consulta.data) return <p role="status">Carregando documento…</p>
  return <PaginaLegal documento={consulta.data} />
}
