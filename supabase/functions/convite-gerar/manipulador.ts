/**
 * Lógica da Edge Function `convite-gerar` (sem `Deno.*`): CORS, JWT, papel de admin, validação,
 * cancelamento dos convites ativos do lead, token novo (só o hash vai ao banco), lead para
 * `convite_enviado`, lembrete E4 agendado para 48 h depois e a resposta `{ url, expira_em, whatsapp_url }`.
 * O `index.ts` só liga isto ao ambiente do Deno. Tudo o que vem de fora entra por `deps`.
 *
 * Duas ações no mesmo endereço (mesma permissão, mesmo repositório e o mesmo cancelamento do E4):
 *   POST { acao: 'gerar' (padrão), lead_id, tema_id, tema_outro?, encontros, valor_centavos, ... }
 *   POST { acao: 'cancelar', lead_id }   -> cancela o link ativo e devolve o lead para `em_conversa`
 *
 * Pagamento: só REGISTRADO (valor, forma e data informados pela Gabriela). Nada de checkout nem conferência.
 * O token só existe na resposta (dentro de `url`) e no e-mail E4 agendado; nunca em banco, log ou erro.
 */
import { lerCorpoLimitado } from '../_shared/corpo.ts'
import { autenticar, exigirAdmin } from '../_shared/auth.ts'
import type { DependenciasAuth } from '../_shared/auth.ts'
import { cabecalhosCors, origemDoSite, respostaJson, responderOpcoes } from '../_shared/cors.ts'
import { dataCurta } from '../_shared/datas.ts'
import { emailLembreteCadastro } from '../_shared/emails/index.ts'
import { enviarEmail } from '../_shared/resend.ts'
import { carregarIdentidadeLegal } from '../_shared/identidade.ts'
import type { DependenciasResend } from '../_shared/resend.ts'
import { cancelarEmailAgendado } from '../_shared/resend-cancelar.ts'
import { emailValido, primeiroNome } from '../_shared/texto.ts'
import { gerarToken, hashDoToken } from '../_shared/token-convite.ts'
import { digitosDoWhatsApp, montarUrlWhatsApp } from '../funil-enviar/regras.ts'
import {
  calcularExpiracao,
  hojeEmBrasilia,
  instanteDoLembrete,
  lembreteCabeNaValidade,
  mensagemDoLinkDeCadastro,
  tituloDoTemaDoConvite,
  urlDoCadastro,
} from './regras.ts'
import type { LeadDoConvite, RepositorioConvites } from './tipos.ts'
import { LIMITES, validarPedido } from './validacao.ts'
import type { PedidoDeGerar } from './validacao.ts'

export const TIPO_DO_LEMBRETE = 'lembrete_cadastro'

export interface DependenciasConvites {
  /** Variável PUBLIC_SITE_URL. */
  publicSiteUrl: string | undefined
  auth: DependenciasAuth
  repositorio: RepositorioConvites
  resend: DependenciasResend
  configPublica?: () => PromiseLike<unknown>
  agora?: () => Date
  /** Sorteio do token (troque nos testes; o padrão é o gerador criptográfico). */
  gerarToken?: () => string
}

export type SituacaoDoLembrete = 'agendado' | 'sem_email' | 'expira_antes' | 'falhou'

export interface RespostaDeGerar {
  url: string
  expira_em: string
  /** Abre a conversa com o aluno e a mensagem pronta; null se o número do lead for inválido. */
  whatsapp_url: string | null
  convite_id: string
  lembrete: SituacaoDoLembrete
  /** Avisos em português para a Gabriela (lembrete que falhou, lembrete antigo que não saiu da fila). */
  avisos: string[]
}

export interface RespostaDeCancelar {
  cancelados: number
  avisos: string[]
}

class ErroHttp extends Error {
  status: number
  extras: Record<string, unknown>
  constructor(status: number, mensagem: string, extras: Record<string, unknown> = {}) {
    super(mensagem)
    this.name = 'ErroHttp'
    this.status = status
    this.extras = extras
  }
}

async function lerCorpo(req: Request): Promise<unknown> {
  const tipo = req.headers.get('Content-Type') ?? ''
  if (!tipo.toLowerCase().includes('application/json')) {
    throw new ErroHttp(415, 'Formato de pedido não aceito.')
  }
  const bruto = await lerCorpoLimitado(req, LIMITES.corpoEmBytes)
  if (bruto === null) {
    throw new ErroHttp(413, 'Pedido grande demais.')
  }
  try {
    return JSON.parse(bruto)
  } catch {
    throw new ErroHttp(400, 'Pedido inválido.')
  }
}

/**
 * Tira da fila do Resend os lembretes (E4) dos convites informados. Nunca lança: o que não puder ser
 * cancelado vira aviso, e o motivo fica em `emails_log.erro`.
 */
