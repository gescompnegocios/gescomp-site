/**
 * Edge Function `funil-enviar` (casca fina para o Deno). A lógica está em `manipulador.ts`.
 * Função ANÔNIMA: o funil é público, então o deploy é sem verificação de JWT.
 * Deploy (T-034, só com o "sim" do Sr. Rafael): supabase functions deploy funil-enviar --no-verify-jwt
 * Secrets: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (injetadas), PUBLIC_SITE_URL, IP_HASH_SALT,
 * RESEND_API_KEY, EMAIL_FROM, EMAIL_REPLY_TO. NUNCA executada até a T-034.
 */
import { criarClienteAdmin, lerAmbiente } from '../_shared/supabaseAdmin.ts'
import { tratarFunilEnviar } from './manipulador.ts'
import type { DependenciasFunil } from './manipulador.ts'
import { criarRepositorioFunil } from './repositorio.ts'
import type { ClienteLike } from './repositorio.ts'

declare const Deno: {
  serve(tratador: (req: Request) => Response | Promise<Response>): void
  env: { get(nome: string): string | undefined }
}

let dependencias: DependenciasFunil | null = null

function montarDependencias(): DependenciasFunil {
  if (dependencias) return dependencias
  const amb = lerAmbiente()
  const cliente = criarClienteAdmin(amb)
  const repositorio = criarRepositorioFunil(cliente as unknown as ClienteLike)
  dependencias = {
    publicSiteUrl: amb.publicSiteUrl,
    ipHashSalt: Deno.env.get('IP_HASH_SALT'),
    repositorio,
    async configPublica() {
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
    return tratarFunilEnviar(req, montarDependencias())
  } catch {
    // Falta de configuração (ex.: secrets do Supabase): resposta genérica, sem detalhes.
    return new Response(JSON.stringify({ erro: 'Serviço indisponível no momento.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  }
})
