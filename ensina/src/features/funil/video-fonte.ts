import { escolherVideoDoFunil } from './video'

/** Sem configuracao, acesso publico ou URL permitida, o questionario segue sem video. */
export async function buscarVideoDoFunil(tema: string): Promise<string | undefined> {
  if (!(import.meta.env.VITE_SUPABASE_URL ?? '').trim() || !(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()) return undefined
  try {
    const { obterSupabase } = await import('@/lib/supabase')
    const cliente = obterSupabase()
    const limite = AbortSignal.timeout(4_000)
    const [config, resultadoTema] = await Promise.all([
      cliente.rpc('config_publica').abortSignal(limite),
      cliente.from('temas').select('video_url').eq('slug', tema).abortSignal(limite).maybeSingle(),
    ])
    const dados = config.error ? null : config.data
    const geral = dados && typeof dados === 'object' && !Array.isArray(dados) ? dados.video_convencimento_url : null
    return escolherVideoDoFunil(resultadoTema.error ? null : resultadoTema.data?.video_url, geral, window.location.origin)
  } catch {
    return undefined
  }
}
