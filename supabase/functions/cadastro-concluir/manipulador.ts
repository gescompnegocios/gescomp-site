import { lerCorpoLimitado } from '../_shared/corpo.ts'
import { cabecalhosCors, origemDoSite, responderOpcoes, respostaJson } from '../_shared/cors.ts'
import { validarDados, type DadosCadastro } from './validacao.ts'
import type { Resultado } from './cadastro.ts'
export interface DependenciasHttp {
  publicSiteUrl: string | undefined
  permitir?(req: Request): Promise<boolean>
  /** Relógio (só os testes trocam). */
  agora?(): Date
  processar(
    dados: DadosCadastro,
  ): Promise<{ estado: Resultado | 'email_existente'; emailEnviado: boolean }>
}
export async function tratarCadastro(req: Request, deps: DependenciasHttp): Promise<Response> {
  const cors = cabecalhosCors(req, deps.publicSiteUrl)
  if (req.method === 'OPTIONS') return responderOpcoes(req, deps.publicSiteUrl)
  if (req.method !== 'POST') return respostaJson({ erro: 'Método não permitido.' }, 405, cors)
  if (req.headers.has('Origin') && !('Access-Control-Allow-Origin' in cors))
    return respostaJson({ erro: 'Origem não permitida.' }, 403, cors)
  if (!origemDoSite(deps.publicSiteUrl))
    return respostaJson({ erro: 'Serviço indisponível.' }, 500, cors)
  if (!(req.headers.get('Content-Type') ?? '').toLowerCase().includes('application/json'))
    return respostaJson({ erro: 'Formato inválido.' }, 415, cors)
  try {
    if (deps.permitir && !(await deps.permitir(req)))
      return respostaJson({ erro: 'Muitas tentativas. Tente novamente mais tarde.' }, 429, cors)
    const texto = await lerCorpoLimitado(req, 10000)
    if (texto === null)
      return respostaJson({ erro: 'Pedido muito grande.' }, 413, cors)
    let corpo: unknown
    try {
      corpo = JSON.parse(texto)
    } catch {
      return respostaJson({ erro: 'Pedido inválido.' }, 400, cors)
    }
    const validacao = validarDados(corpo, deps.agora?.())
    if (!validacao.ok) {
      return respostaJson({ erro: validacao.erro ?? 'Confira os dados do cadastro.' }, 400, cors)
    }
    const resultado = await deps.processar(validacao.dados)
    return respostaJson(resultado, 200, cors)
  } catch {
    return respostaJson({ erro: 'Não foi possível concluir o cadastro agora.' }, 500, cors)
  }
}
