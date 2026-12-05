import { useQuery } from '@tanstack/react-query'
import type { SupabaseClient } from '@supabase/supabase-js'
import { MODULOS, TEMAS_COMPLEMENTARES, type Modulo } from '@/config/modulos'
import { FORMATOS } from '@/config/pagina-inicial'
import type { Database } from '@/lib/database.types'
import { CHAVE_FORMATOS_PUBLICOS, lerFormatosPublicos } from './formatos'

const catalogoConfigurado = Boolean(
  import.meta.env.VITE_SUPABASE_URL?.trim() && import.meta.env.VITE_SUPABASE_ANON_KEY?.trim(),
)
const checkoutLocal = __GESCOMP_PREVIA_PRIVADA__

async function clienteDoCatalogo(): Promise<SupabaseClient<Database>> {
  const { obterSupabase } = await import('@/lib/supabase')
  return obterSupabase()
}

export function useFormatosPublicos(usarFormatosDeExemplo = true) {
  const { data } = useQuery({
    queryKey: CHAVE_FORMATOS_PUBLICOS,
    enabled: catalogoConfigurado || checkoutLocal,
    retry: false,
    queryFn: async ({ signal }) => {
      if (checkoutLocal) {
        const resposta = await fetch('/compra/catalogo', { signal })
        if (!resposta.ok) throw new Error('Não foi possível carregar os formatos.')
        return lerFormatosPublicos(await resposta.json())
      }
      const cliente = await clienteDoCatalogo()
      const { data: linhas, error } = await cliente
        .from('formatos')
        .select('encontros,nome,valor,destaque,ativo,ordem')
        .eq('ativo', true)
        .abortSignal(AbortSignal.any([signal, AbortSignal.timeout(4_000)]))
      if (error) throw error
      return lerFormatosPublicos(linhas)
    },
  })
  return data ?? (!checkoutLocal && usarFormatosDeExemplo ? FORMATOS : [])
}

export function useTemasPublicos() {
  const { data } = useQuery({
    queryKey: ['catalogo', 'temas'],
    enabled: catalogoConfigurado,
    retry: false,
    queryFn: async ({ signal }) => {
      const cliente = await clienteDoCatalogo()
      const { data: linhas, error } = await cliente
        .from('temas')
        .select('slug,tipo,titulo,resumo,conteudos,na_pratica,observacao')
        .eq('ativo', true)
        .order('ordem')
        .order('slug')
        .abortSignal(AbortSignal.any([signal, AbortSignal.timeout(4_000)]))
      if (error) throw error
      return {
        modulos: linhas
          .filter((linha) => linha.tipo === 'modulo')
          .map((linha) => {
            const notas: Modulo['notas'][number][] = []
            if (linha.na_pratica) notas.push({ rotulo: 'Na prática', texto: linha.na_pratica })
            if (linha.observacao) notas.push({ rotulo: 'Observação', texto: linha.observacao })
            return {
              slug: linha.slug,
              titulo: linha.titulo,
              resumo: linha.resumo,
              conteudos: linha.conteudos,
              notas,
            }
          }),
        temasComplementares: linhas
          .filter((linha) => linha.tipo === 'complementar')
          .map((linha) => ({ slug: linha.slug, titulo: linha.titulo, descricao: linha.resumo })),
      }
    },
  })
  return data ?? { modulos: MODULOS, temasComplementares: TEMAS_COMPLEMENTARES }
}
