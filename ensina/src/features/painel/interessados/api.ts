/**
 * Interessados (tabela `leads`) atrás de uma interface (`ApiInteressados`), no mesmo padrão do funil e da
 * autenticação:
 *  - `api-real.ts`: supabase-js sob a RLS do admin (produção). NUNCA foi executada contra um banco (T-034).
 *  - `api-simulada.ts`: dados fictícios em memória, só com `VITE_PAINEL_SIMULADO=true`.
 * A tela só conhece esta interface; quem escolhe a implementação é `cliente.ts`.
 */
import type {
  ConviteDoLead,
  ConviteGerado,
  PedidoDeConvite,
  ResultadoDoCancelamento,
} from './convite.ts'
import type { Lead, MudancasDoLead } from './tipos.ts'

export type CodigoDeErroInteressados =
  'permissao' | 'sem_conexao' | 'configuracao' | 'recusado' | 'desconhecido'

/** Erro já traduzido: `message` é uma frase em português pronta para a tela. */
export class ErroApiInteressados extends Error {
  codigo: CodigoDeErroInteressados
  constructor(codigo: CodigoDeErroInteressados, mensagem: string) {
    super(mensagem)
    this.name = 'ErroApiInteressados'
    this.codigo = codigo
  }
}

export const MENSAGENS_DE_ERRO: Record<CodigoDeErroInteressados, string> = {
  permissao: 'Sem permissão para ver os interessados. Saia e entre de novo no painel.',
  sem_conexao: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
  configuracao: 'O painel ainda não está ligado ao banco de dados neste ambiente.',
  recusado: 'O servidor não aceitou o pedido. Confira os dados e tente de novo.',
  desconhecido: 'Não foi possível concluir agora. Tente novamente em instantes.',
}

/** Motivos de recusa de `excluir_lead` (o servidor devolve o código; a tela mostra a frase). */
export const MOTIVOS_DA_EXCLUSAO: Record<string, string> = {
  aluno_ativo:
    'Este interessado já é aluno com conta ativa. Os dados dele saem pela exclusão de conta do aluno.',
  email_agendado:
    'Há um e-mail agendado para este interessado. Cancele o link de cadastro e tente de novo.',
  pedido_checkout:
    'Há um pedido de pagamento ligado a este interessado. Esses dados precisam de análise antes de serem apagados.',
  nao_encontrado: 'Este interessado não existe mais. A lista foi atualizada.',
}

export interface ApiInteressados {
  /** Todas as fichas, das mais recentes para as mais antigas. Lança `ErroApiInteressados`. */
  listar(): Promise<Lead[]>
  /** Grava só o que mudou (status, anotações, visto) e devolve a ficha atualizada. */
  atualizar(id: string, mudancas: MudancasDoLead): Promise<Lead>
  /** O link de cadastro ativo do interessado (sem token nem hash), ou null. */
  conviteAtivo(leadId: string): Promise<ConviteDoLead | null>
  /**
   * Gera o link de cadastro (função `convite-gerar`, só admin): cancela os anteriores, muda a ficha para
   * "convite enviado" e devolve o endereço, a validade e o link do WhatsApp. O token só existe nesta resposta.
   */
  gerarConvite(pedido: PedidoDeConvite): Promise<ConviteGerado>
  /** Cancela o link ativo; a ficha volta para "em conversa". */
  cancelarConvite(leadId: string): Promise<ResultadoDoCancelamento>
  /**
   * Exclusão definitiva (LGPD, função `excluir_lead`, só admin): apaga a ficha, os links, os consentimentos e
   * anonimiza o e-mail no registro de envios. Recusa (`ErroApiInteressados` 'recusado') se já for aluno ativo.
   */
  excluirDefinitivamente(leadId: string): Promise<void>
  /**
   * Registra no servidor (função `registrar_acao_admin`, só admin) que a planilha vai ser exportada, só com a
   * quantidade de linhas (nenhum dado pessoal). Se falhar, a planilha NÃO deve ser gerada (ver `exportar.ts`).
   */
  registrarExportacao(quantidade: number): Promise<void>
}

export const MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA =
  'Não foi possível registrar a exportação, por isso a planilha não foi gerada. Confira a conexão e tente de novo.'

/** Só estes campos viajam no `update` (o resto da ficha o painel nunca altera). */
export function mudancasPermitidas(mudancas: MudancasDoLead): MudancasDoLead {
  const saida: MudancasDoLead = {}
  if (mudancas.status !== undefined) saida.status = mudancas.status
  if (mudancas.observacoes !== undefined) saida.observacoes = mudancas.observacoes
  if (mudancas.visto_em !== undefined) saida.visto_em = mudancas.visto_em
  return saida
}
