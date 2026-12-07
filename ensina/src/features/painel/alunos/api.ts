import type { Aluno, DadosEditaveis, NovaContratacao } from './tipos.ts'

export interface ApiAlunos {
  listar(): Promise<Aluno[]>
  buscar(id: string): Promise<Aluno | null>
  atualizar(id: string, dados: DadosEditaveis): Promise<void>
  salvarNota(id: string, texto: string): Promise<void>
  adicionarContratacao(id: string, dados: NovaContratacao, avisarAluno?: boolean): Promise<{ emailEnviado: boolean | null }>
  definirAcesso(id: string, ativo: boolean): Promise<void>
  reenviarBoasVindas(id: string): Promise<void>
  atualizarEncontro(id: string, status: string): Promise<void>
  excluirLocal(id: string): Promise<void>
  /**
   * Registra no servidor (`registrar_acao_admin`, só admin) que a planilha de alunos vai ser exportada, só com a
   * quantidade de linhas (nenhum dado pessoal). Se falhar, a planilha NÃO deve ser gerada (ver `exportar.ts`).
   */
  registrarExportacao(quantidade: number): Promise<void>
}

export class ErroApiAlunos extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'ErroApiAlunos'
  }
}
