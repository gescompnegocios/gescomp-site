import type { Aluno, AlunoInativo, DadosEditaveis, NovaContratacao } from './tipos.ts'

export type ModoDaExclusao = 'excluir' | 'anonimizar'
export type ModoConcluidoDaExclusao = 'excluido' | 'anonimizado'

/** Motivos de recusa de `concluir_exclusao_aluno` (o servidor devolve o código; a tela mostra a frase). */
export const MOTIVOS_DA_EXCLUSAO_DE_ALUNO: Record<string, string> = {
  creditos: 'Este aluno ainda tem encontros pagos a usar. Use ou cancele os créditos e tente de novo.',
  encontro_agendado: 'Este aluno tem encontro marcado. Cancele ou registre o encontro e tente de novo.',
  reembolso_pendente: 'Este pedido é de desistência da compra. Devolva o valor pela InfinitePay e marque "Reembolso feito" antes de concluir.',
  email_agendado: 'Há um e-mail agendado para este aluno. Aguarde o envio ou cancele-o e tente de novo.',
  ficha_compartilhada: 'A ficha de interessado deste aluno é usada por outra conta. Precisa de análise manual.',
  tem_historico:
    'Este aluno tem histórico de pagamento, encontros ou arquivos que precisa ser guardado. Use "Anonimizar".',
  nao_e_aluno: 'Esta conta não é de aluno.',
  ja_concluido: 'Este pedido já foi concluído. A lista foi atualizada.',
  nao_encontrado: 'Este pedido não existe mais. A lista foi atualizada.',
}

/** Motivos de recusa de `excluir_aluno_inativo` (T-069): os da exclusão comum mais "voltou a ter atividade". */
export const MOTIVOS_DA_EXCLUSAO_DE_INATIVO: Record<string, string> = {
  ...MOTIVOS_DA_EXCLUSAO_DE_ALUNO,
  nao_inativo:
    'Este aluno voltou a ter acesso, crédito ou encontro marcado e não pode mais ser excluído por aqui. A lista foi atualizada.',
  nao_encontrado: 'Este aluno não existe mais. A lista foi atualizada.',
}

/** Motivos de recusa de `marcar_reembolso_exclusao` (T-070). */
export const MOTIVOS_DO_REEMBOLSO: Record<string, string> = {
  nao_encontrado: 'Este pedido não existe mais. A lista foi atualizada.',
  ja_concluido: 'Este pedido já foi concluído. A lista foi atualizada.',
  sem_reembolso: 'Este pedido não é de desistência da compra; não há reembolso a marcar.',
  ja_marcado: 'O reembolso deste pedido já foi marcado.',
  data_invalida: 'A data não pode ser futura nem anterior ao pedido do aluno.',
}

export interface ApiAlunos {
  listar(): Promise<Aluno[]>
  /** Alunos inativos há mais de 90 dias (função `alunos_inativos`, só admin). */
  listarInativos(): Promise<AlunoInativo[]>
  /**
   * Exclui os dados e a conta de um aluno inativo (função `excluir_aluno_inativo`, só admin): apaga tudo se não há
   * histórico a guardar; senão anonimiza. Devolve o que foi feito; lança `ErroApiAlunos` se o servidor recusar.
   */
  excluirInativo(id: string): Promise<ModoConcluidoDaExclusao>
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
   * Marca que o valor da desistência foi devolvido, FORA do sistema, na InfinitePay (função `marcar_reembolso_exclusao`,
   * só admin, T-070). `data` é AAAA-MM-DD. Sem essa marca o servidor recusa concluir um pedido de desistência.
   */
  marcarReembolso(id: string, data: string): Promise<void>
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