async function cancelarLembretes(
  deps: DependenciasConvites,
  conviteIds: readonly string[],
): Promise<string[]> {
  if (conviteIds.length === 0) return []
  const avisos: string[] = []
  try {
    const lembretes = await deps.repositorio.buscarLembretesAgendados(conviteIds)
    let naoCancelados = 0
    for (const lembrete of lembretes) {
      const r = await cancelarEmailAgendado(
        { fetch: deps.resend.fetch, config: deps.resend.config },
        lembrete.resend_id,
      )
      try {
        await deps.repositorio.atualizarLembrete(
          lembrete.id,
          r.ok
            ? { status: 'cancelado', erro: null }
            : { status: 'agendado', erro: `Não foi possível cancelar no Resend: ${r.erro}` },
        )
      } catch {
        // o registro é um apoio; a ação principal já foi feita
      }
      if (!r.ok) naoCancelados++
    }
    if (naoCancelados > 0) {
      avisos.push(
        'O lembrete automático do link anterior não pôde ser cancelado e pode ainda ser enviado ao aluno.',
      )
    }
  } catch {
    avisos.push(
      'Não foi possível conferir os lembretes do link anterior. Se o aluno receber um lembrete, o link dele já não vale.',
    )
  }
  return avisos
}

/** E4 agendado para 48 h depois. Nunca lança nem desfaz o convite. */
async function agendarLembrete(
  deps: DependenciasConvites,
  entrada: {
    lead: LeadDoConvite
    conviteId: string
    url: string
    tema: string
    agora: Date
    expiraEm: Date
    whatsappDaGabriela: string
  },
): Promise<{ situacao: SituacaoDoLembrete; aviso?: string }> {
  const { lead } = entrada
  if (!lead.email || !emailValido(lead.email)) return { situacao: 'sem_email' }
  const quando = instanteDoLembrete(entrada.agora)
  if (!lembreteCabeNaValidade(quando, entrada.expiraEm)) return { situacao: 'expira_antes' }
  try {
    const identidade = await carregarIdentidadeLegal(deps.configPublica)
    const email = emailLembreteCadastro({
      primeiro_nome: primeiroNome(lead.nome),
      tema: entrada.tema,
      url_cadastro: entrada.url,
      validade: dataCurta(entrada.expiraEm),
      link_whatsapp: `https://wa.me/${entrada.whatsappDaGabriela}`,
      identidade,
    })
    const r = await enviarEmail(deps.resend, {
      tipo: TIPO_DO_LEMBRETE,
      para: lead.email,
      assunto: email.assunto,
      html: email.html,
      texto: email.texto,
      agendarPara: quando.toISOString(),
      refTabela: 'convites',
      refId: entrada.conviteId,
    })
    if (r.ok) return { situacao: 'agendado' }
  } catch {
    // modelo incompleto ou erro inesperado: cai no aviso abaixo
  }
  return {
    situacao: 'falhou',
    aviso:
      'O link foi criado, mas o lembrete por e-mail para daqui a 48 horas não pôde ser agendado.',
  }
}

