/**
 * Lógica da Edge Function `funil-enviar` (sem `Deno.*`): CORS, honeypot, validação, limite por IP,
 * qualificação e pontuação NO SERVIDOR, deduplicação por WhatsApp (30 dias), gravação do lead
 * (`novo` ou `nao_qualificado`), aviso E3 e resposta `{ qualificado, codigo, whatsapp_url }`.
 * O `index.ts` só liga isto ao ambiente do Deno. Tudo o que vem de fora entra por `deps`.
 *
 * Função anônima (sem JWT): a proteção é a validação, o limite de 5 envios por hash de IP por
 * hora, o campo isca e o CORS restrito a `PUBLIC_SITE_URL`. O IP nunca é guardado: só o HMAC-SHA256
 * dele com `IP_HASH_SALT`.
 */
import { lerCorpoLimitado } from '../_shared/corpo.ts'
import { cabecalhosCors, origemDoSite, respostaJson, responderOpcoes } from '../_shared/cors.ts'
import { dataHora } from '../_shared/datas.ts'
import { emailNovoInteressado } from '../_shared/emails/index.ts'
import { enviarEmail } from '../_shared/resend.ts'
import { carregarIdentidadeLegal } from '../_shared/identidade.ts'
import { consentimentosAceitos } from '../_shared/versoes-legais.ts'
import type { DependenciasResend } from '../_shared/resend.ts'
import {
  calcularPontuacao,
  estaQualificado,
  gerarCodigo,
  montarMensagemWhatsApp,
  montarUrlWhatsApp,
  rotuloDoCrc,
  rotuloDoInvestimento,
  rotuloDoPerfil,
  rotuloDoQuando,
  TEMA_OUTRO,
  tituloDoTema,
} from './regras.ts'
import { ErroCodigoDuplicado } from './tipos.ts'
import type { CamposDoLead, ConfigDoFunil, RepositorioFunil } from './tipos.ts'
import { LIMITES, validarPedido } from './validacao.ts'
import type { DadosDoFunil } from './validacao.ts'

export const LIMITE_DE_ENVIOS_POR_HORA = 5
export const JANELA_DO_LIMITE_MS = 60 * 60 * 1000
export const JANELA_DA_DEDUPLICACAO_MS = 30 * 24 * 60 * 60 * 1000
/** Campo isca escondido no formulário: pessoas não o veem nem o preenchem; robôs costumam preencher. */
export const CAMPO_ISCA = 'site_empresa'
const TENTATIVAS_DE_CODIGO = 8
const LIMITE_DAS_OBSERVACOES = 4000

export interface DependenciasFunil {
  /** Variável PUBLIC_SITE_URL. */
  publicSiteUrl: string | undefined
  /** Variável IP_HASH_SALT (segredo). Sem ela a função recusa gravar (nunca guarda IP puro). */
  ipHashSalt: string | undefined
  repositorio: RepositorioFunil
  resend: DependenciasResend
  configPublica?: () => PromiseLike<unknown>
  agora?: () => Date
  /** Sorteio do código (troque nos testes). */
  gerarCodigo?: () => string
}

export interface RespostaDoFunil {
  qualificado: boolean
  codigo: string
  whatsapp_url: string | null
}

class ErroHttp extends Error {
  status: number
  extras: Record<string, unknown>
  headers: Record<string, string>
  constructor(
    status: number,
    mensagem: string,
    extras: Record<string, unknown> = {},
    headers: Record<string, string> = {},
  ) {
    super(mensagem)
    this.name = 'ErroHttp'
    this.status = status
    this.extras = extras
    this.headers = headers
  }
}

