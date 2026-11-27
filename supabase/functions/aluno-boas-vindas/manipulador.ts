import { autenticar, exigirAdmin, type DependenciasAuth } from '../_shared/auth.ts'
import { cabecalhosCors, origemDoSite, responderOpcoes, respostaJson } from '../_shared/cors.ts'
import { dataCivil } from '../_shared/datas.ts'
import { emailBoasVindas } from '../_shared/emails/modelos-aluno.ts'
import { enviarEmail, type DependenciasResend } from '../_shared/resend.ts'
import { lerIdentidadeLegal, type IdentidadeLegal } from '../_shared/identidade.ts'
import { primeiroNome } from '../_shared/texto.ts'

export interface DadosBoasVindas {
  nome: string
  email: string
  ativo: boolean
  contratoId: string
  tema: string
  encontros: number
  prazo: string
  whatsapp: string
}
export interface DependenciasBoasVindas {
  publicSiteUrl: string | undefined
  auth: DependenciasAuth
  buscar(id: string): Promise<DadosBoasVindas | null>
  configPublica?(): Promise<unknown>
  resend: DependenciasResend
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export async function tratarBoasVindas(
  req: Request,
  deps: DependenciasBoasVindas,
): Promise<Response> {
  const cors = cabecalhosCors(req, deps.publicSiteUrl)
  const erro = (status: number) =>
    respostaJson({ erro: 'Não foi possível enviar as boas-vindas.' }, status, cors)
  try {
    if (req.method === 'OPTIONS') return responderOpcoes(req, deps.publicSiteUrl)
    if (req.method !== 'POST') return erro(405)
    const auth = exigirAdmin(await autenticar(req, deps.auth))
    if (!auth.ok) return erro(auth.status)
    const corpo = await req.text()
    if (corpo.length > 2000) return erro(400)
    let pedido: unknown
    try {
      pedido = JSON.parse(corpo)
    } catch {
      return erro(400)
    }
    if (!pedido || typeof pedido !== 'object' || Array.isArray(pedido)) return erro(400)
    const { aluno_id, tentativa_id } = pedido as Record<string, unknown>
    if (
      typeof aluno_id !== 'string' ||
      !uuid.test(aluno_id) ||
      typeof tentativa_id !== 'string' ||
      !uuid.test(tentativa_id)
    )
      return erro(400)
    const dados = await deps.buscar(aluno_id)
    if (!dados || !dados.ativo) return erro(404)
    const site = origemDoSite(deps.publicSiteUrl)
    if (!site || !/^\d{10,15}$/.test(dados.whatsapp)) return erro(500)
    let identidade: IdentidadeLegal | undefined
    try {
      identidade = deps.configPublica ? lerIdentidadeLegal(await deps.configPublica()) ?? undefined : undefined
    } catch {
      identidade = undefined
    }
    const email = emailBoasVindas({
      primeiro_nome: primeiroNome(dados.nome),
      tema: dados.tema,
      formato: `${dados.encontros} ${dados.encontros === 1 ? 'encontro' : 'encontros'}`,
      encontros_total: dados.encontros,
      url_login: `${site}/entrar`,
      email: dados.email,
      prazo_agendamento: dataCivil(dados.prazo),
      link_whatsapp: `https://wa.me/${dados.whatsapp}`,
      url_regras: `${site}/regras`,
      identidade,
    })
    const resultado = await enviarEmail(deps.resend, {
      tipo: 'boas_vindas',
      para: dados.email,
      assunto: email.assunto,
      html: email.html,
      texto: email.texto,
      refTabela: 'contratacoes',
      refId: dados.contratoId,
      chaveIdempotencia: `boas_vindas_manual/${aluno_id.toLowerCase()}/${tentativa_id.toLowerCase()}`,
    })
    return resultado.ok ? respostaJson({ ok: true }, 200, cors) : erro(502)
  } catch {
    return erro(500)
  }
}
