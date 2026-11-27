export type Estado = 'valido' | 'usado' | 'expirado' | 'invalido'
export type Resultado = Exclude<Estado, 'valido'> | 'concluido' | 'erro' | 'incerto' | 'ja_concluido'
export interface DependenciasCadastro {
  validar(): Promise<Estado>
  criarUsuario(): Promise<string>
  gravar(id: string): Promise<Exclude<Estado, 'valido'> | 'concluido' | 'erro'>
  consultar(id: string): Promise<'concluido' | 'invalido'>
  excluirUsuario(id: string): Promise<void>
}
/** Nunca apaga usuário quando a confirmação da transação se perdeu: pode ter sido concluída. */
export async function concluirCadastro(deps: DependenciasCadastro): Promise<Resultado> {
  const estado = await deps.validar()
  if (estado !== 'valido') return estado
  const id = await deps.criarUsuario()
  let resultado: Exclude<Estado, 'valido'> | 'concluido' | 'erro'
  try {
    resultado = await deps.gravar(id)
  } catch {
    try {
      return (await deps.consultar(id)) === 'concluido' ? 'concluido' : 'incerto'
    } catch {
      return 'incerto'
    }
  }
  if (resultado !== 'concluido') {
    try {
      if (await deps.consultar(id) === 'concluido') return 'ja_concluido'
      await deps.excluirUsuario(id)
    } catch {
      return 'incerto'
    }
  }
  return resultado
}
