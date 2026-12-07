import type { Aluno, DadosEditaveis, NovaContratacao } from './tipos.ts'

export type ModoDaExclusao = 'excluir' | 'anonimizar'

/** Motivos de recusa de `concluir_exclusao_aluno` (o servidor devolve o código; a tela mostra a frase). */
export const MOTIVOS_DA_EXCLUSAO_DE_ALUNO: Record<string, string> = {
  creditos: 'Este aluno ainda tem encontros pagos a usar. Use ou cancele os créditos e tente de novo.',
  encontro_agendado: 'Este aluno tem encontro marcado. Cancele ou registre o encontro e tente de novo.',
  email_agendado: 'Há um e-mail agendado para este aluno. Aguarde o envio ou cancele-o e tente de novo.',
  ficha_compartilhada: 'A ficha de interessado deste aluno é usada por outra conta. Precisa de análise manual.',
  tem_historico:
    'Este aluno tem histórico de pagamento, encontros ou arquivos que precisa ser guardado. Use "Anonimizar".',
  nao_e_aluno: 'Esta conta não é de aluno.',
  ja_concluido: 'Este pedido já foi concluído. A lista foi atualizada.',
  nao_encontrado: 'Este pedido não existe mais. A lista foi atualizada.',
}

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
   * Conclui um pedido da fila de exclusão de conta (função `concluir_exclusao_aluno`, só admin, T-067).
   * 'excluir' apaga a conta e os dados; 'anonimizar' tira os dados pessoais e guarda o histórico financeiro e de
   * encontros. Lança `ErroApiAlunos` com a frase pronta se o servidor recusar (saldo, encontro marcado etc.).
   */
  concluirExclusao(id: string, modo: ModoDaExclusao): Promise<void>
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
