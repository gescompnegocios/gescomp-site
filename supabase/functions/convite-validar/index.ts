/**
 * Edge Function `convite-validar` (casca fina para o Deno). A lógica está em `manipulador.ts`.
 * Função ANÔNIMA: a pessoa ainda não tem conta (o link é a autorização), então o deploy é sem
 * verificação de JWT.
 * Deploy (T-034, só com o "sim" do Sr. Rafael): supabase functions deploy convite-validar --no-verify-jwt
 * Secrets: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (injetadas), PUBLIC_SITE_URL, IP_HASH_SALT.
 * NUNCA executada até a T-034.
 */
import { criarClienteAdmin, lerAmbiente } from '../_shared/supabaseAdmin.ts'
import type { ClienteLike } from '../funil-enviar/repositorio.ts'
import { criarLimitadorNoBanco } from '../_shared/limite-banco.ts'
import { tratarConviteValidar } from './manipulador.ts'
import type { DependenciasValidar } from './manipulador.ts'
import { criarRepositorioValidacao } from './repositorio.ts'

declare const Deno: {
  serve(tratador: (req: Request) => Response | Promise<Response>): void
  env: { get(nome: string): string | undefined }
}

let dependencias: DependenciasValidar | null = null

function montarDependencias(): DependenciasValidar {
  if (dependencias) return dependencias
  const amb = lerAmbiente()
  const cliente = criarClienteAdmin(amb)
  dependencias = {
    publicSiteUrl: amb.publicSiteUrl,
    ipHashSalt: Deno.env.get('IP_HASH_SALT'),
    repositorio: criarRepositorioValidacao(cliente as unknown as ClienteLike),
    limitador: criarLimitadorNoBanco(cliente),
  }
  return dependencias
}

Deno.serve((req) => {
  try {
    return tratarConviteValidar(req, montarDependencias())
  } catch {
    // Falta de configuração (ex.: secrets do Supabase): resposta genérica, sem detalhes.
    return new Response(JSON.stringify({ erro: 'Serviço indisponível no momento.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  }
})
