/**
 * Lógica da Edge Function `notificar` (sem `Deno.*`): CORS, JWT, permissões, montagem dos
 * e-mails E5, E6, E7, E9 e E10 e envio. O `index.ts` só liga isto ao ambiente do Deno.
 *
 * Pedido: POST { tipo, id }
 *   encontro_confirmado  (id do encontro)   -> E5 ao aluno (+ E7 à Gabriela se o aluno agendou)
 *   encontro_remarcado   (id do encontro)   -> E6 ao aluno
 *   material_disponivel  (id do material)   -> E9 ao aluno
 *   nova_contratacao     (id da contratação)-> E10 ao aluno
 *
 * O e-mail é um aviso: se o Resend falhar, a resposta é 200 com `ok: false` e o erro fica em
 * `emails_log`. A ação que disparou o aviso (agendar, remarcar, enviar material) não é desfeita.
 */
import { lerCorpoLimitado } from '../_shared/corpo.ts'
import { autenticar } from '../_shared/auth.ts'
import type { DependenciasAuth } from '../_shared/auth.ts'
import { carregarIdentidadeLegal } from '../_shared/identidade.ts'
import type { IdentidadeLegal } from '../_shared/identidade.ts'
import { cabecalhosCors, origemDoSite, respostaJson, responderOpcoes } from '../_shared/cors.ts'
import {
  emailEncontroAgendadoPeloAluno,
  emailEncontroConfirmado,
  emailEncontroRemarcado,
  emailMaterialDisponivel,
  emailNovaContratacao,
} from '../_shared/emails/index.ts'
import type { EmailComAnexos, EmailRenderizado } from '../_shared/emails/index.ts'
import { enviarEmail } from '../_shared/resend.ts'
import type { DependenciasResend, EntradaEmail } from '../_shared/resend.ts'
import { urlSegura } from '../_shared/texto.ts'
import { alunoPodeTentar, ehTipoValido, verificarPermissao } from './permissoes.ts'
import type { TipoDeNotificacao } from './permissoes.ts'
import type {
  AlunoDados,
  ConfigDados,
  ContratacaoDados,
  EncontroDados,
  Repositorio,
} from './repositorio.ts'

export interface DependenciasNotificar {
  /** Variável PUBLIC_SITE_URL. */
  publicSiteUrl: string | undefined
  auth: DependenciasAuth
  repositorio: Repositorio
  resend: DependenciasResend
  consultarIdentidadeLegal?: () => PromiseLike<unknown>
  agora?: () => Date
}

export interface ResultadoDoModelo {
  modelo: string
  enviado: boolean
  erro?: string
}

const TAMANHO_MAXIMO_DO_PEDIDO = 2000
const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

class ErroHttp extends Error {
  status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.name = 'ErroHttp'
    this.status = status
  }
}

function linkOuNulo(valor: string | null | undefined): string | null {
  if (!valor) return null
  try {
    return urlSegura(valor)
  } catch {
    return null
  }
}

function linkWhatsapp(digitos: string): string {
  if (!/^\d{10,15}$/.test(digitos)) throw new ErroHttp(500, 'Configuração do WhatsApp incompleta.')
  return `https://wa.me/${digitos}`
}

async function lerPedido(req: Request): Promise<{ tipo: TipoDeNotificacao; id: string }> {
  const bruto = await lerCorpoLimitado(req, TAMANHO_MAXIMO_DO_PEDIDO)
  if (bruto === null) throw new ErroHttp(400, 'Pedido grande demais.')
  let json: unknown
  try {
    json = JSON.parse(bruto)
  } catch {
    throw new ErroHttp(400, 'Pedido inválido.')
  }
  if (!json || typeof json !== 'object' || Array.isArray(json))
    throw new ErroHttp(400, 'Pedido inválido.')
  const { tipo, id } = json as Record<string, unknown>
  if (!ehTipoValido(tipo)) throw new ErroHttp(400, 'Tipo de aviso desconhecido.')
  if (typeof id !== 'string' || !REGEX_UUID.test(id))
    throw new ErroHttp(400, 'Identificador inválido.')
  return { tipo, id }
}

interface Contexto {
  deps: DependenciasNotificar
  site: string
  whats: string
  config: ConfigDados
  identidade?: IdentidadeLegal
}

interface Aviso {
  modelo: string
  entrada: Omit<EntradaEmail, 'assunto' | 'html' | 'texto' | 'anexos'>
  /** Monta o e-mail. Pode lançar (variável faltando); o erro vira falha registrada. */
  montar: () => EmailRenderizado | EmailComAnexos
}

