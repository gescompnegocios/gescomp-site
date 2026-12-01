/** Adaptação para Deno/Supabase. Execução local apenas; sem deploy nesta tarefa. */
import { criarClienteAdmin, lerAmbiente } from '../_shared/supabaseAdmin.ts'
import { hashDoToken } from '../_shared/token-convite.ts'
import { carregarIdentidadeLegal } from '../_shared/identidade.ts'
import { enviarEmail, type LinhaLog } from '../_shared/resend.ts'
import { cancelarEmailAgendado } from '../_shared/resend-cancelar.ts'
import { criarLimitadorNoBanco } from '../_shared/limite-banco.ts'
import { hashDoIp, ipDaRequisicao } from '../funil-enviar/manipulador.ts'
import { estadoDoConvite } from '../convite-validar/manipulador.ts'
import { tituloDoTemaDoConvite } from '../convite-gerar/regras.ts'
import { processarCadastro, type ServicosCadastro } from './processar.ts'
import { prepararEmails } from './emails.ts'
import { tratarCadastro } from './manipulador.ts'
import { resultadoRpc } from './resultado-rpc.ts'
import { obterContaDaTentativa } from './tentativa.ts'

declare const Deno: {
  serve(fn: (req: Request) => Promise<Response>): void
  env: { get(nome: string): string | undefined }
}
const amb = lerAmbiente()
const salt = Deno.env.get('IP_HASH_SALT')
const cliente = criarClienteAdmin(amb)
const limite = criarLimitadorNoBanco(cliente)
const baseUrl = (amb.publicSiteUrl ?? '').replace(/\/+$/, '')
const resend = {
  fetch: (
    url: string,
    init: { method: 'POST'; headers: Record<string, string>; body: string; signal?: AbortSignal },
  ) => fetch(url, init),
  config: amb.resend,
  registrarLog: async (linha: LinhaLog) => {
    const { error } = await cliente.from('emails_log').insert(linha)
    if (error) throw error
  },
}
const servicos: ServicosCadastro = {
  async validar(token) {
    const hash = await hashDoToken(token)
    const { data, error } = await cliente
      .from('convites')
      .select('status,expira_em')
      .eq('token_hash', hash)
      .maybeSingle()
    if (error) throw error
    if (!data) return 'invalido'
    return estadoDoConvite(data as Parameters<typeof estadoDoConvite>[0], new Date())
  },
  async recuperarConcluido(dados) {
    const { data: convite, error: erroConvite } = await cliente.from('convites')
      .select('id,aluno_id,status').eq('token_hash', await hashDoToken(dados.token)).maybeSingle()
    if (erroConvite) throw erroConvite
    if (convite?.status !== 'usado' || !convite.aluno_id) return false
    const { data: tentativa, error: erroTentativa } = await cliente.from('cadastro_tentativas')
      .select('tentativa').eq('convite_id', convite.id).eq('email', dados.email).maybeSingle()
    if (erroTentativa) throw erroTentativa
    if (!tentativa) return false
    const { data: id, error: erroBusca } = await cliente.rpc('localizar_cadastro', { p_tentativa: tentativa.tentativa })
    if (erroBusca) throw erroBusca
    if (!id || id !== convite.aluno_id) return false
    const isolado = criarClienteAdmin(amb)
    const { data, error } = await isolado.auth.signInWithPassword({ email: dados.email, password: dados.senha })
    if (error) {
      if (error.code === 'invalid_credentials') return false
      throw error
    }
    return data.user?.id === id
  },
  async criarUsuario(dados) {
    return obterContaDaTentativa({
      reservar: async () => {
        const { data, error } = await cliente.rpc('reservar_cadastro', {
          p_hash: await hashDoToken(dados.token), p_email: dados.email,
        })
        if (error || typeof data !== 'string') throw error ?? new Error('Reserva indisponível')
        return data
      },
      localizar: async (tentativa) => {
        const { data, error } = await cliente.rpc('localizar_cadastro', { p_tentativa: tentativa })
        if (error) throw error
        return typeof data === 'string' ? data : null
      },
      criar: async (tentativa) => {
        const { data, error } = await cliente.auth.admin.createUser({
          email: dados.email, password: dados.senha, email_confirm: true,
          app_metadata: { cadastro_tentativa: tentativa },
        })
        if (error) {
          if (error.code === 'email_exists' || error.code === 'user_already_exists')
            return { estado: 'email_existente' }
          throw error
        }
        if (!data.user?.id || data.user.email?.toLowerCase() !== dados.email)
          throw new Error('Auth não confirmou identidade')
        return { estado: 'criado', id: data.user.id }
      },
      autenticar: async (id) => {
        const isolado = criarClienteAdmin(amb)
        const { data, error } = await isolado.auth.signInWithPassword({
          email: dados.email, password: dados.senha,
        })
        if (error) {
          if (error.code === 'invalid_credentials') return false
          throw error
        }
        return data.user?.id === id
      },
    })
  },
  async gravar(id, dados) {
    const { token, senha: _senha, ...campos } = dados
    const { data, error } = await cliente.rpc('concluir_cadastro', {
      p_hash: await hashDoToken(token),
      p_usuario: id,
      p_dados: campos,
    })
    return resultadoRpc(data, error)
  },
  async consultar(id, token) {
    const { data, error } = await cliente
      .from('convites')
      .select('status,aluno_id')
      .eq('token_hash', await hashDoToken(token))
      .maybeSingle()
    if (error) throw error
    return data?.status === 'usado' && data.aluno_id === id ? 'concluido' : 'invalido'
  },
  async excluirUsuario(id) {
    const { error } = await cliente.auth.admin.deleteUser(id)
    if (error) throw error
  },
  async notificar(id, dados) {
    const hash = await hashDoToken(dados.token)
    const { data: convite, error: erroConvite } = await cliente
      .from('convites')
      .select(
        'id,tema_slug,tema_outro,encontros_total,valor,forma_pagamento,pago_em,leads(dificuldade)',
      )
      .eq('token_hash', hash)
      .single()
    if (convite?.forma_pagamento === 'Simulador HML') return false
    const { data: config, error: erroConfig } = await cliente
      .from('configuracoes')
      .select('email_avisos,aviso_novo_cadastro,whatsapp_mentorias,whatsapp_escritorio')
      .eq('id', 1)
      .single()
    const { data: contrato, error: erroContrato } = await cliente
      .from('contratacoes')
      .select('id,prazo_agendamento')
      .eq('aluno_id', id)
      .eq('convite_id', convite?.id)
      .single()
    if (erroConvite || erroConfig || erroContrato || !convite || !config || !contrato)
      throw new Error('Dados de notificação indisponíveis')
    const { data: lembretes, error: erroLembretes } = await cliente
      .from('emails_log')
      .select('id,resend_id')
      .eq('ref_tabela', 'convites')
      .eq('ref_id', convite.id)
      .eq('tipo', 'lembrete_cadastro')
      .eq('status', 'agendado')
    if (erroLembretes) console.error('cadastro-concluir: lembretes indisponíveis')
    for (const lembrete of lembretes ?? []) {
      if (!lembrete.resend_id) continue
      const resultado = await cancelarEmailAgendado(resend, lembrete.resend_id)
      await cliente
        .from('emails_log')
        .update(resultado.ok ? { status: 'cancelado', erro: null } : { erro: resultado.erro })
        .eq('id', lembrete.id)
    }
    const lead = Array.isArray(convite.leads) ? convite.leads[0] : convite.leads
    const identidade = await carregarIdentidadeLegal(async () => {
      const { data, error } = await cliente.rpc('config_publica')
      return error ? null : data
    })
    const { e1, e2 } = prepararEmails({
      identidade,
      nome: dados.nome,
      email: dados.email,
      whatsapp: dados.whatsapp,
      tema: tituloDoTemaDoConvite(convite.tema_slug, convite.tema_outro),
      encontros: convite.encontros_total,
      valor: Number(convite.valor),
      formaPagamento: convite.forma_pagamento,
      pagoEm: convite.pago_em,
      prazo: contrato.prazo_agendamento,
      whatsappGabriela: config.whatsapp_mentorias || config.whatsapp_escritorio,
      site: baseUrl,
      alunoId: id,
      dificuldade: lead?.dificuldade ?? null,
    })
    const envioE1 = await enviarEmail(resend, {
      tipo: 'boas_vindas',
      chaveIdempotencia: `boas_vindas/${contrato.id}`,
      para: dados.email,
      assunto: e1.assunto,
      html: e1.html,
      texto: e1.texto,
      refTabela: 'contratacoes',
      refId: contrato.id,
    })
    if (config.aviso_novo_cadastro)
      await enviarEmail(resend, {
        tipo: 'novo_aluno',
        chaveIdempotencia: `novo_aluno/${contrato.id}`,
        para: config.email_avisos,
        assunto: e2.assunto,
        html: e2.html,
        texto: e2.texto,
        refTabela: 'contratacoes',
        refId: contrato.id,
      })
    return envioE1.ok
  },
}
Deno.serve((req) =>
  tratarCadastro(req, {
    publicSiteUrl: amb.publicSiteUrl,
    permitir: async (r) => {
      if (!salt) throw new Error('Configuração ausente')
      const agora = Date.now()
      const chave = await hashDoIp(ipDaRequisicao(r) || 'sem-ip', salt)
      if ((await limite.contar(chave, agora - 3600000)) >= 10) return false
      await limite.registrar(chave, agora)
      return true
    },
    processar: (dados) => processarCadastro(dados, servicos),
  }),
)