async function gerar(
  deps: DependenciasConvites,
  site: string,
  admin: { id: string },
  pedido: PedidoDeGerar,
  agora: Date,
): Promise<RespostaDeGerar> {
  const repo = deps.repositorio
  const lead = await repo.buscarLead(pedido.lead_id)
  if (!lead) throw new ErroHttp(404, 'Interessado não encontrado.')
  if (lead.status === 'cadastrado') {
    throw new ErroHttp(
      409,
      'Este interessado já concluiu o cadastro. Para uma nova contratação, use a ficha do aluno.',
    )
  }
  const config = await repo.buscarConfig()
  if (
    !config ||
    !Number.isInteger(config.convite_validade_dias) ||
    config.convite_validade_dias < 1 ||
    config.convite_validade_dias > 60 ||
    !digitosDoWhatsApp(config.whatsapp)
  ) {
    throw new ErroHttp(500, 'Configuração do servidor incompleta.')
  }

  const token = (deps.gerarToken ?? gerarToken)()
  const tokenHash = await hashDoToken(token)
  const url = urlDoCadastro(site, token)
  const expiraEm = calcularExpiracao(agora, config.convite_validade_dias)

  // 1. Cancela os links anteriores (e os lembretes deles). Se a criação falhar depois, não sobra link
  //    antigo válido: a Gabriela só precisa tentar de novo.
  const anteriores = await repo.cancelarConvitesAtivos(lead.id)
  const avisos = await cancelarLembretes(deps, anteriores)

  // 2. Cria o convite: só o hash vai para o banco.
  const criado = await repo.criarConvite({
    lead_id: lead.id,
    token_hash: tokenHash,
    tema_slug: pedido.tema_slug,
    tema_outro: pedido.tema_outro,
    encontros_total: pedido.encontros,
    valor_centavos: pedido.valor_centavos,
    forma_pagamento: pedido.forma_pagamento,
    pago_em: pedido.pago_em,
    observacao: pedido.observacao,
    expira_em: expiraEm.toISOString(),
    criado_por: admin.id,
  })

  // 3. Lead -> convite_enviado. Se falhar, desfaz o convite para não ficar um link válido que a tela não mostrou.
  try {
    await repo.atualizarStatusDoLead(lead.id, 'convite_enviado')
  } catch (e) {
    try {
      await repo.cancelarConvite(criado.id)
    } catch {
      console.error('convite-gerar: não foi possível desfazer o convite após falha no status')
    }
    throw e
  }

  // 4. Lembrete E4 (só se o lead informou e-mail). Falha aqui não desfaz nada.
  const lembrete = await agendarLembrete(deps, {
    lead,
    conviteId: criado.id,
    url,
    tema: tituloDoTemaDoConvite(pedido.tema_slug, pedido.tema_outro),
    agora,
    expiraEm,
    whatsappDaGabriela: digitosDoWhatsApp(config.whatsapp) ?? config.whatsapp,
  })
  if (lembrete.aviso) avisos.push(lembrete.aviso)

  const numero = digitosDoWhatsApp(lead.whatsapp)
  return {
    url,
    expira_em: expiraEm.toISOString(),
    whatsapp_url: numero
      ? montarUrlWhatsApp(numero, mensagemDoLinkDeCadastro(lead.nome, url))
      : null,
    convite_id: criado.id,
    lembrete: lembrete.situacao,
    avisos,
  }
}

async function cancelar(
  deps: DependenciasConvites,
  leadId: string,
): Promise<RespostaDeCancelar> {
  const repo = deps.repositorio
  const lead = await repo.buscarLead(leadId)
  if (!lead) throw new ErroHttp(404, 'Interessado não encontrado.')
  const cancelados = await repo.cancelarConvitesAtivos(lead.id)
  const avisos = await cancelarLembretes(deps, cancelados)
  // Sem link ativo, quem estava "convite enviado" volta a "em conversa" (o aluno ainda não se cadastrou).
  if (lead.status === 'convite_enviado') await repo.atualizarStatusDoLead(lead.id, 'em_conversa')
  return { cancelados: cancelados.length, avisos }
}

/** Trata uma requisição à função `convite-gerar`. Nunca lança. */
export async function tratarConviteGerar(
  req: Request,
  deps: DependenciasConvites,
): Promise<Response> {
  const cors = cabecalhosCors(req, deps.publicSiteUrl)
  try {
    if (req.method === 'OPTIONS') return responderOpcoes(req, deps.publicSiteUrl)
    if (req.method !== 'POST') return respostaJson({ erro: 'Método não permitido.' }, 405, cors)

    // Navegador de outro site: recusa antes de qualquer outra coisa.
    const origem = req.headers.get('Origin')
    if (origem !== null && !('Access-Control-Allow-Origin' in cors)) {
      return respostaJson({ erro: 'Origem não permitida.' }, 403, cors)
    }

    const site = origemDoSite(deps.publicSiteUrl)
    if (!site) throw new ErroHttp(500, 'Configuração do servidor incompleta.')

    // Só administradores: 401 sem sessão, 403 para aluno (ou usuário sem perfil).
    const acesso = exigirAdmin(await autenticar(req, deps.auth))
    if (!acesso.ok) return respostaJson({ erro: acesso.mensagem }, acesso.status, cors)

    const corpo = await lerCorpo(req)
    const agora = (deps.agora ?? (() => new Date()))()
    const validacao = validarPedido(corpo, hojeEmBrasilia(agora))
    if (!validacao.ok) {
      const primeira = Object.values(validacao.erros)[0] ?? 'Confira os dados informados.'
      return respostaJson({ erro: primeira, campos: validacao.erros }, 400, cors)
    }

    const pedido = validacao.pedido
    if (pedido.acao === 'cancelar') {
      return respostaJson(await cancelar(deps, pedido.lead_id), 200, cors)
    }
    return respostaJson(await gerar(deps, site, acesso.usuario, pedido, agora), 200, cors)
  } catch (e) {
    if (e instanceof ErroHttp) {
      return respostaJson({ erro: e.message, ...e.extras }, e.status, cors)
    }
    // Sem detalhes: o erro pode conter dados de pessoas ou do banco (e nunca o token).
    console.error('convite-gerar: erro inesperado', e instanceof Error ? e.name : '')
    return respostaJson(
      { erro: 'Não foi possível concluir agora. Tente novamente em instantes.' },
      500,
      cors,
    )
  }
}
