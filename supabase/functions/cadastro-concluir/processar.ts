import { concluirCadastro, type Estado, type Resultado } from './cadastro.ts'
import type { DadosCadastro } from './validacao.ts'
export interface ServicosCadastro {
  validar(token: string): Promise<Estado>
  recuperarConcluido?(dados: DadosCadastro): Promise<boolean>
  criarUsuario(
    dados: DadosCadastro,
  ): Promise<{ estado: 'criado'; id: string } | { estado: 'email_existente' }>
  gravar(
    id: string,
    dados: DadosCadastro,
  ): Promise<Exclude<Estado, 'valido'> | 'concluido' | 'erro'>
  consultar(id: string, token: string): Promise<'concluido' | 'invalido'>
  excluirUsuario(id: string): Promise<void>
  notificar(id: string, dados: DadosCadastro): Promise<boolean>
}
class EmailExistente extends Error {}
export async function processarCadastro(
  dados: DadosCadastro,
  deps: ServicosCadastro,
): Promise<{ estado: Resultado | 'email_existente'; emailEnviado: boolean }> {
  let usuario = ''
  try {
    const estado = await deps.validar(dados.token)
    if (estado === 'usado' && deps.recuperarConcluido && await deps.recuperarConcluido(dados))
      return { estado: 'concluido', emailEnviado: false }
    const resultado = await concluirCadastro({
      validar: async () => estado,
      criarUsuario: async () => {
        const r = await deps.criarUsuario(dados)
        if (r.estado === 'email_existente') throw new EmailExistente()
        usuario = r.id
        return r.id
      },
      gravar: (id) => deps.gravar(id, dados),
      consultar: (id) => deps.consultar(id, dados.token),
      excluirUsuario: (id) => deps.excluirUsuario(id),
    })
    if (resultado === 'ja_concluido') return { estado: 'concluido', emailEnviado: false }
    let emailEnviado = false
    if (resultado === 'concluido') {
      try {
        emailEnviado = await deps.notificar(usuario, dados)
      } catch {
        /* requer reconcilia??o */
      }
    }
    return { estado: resultado, emailEnviado }
  } catch (e) {
    if (e instanceof EmailExistente) return { estado: 'email_existente', emailEnviado: false }
    return { estado: 'incerto', emailEnviado: false }
  }
}
