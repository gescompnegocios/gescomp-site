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
  return (
    <>
      {consulta.isError && (
        <div role="status" className="mb-6">
          <p>Não foi possível conferir a versão em vigor. O texto abaixo é a minuta de referência.</p>
          <button type="button" className="underline" onClick={() => void consulta.refetch()}>
            Tentar novamente
          </button>
        </div>
      )}
      {consulta.isPending && (
        <p role="status" className="mb-6">
          Conferindo a versão publicada. A minuta de referência aparece abaixo.
        </p>
      )}
      <PaginaLegal documento={consulta.isError ? fallback : (consulta.data ?? fallback)} />
    </>
  )
}