function avisoDoEncontro(
  c: Contexto,
  encontro: EncontroDados,
  contratacao: ContratacaoDados,
  aluno: AlunoDados,
  remarcado: boolean,
): Aviso[] {
  const tema = contratacao.tema ?? ''
  const link = linkOuNulo(encontro.link_reuniao) ?? linkOuNulo(c.config.zoom_link_padrao)
  const comuns = {
    id_encontro: encontro.id,
    inicio: encontro.inicio,
    fim: encontro.fim,
    remarcacoes: encontro.remarcacoes,
    tema,
    numero: encontro.numero,
    encontros_total: contratacao.encontros_total,
    link_reuniao: link,
    url_area_aluno: `${c.site}/aluno`,
    link_whatsapp: c.whats,
    identidade: c.identidade,
  }
  const base = { para: aluno.email, refTabela: 'encontros', refId: encontro.id }
  if (remarcado) {
    return [
      {
        modelo: 'E6',
        entrada: { ...base, tipo: 'encontro_remarcado' },
        montar: () =>
          emailEncontroRemarcado({ ...comuns, inicio_anterior: encontro.inicio_anterior }),
      },
    ]
  }
  const avisos: Aviso[] = [
    {
      modelo: 'E5',
      entrada: { ...base, tipo: 'encontro_confirmado' },
      montar: () => emailEncontroConfirmado({ ...comuns, gerado_em: encontro.criado_em }),
    },
  ]
  if (encontro.criado_por === 'aluno') {
    avisos.push({
      modelo: 'E7',
      entrada: {
        para: c.config.email_avisos,
        tipo: 'encontro_agendado_aluno',
        refTabela: 'encontros',
        refId: encontro.id,
      },
      montar: () =>
        emailEncontroAgendadoPeloAluno({
          nome: aluno.nome,
          tema,
          inicio: encontro.inicio,
          numero: encontro.numero,
          encontros_total: contratacao.encontros_total,
          url_agenda: `${c.site}/painel/agenda`,
          link_whatsapp: c.whats,
          identidade: c.identidade,
        }),
    })
  }
  return avisos
}

async function enviarAvisos(
  c: Contexto,
  avisos: Aviso[],
  enviadosAntes: readonly boolean[] | undefined,
): Promise<ResultadoDoModelo[]> {
  const resultados: ResultadoDoModelo[] = []
  for (const [indice, aviso] of avisos.entries()) {
    if (enviadosAntes?.[indice]) {
      resultados.push({ modelo: aviso.modelo, enviado: true })
      continue
    }
    let email: EmailRenderizado | EmailComAnexos
    try {
      email = aviso.montar()
    } catch {
      // Dados incompletos: registra a falha (sem texto do erro, que poderia ter dado de pessoa).
      try {
        await c.deps.repositorio.registrarLog({
          tipo: aviso.entrada.tipo,
          para: aviso.entrada.para,
          assunto: null,
          resend_id: null,
          status: 'falhou',
          erro: `Modelo ${aviso.modelo}: dados incompletos para montar o e-mail.`,
          ref_tabela: aviso.entrada.refTabela ?? null,
          ref_id: aviso.entrada.refId ?? null,
        })
      } catch {
        // sem log: segue
      }
      resultados.push({
        modelo: aviso.modelo,
        enviado: false,
        erro: 'Dados incompletos para montar o e-mail.',
      })
      continue
    }
    const anexos = 'anexos' in email ? email.anexos : undefined
    const { tipo, refId } = aviso.entrada
    const chaveIdempotencia = enviadosAntes && refId ? `${tipo}/${refId}` : undefined
    const resultado = await enviarEmail(c.deps.resend, {
      ...aviso.entrada,
      ...(chaveIdempotencia ? { chaveIdempotencia } : {}),
      assunto: email.assunto,
      html: email.html,
      texto: email.texto,
      ...(anexos ? { anexos } : {}),
    })
    resultados.push(
      resultado.ok
        ? { modelo: aviso.modelo, enviado: true }
        : { modelo: aviso.modelo, enviado: false, erro: 'Não foi possível enviar o e-mail agora.' },
    )
  }
  return resultados
}

