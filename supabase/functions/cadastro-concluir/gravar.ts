import { consentimentosAceitos } from '../_shared/versoes-legais.ts'
import { hashDoToken } from '../_shared/token-convite.ts'
import type { Estado } from './cadastro.ts'
import { resultadoRpc } from './resultado-rpc.ts'
import type { DadosCadastro } from './validacao.ts'

export interface RpcLike {
  rpc(
    nome: string,
    args: Record<string, unknown>,
  ): PromiseLike<{ data: { estado?: string } | null; error: unknown }>
}

/**
 * Chama `concluir_cadastro` (uma transação). Os consentimentos de privacidade, regras e maioridade, na versão
 * vigente, vão junto: se a gravação falhar, o cadastro inteiro é desfeito (o erro sobe).
 */
export async function gravarCadastro(
  cliente: RpcLike,
  id: string,
  dados: DadosCadastro,
): Promise<Exclude<Estado, 'valido'> | 'concluido'> {
  const { token, senha: _senha, ...campos } = dados
  const { data, error } = await cliente.rpc('concluir_cadastro', {
    p_hash: await hashDoToken(token),
    p_usuario: id,
    p_dados: { ...campos, consentimentos: consentimentosAceitos(['privacidade', 'regras', 'maior_de_idade']) },
  })
  return resultadoRpc(data, error)
}
