/**
 * Casca fina para o Deno da função `titular-pedido`; a lógica está em `manipulador.ts`.
 * Função ANÔNIMA (formulário público): deploy sem verificação de JWT (ver supabase/config.toml).
 * Deploy só com o "sim" do Sr. Rafael. Secrets: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (injetadas),
 * PUBLIC_SITE_URL e IP_HASH_SALT (as mesmas do funil-enviar). Aviso à Gabriela (T-071): RESEND_API_KEY, EMAIL_FROM e
 * EMAIL_REPLY_TO (as mesmas de sempre); o destinatário é `configuracoes.email_avisos`, o mesmo do funil. Nenhum segredo novo.
 * Depende da migração 20261207230000 (titular_pedido_registrar) aplicada antes do deploy.
 */
import { criarLimitadorNoBanco } from '../_shared/limite-banco.ts'
import type { LinhaLog } from '../_shared/resend.ts'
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
      const { data, error } = await cliente.rpc('titular_pedido_registrar', {
        p_nome: pedido.nome,
        p_email: pedido.email,
        p_tipo: pedido.tipo,
        p_descricao: pedido.descricao,
      })
      const r = data as { protocolo?: unknown; novo?: unknown; criado_em?: unknown; prazo_em?: unknown } | null
      if (error || typeof r?.protocolo !== 'string' || typeof r.criado_em !== 'string' || typeof r.prazo_em !== 'string') {
        throw new Error('Pedido não gravado.')
      }
      return { protocolo: r.protocolo, novo: r.novo === true, criadoEm: r.criado_em, prazoEm: r.prazo_em }
    },
    aviso: {
      resend: {
        fetch: (url, init) => fetch(url, init),
        config: amb.resend,
        registrarLog: async (linha: LinhaLog) => {
          const { error } = await cliente.from('emails_log').insert(linha)
          if (error) throw error
        },
      },
      async destinatario() {
        const { data, error } = await cliente.from('configuracoes').select('email_avisos').eq('id', 1).maybeSingle()
        const email = typeof data?.email_avisos === 'string' ? data.email_avisos.trim() : ''
        return error || !email ? null : email
      },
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
