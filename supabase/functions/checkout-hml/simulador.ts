import { hashDoToken } from '../_shared/token-convite.ts'
import { derivarConvite } from './fila.ts'

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/
type Dependencias = {
  rpc(nome: string, args: Record<string,unknown>): Promise<unknown>
  catalogo(): Promise<unknown>
}
type Requisicao = { acao?: string; id?: string; centavos?: number; encontros?: number; origem?: unknown; estado?: string }

export async function simularHml(dados: Requisicao | null, deps: Dependencias, segredo: string) {
  const invalido = { estado:'invalido',status:400 }
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return invalido
  if (dados.acao === 'catalogo' && Object.keys(dados).length === 1) {
    return { estado:'catalogo',status:200,formatos:await deps.catalogo() }
  }
  if (typeof dados.id !== 'string' || !uuid.test(dados.id) ||
      typeof dados.centavos !== 'number' || !Number.isSafeInteger(dados.centavos) ||
      dados.centavos <= 0 || dados.centavos > 2147483647) return invalido
  if (dados.acao === 'cotar' && typeof dados.encontros === 'number' && [1,2,4].includes(dados.encontros)) {
    const ok = await deps.rpc('checkout_hml_cotar',{
      p_id:dados.id,p_encontros:dados.encontros,p_centavos:dados.centavos,p_origem:dados.origem ?? {},
    })
    return { estado:ok ? 'cotado' : 'cotacao_invalida',status:ok ? 200 : 409 }
  }
  const estadoPedido = dados.estado
  if (dados.acao === 'resultado' && estadoPedido && ['pendente','recusado','confirmado'].includes(estadoPedido)) {
    const estado = await deps.rpc('checkout_hml_confirmar',{
      p_id:dados.id,p_centavos:dados.centavos,p_estado:estadoPedido,
      p_hash:await hashDoToken(await derivarConvite(dados.id,segredo)),
    })
    return { estado,status:estado === 'invalido' || estado === 'revisao' ? 409 : 200 }
  }
  return invalido
}
