/**
 * Casca fina para o Deno da função `titular-pedido`; a lógica está em `manipulador.ts`.
 * Função ANÔNIMA (formulário público): deploy sem verificação de JWT (ver supabase/config.toml).
 * Deploy só com o "sim" do Sr. Rafael. Secrets: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (injetadas),
 * PUBLIC_SITE_URL e IP_HASH_SALT (as mesmas do funil-enviar).
 */
import { criarLimitadorNoBanco } from '../_shared/limite-banco.ts'
import { criarClienteAdmin, lerAmbiente } from '../_shared/supabaseAdmin.ts'
import { tratarTitularPedido, type DependenciasTitular } from './manipulador.ts'

declare const Deno: {
  serve(tratador: (req: Request) => Response | Promise<Response>): void
  env: { get(nome: string): string | undefined }
}

let dependencias: DependenciasTitular | null = null

function montarDependencias(): DependenciasTitular {
  if (dependencias) return dependencias
  const amb = lerAmbiente()
  const cliente = criarClienteAdmin(amb)
  dependencias = {
    publicSiteUrl: amb.publicSiteUrl,
    ipHashSalt: Deno.env.get('IP_HASH_SALT'),
    limite: criarLimitadorNoBanco(cliente),
    async criarPedido(pedido) {
      const { data, error } = await cliente.rpc('titular_pedido_criar', {
        p_nome: pedido.nome,
        p_email: pedido.email,
        p_tipo: pedido.tipo,
        p_descricao: pedido.descricao,
      })
      if (error || typeof data !== 'string') throw new Error('Pedido não gravado.')
      return data
    },
  }
  return dependencias
}

Deno.serve((req) => {
  try {
    return tratarTitularPedido(req, montarDependencias())
  } catch {
    return new Response(JSON.stringify({ erro: 'Serviço indisponível no momento.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  }
})