async function montarAvisos(
  c: Contexto,
  pedido: { tipo: TipoDeNotificacao; id: string },
  encontro: EncontroDados | null,
): Promise<Aviso[]> {
  const repo = c.deps.repositorio
  switch (pedido.tipo) {
    case 'encontro_confirmado':
    case 'encontro_remarcado': {
      if (!encontro) throw new ErroHttp(404, 'Encontro não encontrado.')
      if (encontro.status !== 'agendado') throw new ErroHttp(409, 'O encontro não está agendado.')
      const [contratacao, aluno] = await Promise.all([
        repo.buscarContratacao(encontro.contratacao_id),
        repo.buscarAluno(encontro.aluno_id),
      ])
      if (!contratacao || !aluno) throw new ErroHttp(404, 'Dados do encontro não encontrados.')
      return avisoDoEncontro(c, encontro, contratacao, aluno, pedido.tipo === 'encontro_remarcado')
    }
    case 'material_disponivel': {
      const material = await repo.buscarMaterial(pedido.id)
      if (!material) throw new ErroHttp(404, 'Material não encontrado.')
      const contratacao = await repo.buscarContratacao(material.contratacao_id)
      const aluno = contratacao ? await repo.buscarAluno(contratacao.aluno_id) : null
      if (!contratacao || !aluno) throw new ErroHttp(404, 'Dados do material não encontrados.')
      return [
        {
          modelo: 'E9',
          entrada: {
            para: aluno.email,
            tipo: 'material_disponivel',
            refTabela: 'materiais',
            refId: material.id,
          },
          montar: () =>
            emailMaterialDisponivel({
              tema: contratacao.tema ?? '',
              titulo_material: material.titulo,
              url_materiais: `${c.site}/aluno/materiais`,
              link_whatsapp: c.whats,
              identidade: c.identidade,
            }),
        },
      ]
    }
    case 'nova_contratacao': {
      const contratacao = await repo.buscarContratacao(pedido.id)
      const aluno = contratacao ? await repo.buscarAluno(contratacao.aluno_id) : null
      if (!contratacao || !aluno) throw new ErroHttp(404, 'Contratação não encontrada.')
      return [
        {
          modelo: 'E10',
          entrada: {
            para: aluno.email,
            tipo: 'nova_contratacao',
            refTabela: 'contratacoes',
            refId: contratacao.id,
          },
          montar: () =>
            emailNovaContratacao({
              tema: contratacao.tema ?? '',
              formato: contratacao.formato,
              url_login: `${c.site}/entrar`,
              link_whatsapp: c.whats,
              identidade: c.identidade,
            }),
        },
      ]
    }
  }
}

/** Trata uma requisição à função `notificar`. Nunca lança. */
export async function tratarNotificar(
  req: Request,
  deps: DependenciasNotificar,
): Promise<Response> {
  const cors = cabecalhosCors(req, deps.publicSiteUrl)
  try {
    if (req.method === 'OPTIONS') return responderOpcoes(req, deps.publicSiteUrl)
    if (req.method !== 'POST') return respostaJson({ erro: 'Método não permitido.' }, 405, cors)

    const autenticacao = await autenticar(req, deps.auth)
    if (!autenticacao.ok)
      return respostaJson({ erro: autenticacao.mensagem }, autenticacao.status, cors)
    const usuario = autenticacao.usuario
    const pedido = await lerPedido(req)
    const agora = (deps.agora ?? (() => new Date()))()
    const repo = deps.repositorio

    // Aluno: só pode tentar `encontro_confirmado`; confere o encontro antes de qualquer outra coisa.
    if (usuario.papel !== 'admin' && !alunoPodeTentar(pedido.tipo)) {
      return respostaJson({ erro: 'Você não tem permissão para esta ação.' }, 403, cors)
    }
    const precisaDoEncontro =
      pedido.tipo === 'encontro_confirmado' || pedido.tipo === 'encontro_remarcado'
    const encontro = precisaDoEncontro ? await repo.buscarEncontro(pedido.id) : null

    const permissao = verificarPermissao({ usuario, tipo: pedido.tipo, encontro, agora })
    if (!permissao.ok) return respostaJson({ erro: permissao.mensagem }, permissao.status, cors)

    const site = origemDoSite(deps.publicSiteUrl)
    const config = await repo.buscarConfig()
    if (!site || !config) throw new ErroHttp(500, 'Configuração do servidor incompleta.')
    const identidade = await carregarIdentidadeLegal(deps.consultarIdentidadeLegal)
    const contexto: Contexto = { deps, site, whats: linkWhatsapp(config.whatsapp), config, identidade }

    const avisos = await montarAvisos(contexto, pedido, encontro)
    // Verifica cada destinatário para permitir a recuperação de um envio parcial.
    const novaContratacao = pedido.tipo === 'nova_contratacao'
    const enviadosAntes =
      usuario.papel === 'aluno' || novaContratacao
        ? await Promise.all(avisos.map((aviso) => repo.jaEnviado(aviso.entrada.tipo, pedido.id)))
        : undefined
    if (enviadosAntes?.length && enviadosAntes.every(Boolean)) {
      const erro = novaContratacao
        ? 'O aviso desta contratação já foi enviado.'
        : 'A confirmação deste encontro já foi enviada.'
      return respostaJson({ erro }, 409, cors)
    }

    const resultados = await enviarAvisos(contexto, avisos, enviadosAntes)
    return respostaJson({ ok: resultados.every((r) => r.enviado), resultados }, 200, cors)
  } catch (e) {
    if (e instanceof ErroHttp) return respostaJson({ erro: e.message }, e.status, cors)
    console.error('notificar: erro inesperado', e instanceof Error ? e.name : '')
    return respostaJson({ erro: 'Não foi possível enviar o aviso agora.' }, 500, cors)
  }
}
