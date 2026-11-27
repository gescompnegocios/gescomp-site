/**
 * Edge Function `convite-gerar` (casca fina para o Deno). A lógica está em `manipulador.ts`.
 * JWT obrigatório (verify_jwt padrão do Supabase) e papel `admin` conferido em `perfis`.
 * Deploy (T-034, só com o "sim" do Sr. Rafael): supabase functions deploy convite-gerar
 * Secrets: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (injetadas), PUBLIC_SITE_URL,
 * RESEND_API_KEY, EMAIL_FROM, EMAIL_REPLY_TO. NUNCA executada até a T-034.
 */
import { criarAuth, criarClienteAdmin, lerAmbiente } from '../_shared/supabaseAdmin.ts'
import type { ClienteLike } from '../funil-enviar/repositorio.ts'
import { tratarConviteGerar } from './manipulador.ts'
import type { DependenciasConvites } from './manipulador.ts'
import { criarRepositorioConvites } from './repositorio.ts'

declare const Deno: { serve(tratador: (req: Request) => Response | Promise<Response>): void }

let dependencias: DependenciasConvites | null = null

function montarDependencias(): DependenciasConvites {
  if (dependencias) return dependencias
  const amb = lerAmbiente()
  const cliente = criarClienteAdmin(amb)
  const repositorio = criarRepositorioConvites(cliente as unknown as ClienteLike)
  dependencias = {
    publicSiteUrl: amb.publicSiteUrl,
    async configPublica() {
      const { data, error } = await cliente.rpc('config_publica')
      if (error) throw error
      return data
    },
    auth: criarAuth(cliente),
    repositorio,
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
    return tratarConviteGerar(req, montarDependencias())
  } catch {
    // Falta de configuração (ex.: secrets do Supabase): resposta genérica, sem detalhes.
    return new Response(JSON.stringify({ erro: 'Serviço indisponível no momento.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  }
})
