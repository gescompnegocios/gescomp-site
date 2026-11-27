import type { Estado } from './cadastro.ts'
export function resultadoRpc(data: { estado?: string } | null, error: unknown): Exclude<Estado, 'valido'> | 'concluido' {
  if (error) throw error
  if (data?.estado === 'concluido' || data?.estado === 'usado' || data?.estado === 'expirado' || data?.estado === 'invalido') return data.estado
  throw new Error('Resposta da transação desconhecida')
}
