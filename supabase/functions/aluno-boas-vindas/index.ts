import { criarAuth, criarClienteAdmin, lerAmbiente } from '../_shared/supabaseAdmin.ts'
import { tituloDoTemaDoConvite } from '../convite-gerar/regras.ts'
import { tratarBoasVindas, type DependenciasBoasVindas } from './manipulador.ts'

declare const Deno: { serve(fn: (req: Request) => Promise<Response>): void }
let deps: DependenciasBoasVindas | null = null
function dependencias(): DependenciasBoasVindas {
  if (deps) return deps
  const amb = lerAmbiente()
  const cliente = criarClienteAdmin(amb)
  deps = {
    publicSiteUrl: amb.publicSiteUrl,
    auth: criarAuth(cliente),
    async configPublica() {
      const { data, error } = await cliente.rpc('config_publica')
      if (error) throw error
      return data
    },
    async buscar(id) {
      const { data: aluno, error: erroAluno } = await cliente
        .from('alunos')
        .select('nome,email,ativo')
        .eq('id', id)
        .maybeSingle()
      if (erroAluno) throw erroAluno
      if (!aluno || !aluno.ativo) return null
      const { data: contrato, error: erroContrato } = await cliente
        .from('contratacoes')
        .select('id,tema_slug,tema_outro,encontros_total,prazo_agendamento')
        .eq('aluno_id', id)
        .not('convite_id', 'is', null)
        .order('criado_em', { ascending: true })
        .limit(1)
        .maybeSingle()
      if (erroContrato) throw erroContrato
      if (!contrato || !contrato.prazo_agendamento) return null
      const { data: config, error: erroConfig } = await cliente
        .from('configuracoes')
        .select('whatsapp_mentorias,whatsapp_escritorio')
        .eq('id', 1)
        .single()
      if (erroConfig || !config) throw erroConfig ?? new Error('Configuração indisponível')
      return {
        nome: aluno.nome,
        email: aluno.email,
        ativo: aluno.ativo,
        contratoId: contrato.id,
        tema: tituloDoTemaDoConvite(contrato.tema_slug, contrato.tema_outro),
        encontros: contrato.encontros_total,
        prazo: contrato.prazo_agendamento,
        whatsapp: config.whatsapp_mentorias || config.whatsapp_escritorio,
      }
    },
    resend: {
      fetch: (url, init) => fetch(url, init),
      config: amb.resend,
      registrarLog: async (linha) => {
        const { error } = await cliente.from('emails_log').insert(linha)
        if (error) throw error
      },
    },
  }
  return deps
}
Deno.serve(async (req) => {
  try {
    return await tratarBoasVindas(req, dependencias())
  } catch {
    return new Response(JSON.stringify({ erro: 'Serviço indisponível.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    })
  }
})
