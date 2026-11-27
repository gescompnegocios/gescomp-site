/**
 * Edge Function `notificar` (casca fina para o Deno). A lógica está em `manipulador.ts`.
 * JWT obrigatório (verify_jwt padrão do Supabase) e papel conferido em `perfis`.
 * Deploy (T-034): supabase functions deploy notificar
 */
import { criarAuth, criarClienteAdmin, lerAmbiente } from '../_shared/supabaseAdmin.ts'
import { tratarNotificar } from './manipulador.ts'
import type { DependenciasNotificar } from './manipulador.ts'
import { criarRepositorio } from './repositorio.ts'
import type { ClienteLike } from './repositorio.ts'

declare const Deno: { serve(tratador: (req: Request) => Response | Promise<Response>): void }

let dependencias: DependenciasNotificar | null = null

function montarDependencias(): DependenciasNotificar {
  if (dependencias) return dependencias
  const amb = lerAmbiente()
  const cliente = criarClienteAdmin(amb)
  const repositorio = criarRepositorio(cliente as unknown as ClienteLike)
  dependencias = {
    publicSiteUrl: amb.publicSiteUrl,
    auth: criarAuth(cliente),
    repositorio,
    consultarIdentidadeLegal: async () => {
        const { data, error } = await cliente.rpc('config_publica')
        if (error) throw error
        return data
      },
    resend: {
      fetch: (url, init) => fetch(url, init),
      config: amb.resend,
      registrarLog: (linha) => repositorio.registrarLog(linha),
    },
  }
  return dependencias
}

Deno.serve((req) => {
  try {
    return tratarNotificar(req, montarDependencias())
  } catch {
    // Falta de configuração (ex.: secrets do Supabase): resposta genérica, sem detalhes.
    return new Response(JSON.stringify({ erro: 'Serviço indisponível no momento.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  }
})