/** HMAC-SHA256 (hex) do IP com o salt. O IP puro nunca sai desta função. */
export async function hashDoIp(ip: string, salt: string): Promise<string> {
  const codificador = new TextEncoder()
  const chave = await crypto.subtle.importKey(
    'raw',
    codificador.encode(salt),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const assinatura = await crypto.subtle.sign('HMAC', chave, codificador.encode(ip))
  return Array.from(new Uint8Array(assinatura), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** IP de quem chamou, como informado pela borda (Supabase/Cloudflare). Vazio se não houver. */
export function ipDaRequisicao(req: Request): string {
  // `cf-connecting-ip` é escrito pela borda e o cliente não consegue forjar; o primeiro item de
  // `x-forwarded-for` vem do cliente quando não há essa borda, por isso fica em segundo lugar.
  const encaminhado = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return (
    req.headers.get('cf-connecting-ip')?.trim() ||
    encaminhado ||
    req.headers.get('x-real-ip') ||
    ''
  ).slice(0, 64)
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

function camposDoLead(
  d: DadosDoFunil,
  qualificado: boolean,
  pontuacao: number,
  ipHash: string,
  agora: Date,
  utm: Record<string, string>,
): CamposDoLead {
  return {
    nome: d.nome,
    whatsapp: d.whatsapp,
    email: d.email,
    cidade: d.cidade,
    uf: d.uf,
    perfil: rotuloDoPerfil(d.perfil),
    crc_situacao: rotuloDoCrc(d.crc_situacao),
    tema_slug: d.tema_id === TEMA_OUTRO ? null : d.tema_id,
    tema_outro: d.tema_id === TEMA_OUTRO ? d.tema_outro : null,
    dificuldade: d.dificuldade,
    quando: rotuloDoQuando(d.quando),
    investimento: rotuloDoInvestimento(d.investimento),
    qualificado,
    pontuacao,
    utm,
    aceite_privacidade_em: agora.toISOString(),
    ip_hash: ipHash,
  }
}

/** E3 para a Gabriela. Nunca lança nem atrasa a resposta além do tempo limite curto. */
async function avisarNovoInteressado(
  deps: DependenciasFunil,
  site: string,
  config: ConfigDoFunil,
  dados: DadosDoFunil,
  leadId: string,
  codigo: string,
): Promise<void> {
  try {
    const identidade = await carregarIdentidadeLegal(deps.configPublica)
    const email = emailNovoInteressado({
      nome: dados.nome,
      tema: tituloDoTema(dados),
      codigo,
      perfil: rotuloDoPerfil(dados.perfil),
      quando: rotuloDoQuando(dados.quando),
      dificuldade: dados.dificuldade,
      url_interessado: `${site}/painel/interessados`,
      link_whatsapp_lead: `https://wa.me/${dados.whatsapp}`,
      link_whatsapp: `https://wa.me/${[config.whatsapp_interno, config.whatsapp].find((n) => n && /^\d{10,15}$/.test(n)) ?? dados.whatsapp}`,
      identidade,
    })
    await enviarEmail(
      { ...deps.resend, tempoLimiteMs: deps.resend.tempoLimiteMs ?? 5000 },
      {
        tipo: 'novo_interessado',
        para: config.email_avisos,
        assunto: email.assunto,
        html: email.html,
        texto: email.texto,
        refTabela: 'leads',
        refId: leadId,
      },
    )
  } catch {
    // O aviso é um extra: falha aqui (modelo, rede, log) não pode perder o lead já gravado.
  }
}

async function criarComCodigoUnico(
  repo: RepositorioFunil,
  lead: CamposDoLead & { status: 'novo' | 'nao_qualificado' },
  sortear: () => string,
) {
  for (let i = 0; i < TENTATIVAS_DE_CODIGO; i++) {
    try {
      return await repo.criarLead(lead, sortear())
    } catch (e) {
      if (!(e instanceof ErroCodigoDuplicado)) throw e
    }
  }
  throw new Error('Não foi possível gerar um código único.')
}

function montarResposta(
  qualificado: boolean,
  codigo: string,
  dados: DadosDoFunil,
  config: ConfigDoFunil,
): RespostaDoFunil {
  if (!qualificado || !config.whatsapp || !/^\d{10,15}$/.test(config.whatsapp)) {
    return { qualificado, codigo, whatsapp_url: null }
  }
  const mensagem = montarMensagemWhatsApp({
    nome: dados.nome,
    codigo,
    tema: tituloDoTema(dados),
    perfilId: dados.perfil,
  })
  return { qualificado: true, codigo, whatsapp_url: montarUrlWhatsApp(config.whatsapp, mensagem) }
}

/** Trata uma requisição à função `funil-enviar`. Nunca lança. */
export async function tratarFunilEnviar(req: Request, deps: DependenciasFunil): Promise<Response> {
  const cors = cabecalhosCors(req, deps.publicSiteUrl)
  try {
    if (req.method === 'OPTIONS') return responderOpcoes(req, deps.publicSiteUrl)
    if (req.method !== 'POST') return respostaJson({ erro: 'Método não permitido.' }, 405, cors)

    // Navegador de outro site: recusa. (Chamadas sem Origin, de servidor, seguem e são limitadas por IP.)
    const origem = req.headers.get('Origin')
    if (origem !== null && !('Access-Control-Allow-Origin' in cors)) {
      return respostaJson({ erro: 'Origem não permitida.' }, 403, cors)
    }

    const site = origemDoSite(deps.publicSiteUrl)
    if (!site || !deps.ipHashSalt) throw new ErroHttp(500, 'Configuração do servidor incompleta.')

    const corpo = await lerCorpo(req)
    const agora = (deps.agora ?? (() => new Date()))()
    const repo = deps.repositorio

    // Honeypot: robô preencheu o campo escondido. Responde como se tivesse dado certo e não grava nada.
    if (corpo && typeof corpo === 'object' && !Array.isArray(corpo)) {
      const isca = (corpo as Record<string, unknown>)[CAMPO_ISCA]
      if (typeof isca === 'string' && isca.trim() !== '') {
        const falso: RespostaDoFunil = {
          qualificado: false,
          codigo: gerarCodigo(),
          whatsapp_url: null,
        }
        return respostaJson(falso, 200, cors)
      }
    }

    const validacao = validarPedido(corpo)
    if (!validacao.ok) {
      const primeira = Object.values(validacao.erros)[0] ?? 'Confira os dados informados.'
      return respostaJson({ erro: primeira, campos: validacao.erros }, 400, cors)
    }
    const dados = validacao.dados

    // Limite: 5 envios por hash de IP por hora.
    const ipHash = await hashDoIp(ipDaRequisicao(req) || 'sem-ip', deps.ipHashSalt)
    const desdeLimite = new Date(agora.getTime() - JANELA_DO_LIMITE_MS).toISOString()
    const recentes = await repo.contarEnviosDoIp(ipHash, desdeLimite)
    if (recentes >= LIMITE_DE_ENVIOS_POR_HORA) {
      throw new ErroHttp(
        429,
        'Recebemos muitos envios deste aparelho em pouco tempo. Aguarde um pouco e tente de novo.',
        {},
        { 'Retry-After': '3600' },
      )
    }

    const config = await repo.buscarConfig()
    if (!config) {
      throw new ErroHttp(500, 'Configuração do servidor incompleta.')
    }

    // Qualificação e pontuação: sempre calculadas aqui, nunca vindas do navegador.
    const qualificado = estaQualificado(dados)
    const pontuacao = calcularPontuacao(dados)

    const desdeDedupe = new Date(agora.getTime() - JANELA_DA_DEDUPLICACAO_MS).toISOString()
    const existente = await repo.buscarFichaParaAtualizar(dados.whatsapp, desdeDedupe)

    if (existente) {
      // Mesmo WhatsApp nos últimos 30 dias: atualiza a ficha e registra o novo envio em observacoes.
      // O WhatsApp não é segredo: quem o conhece não pode trocar o e-mail da ficha (o link de cadastro
      // e o lembrete seguem para ele). O outro e-mail só é avisado em observacoes, para a Gabriela decidir.
      const trocaDeEmail = !!existente.email && existente.email !== dados.email
      const linhaNova = `${dataHora(agora)} · Novo envio do funil (${
        qualificado ? 'qualificado' : 'não qualificado'
      }, pontuação ${pontuacao}).${
        trocaDeEmail ? ' Informou outro e-mail; o da ficha foi mantido.' : ''
      }`
      const observacoes = [existente.observacoes, linhaNova]
        .filter(Boolean)
        .join('\n')
        .slice(-LIMITE_DAS_OBSERVACOES)
      // A origem da primeira visita é mantida; só preenche se a ficha não tinha nenhuma.
      const utm = Object.keys(existente.utm).length > 0 ? existente.utm : dados.utm
      await repo.atualizarLead(existente.id, {
        ...camposDoLead(
          trocaDeEmail ? { ...dados, email: existente.email as string } : dados,
          qualificado,
          pontuacao,
          ipHash,
          agora,
          utm,
        ),
        // Ficha ainda "novo" acompanha o novo resultado; em conversa ou com convite não muda.
        ...(existente.status === 'novo'
          ? { status: qualificado ? ('novo' as const) : ('nao_qualificado' as const) }
          : {}),
        observacoes,
      })
      await repo.registrarConsentimentos(existente.id, consentimentosAceitos(['privacidade', 'maior_de_idade']))
      return respostaJson(montarResposta(qualificado, existente.codigo, dados, config), 200, cors)
    }

    const criado = await criarComCodigoUnico(
      repo,
      {
        ...camposDoLead(dados, qualificado, pontuacao, ipHash, agora, dados.utm),
        status: qualificado ? 'novo' : 'nao_qualificado',
      },
      deps.gerarCodigo ?? (() => gerarCodigo()),
    )
    // Falha aqui devolve erro (500): o lead já gravado é completado no reenvio (cai na ficha existente).
    await repo.registrarConsentimentos(criado.id, consentimentosAceitos(['privacidade', 'maior_de_idade']))

    if (qualificado && config.aviso_novo_lead) {
      await avisarNovoInteressado(deps, site, config, dados, criado.id, criado.codigo)
    }
    return respostaJson(montarResposta(qualificado, criado.codigo, dados, config), 200, cors)
  } catch (e) {
    if (e instanceof ErroHttp) {
      return respostaJson({ erro: e.message, ...e.extras }, e.status, { ...cors, ...e.headers })
    }
    // Sem detalhes: o erro pode conter dados de pessoas ou do banco.
    console.error('funil-enviar: erro inesperado', e instanceof Error ? e.name : '')
    return respostaJson(
      { erro: 'Não foi possível enviar suas respostas agora. Tente novamente em instantes.' },
      500,
      cors,
    )
  }
}
