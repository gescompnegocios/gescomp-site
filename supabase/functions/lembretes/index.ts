import { criarClienteAdmin, lerAmbiente } from '../_shared/supabaseAdmin.ts'
import { carregarIdentidadeLegal } from '../_shared/identidade.ts'
import { criarRepositorio } from '../notificar/repositorio.ts'
import type { ClienteLike } from '../notificar/repositorio.ts'
import { urlSegura } from '../_shared/texto.ts'
import { tratarLembretes } from './manipulador.ts'

declare const Deno: {
  env: { get(nome: string): string | undefined }
  serve(fn: (req: Request) => Promise<Response>): void
}

Deno.serve((req) =>
  tratarLembretes(req, Deno.env.get('CRON_SECRET'), async () => {
    const amb = lerAmbiente()
    const cliente = criarClienteAdmin(amb)
    const repo = criarRepositorio(cliente as unknown as ClienteLike)
    const identidade = await carregarIdentidadeLegal(async () => {
      const { data, error } = await cliente.rpc('config_publica')
      if (error) throw error
      return data
    })
    return {
      identidade,
      agora: () => new Date(),
      async listar(de, ate) {
        const { data, error } = await cliente
          .from('encontros')
          .select('id,inicio,remarcacoes,aluno_id,contratacao_id,link_reuniao')
          .eq('status', 'agendado')
          .is('lembrete_enviado_em', null)
          .gte('inicio', de)
          .lte('inicio', ate)
        if (error) throw error
        return data
      },
      async dados(e) {
        const [aluno, contrato, config] = await Promise.all([
          repo.buscarAluno(e.aluno_id),
          repo.buscarContratacao(e.contratacao_id),
          repo.buscarConfig(),
        ])
        if (!aluno || !contrato || contrato.aluno_id !== e.aluno_id || !contrato.tema || !config)
          throw new Error('Dados incompletos')
        const link =
          [e.link_reuniao, config.zoom_link_padrao].find((v) => v && urlSegura(v)) ?? null
        return { email: aluno.email, tema: contrato.tema, whatsapp: config.whatsapp, link }
      },
      async aindaPendente(e) {
        const { data, error } = await cliente
          .from('encontros')
          .select('id')
          .eq('id', e.id)
          .eq('status', 'agendado')
          .eq('remarcacoes', e.remarcacoes)
          .eq('inicio', e.inicio)
          .is('lembrete_enviado_em', null)
          .maybeSingle()
        if (error) throw error
        return Boolean(data)
      },
      async marcar(e, data) {
        const { data: linhas, error } = await cliente
          .from('encontros')
          .update({ lembrete_enviado_em: data })
          .eq('id', e.id)
          .eq('status', 'agendado')
          .eq('inicio', e.inicio)
          .eq('remarcacoes', e.remarcacoes)
          .is('lembrete_enviado_em', null)
          .select('id')
        if (error) throw error
        return linhas.length === 1
      },
      resend: {
        fetch: (url, init) => fetch(url, init),
        config: amb.resend,
        registrarLog: (linha) => repo.registrarLog(linha),
      },
    }
  }),
)
