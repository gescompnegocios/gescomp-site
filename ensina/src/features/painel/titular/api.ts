/** API real dos pedidos do titular no painel: leitura sob a RLS (só admin) e mudança de status pela função do banco. */
import { ordenarPedidos, STATUS_DO_PEDIDO, type PedidoDoTitular, type StatusDoPedido } from './prazo.ts'

type Resposta = { data: unknown; error: { message: string; code?: string } | null }
export interface ConsultaDePedidos extends PromiseLike<Resposta> {
  select(colunas: string): ConsultaDePedidos
  order(coluna: string, opcoes: { ascending: boolean }): ConsultaDePedidos
}
export interface ClienteDePedidos {
  from(tabela: string): ConsultaDePedidos
  rpc(funcao: string, args: object): PromiseLike<Resposta>
}

export const COLUNAS_DOS_PEDIDOS = 'id,protocolo,nome,email,tipo,descricao,status,criado_em,prazo_em,respondido_em'

export class ErroApiPedidos extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ErroApiPedidos'
  }
}

const SEM_CONEXAO = 'Sem conexão com o servidor. Tente novamente.'
const SEM_PERMISSAO = 'Sem permissão. Saia e entre de novo no painel.'
const GERAL = 'Não foi possível concluir agora. Tente novamente.'

async function executar(op: () => PromiseLike<Resposta>): Promise<unknown> {
  let r: Resposta
  try {
    r = await op()
  } catch {
    throw new ErroApiPedidos(SEM_CONEXAO)
  }
  if (r.error) {
    throw new ErroApiPedidos(r.error.code === '42501' || /permission|policy|jwt/i.test(r.error.message) ? SEM_PERMISSAO : GERAL)
  }
  return r.data
}

const texto = (v: unknown) => (typeof v === 'string' ? v : '')

function normalizar(l: unknown): PedidoDoTitular | null {
  if (!l || typeof l !== 'object') return null
  const r = l as Record<string, unknown>
  const status = STATUS_DO_PEDIDO.find((s) => s === r.status)
  if (!texto(r.id) || !status || !texto(r.prazo_em)) return null
  return {
    id: texto(r.id),
    protocolo: texto(r.protocolo),
    nome: texto(r.nome),
    email: texto(r.email),
    tipo: texto(r.tipo),
    descricao: texto(r.descricao) || null,
    status,
    criado_em: texto(r.criado_em),
    prazo_em: texto(r.prazo_em),
    respondido_em: texto(r.respondido_em) || null,
  }
}

export function criarApiPedidos(cliente: ClienteDePedidos) {
  return {
    async listar(): Promise<PedidoDoTitular[]> {
      const dados = await executar(() => cliente.from('pedidos_titular').select(COLUNAS_DOS_PEDIDOS).order('prazo_em', { ascending: true }))
      return ordenarPedidos((Array.isArray(dados) ? dados : []).map(normalizar).filter((p): p is PedidoDoTitular => !!p))
    },
    /** Muda o status (e registra a ação do administrador no mesmo passo, no banco). */
    async mudarStatus(id: string, status: StatusDoPedido): Promise<void> {
      const resposta = await executar(() => cliente.rpc('responder_pedido_titular', { p_id: id, p_status: status }))
      if (resposta !== 'ok') throw new ErroApiPedidos('Pedido não encontrado. Atualize a lista.')
    },
  }
}

export type ApiPedidos = ReturnType<typeof criarApiPedidos>
