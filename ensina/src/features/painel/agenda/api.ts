/**
 * Agenda do painel (disponibilidade, bloqueios e configurações) atrás de uma interface (`ApiAgenda`),
 * no mesmo padrão dos interessados e da autenticação:
 *  - `api-real.ts`: supabase-js sob a RLS do admin (produção). NUNCA foi executada contra um banco (T-034).
 *  - `api-simulada.ts`: dados fictícios em memória, só com `VITE_PAINEL_SIMULADO=true`.
 * A tela só conhece esta interface; quem escolhe a implementação é `cliente.ts`.
 */
import type { MudancasDaSemana } from './disponibilidade.ts'
import type {
  Bloqueio,
  Configuracoes,
  EncontroOcupado,
  FaixaDeDisponibilidade,
  FormatoDoCatalogo,
  MudancaDeFormato,
  MudancasDasConfiguracoes,
  NovoBloqueio,
} from './tipos.ts'

export type CodigoDeErroAgenda =
  | 'permissao'
  | 'sem_conexao'
  | 'configuracao'
  | 'valor_recusado'
  | 'nao_encontrado'
  | 'desconhecido'

/** Erro já traduzido: `message` é uma frase em português pronta para a tela. */
export class ErroApiAgenda extends Error {
  codigo: CodigoDeErroAgenda
  constructor(codigo: CodigoDeErroAgenda, mensagem: string) {
    super(mensagem)
    this.name = 'ErroApiAgenda'
    this.codigo = codigo
  }
}

export const MENSAGENS_DE_ERRO: Record<CodigoDeErroAgenda, string> = {
  permissao: 'Sem permissão para alterar a agenda. Saia e entre de novo no painel.',
  sem_conexao: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
  configuracao: 'O painel ainda não está ligado ao banco de dados neste ambiente.',
  valor_recusado: 'O servidor recusou algum valor. Confira os campos e tente de novo.',
  nao_encontrado: 'Esse item não existe mais. Atualize a tela e tente de novo.',
  desconhecido: 'Não foi possível concluir agora. Tente novamente em instantes.',
}

export interface ApiAgenda {
  lerConfiguracoes(): Promise<Configuracoes>
  /** Grava só os campos informados e devolve a linha completa. */
  salvarConfiguracoes(mudancas: MudancasDasConfiguracoes): Promise<Configuracoes>
  /** Faixas semanais, por dia e horário. */
  listarDisponibilidade(): Promise<FaixaDeDisponibilidade[]>
  /** Grava o que mudou (cria, atualiza e remove) e devolve a semana inteira como ficou. */
  salvarDisponibilidade(mudancas: MudancasDaSemana): Promise<FaixaDeDisponibilidade[]>
  /** Bloqueios que terminam de 90 dias atrás em diante. */
  listarBloqueios(): Promise<Bloqueio[]>
  criarBloqueio(bloqueio: NovoBloqueio): Promise<Bloqueio>
  removerBloqueio(id: string): Promise<void>
  /** Formatos de mentoria (1, 2 e 4 encontros) com o valor de cada um. */
  listarFormatos(): Promise<FormatoDoCatalogo[]>
  /** Grava o novo valor dos formatos informados e devolve o catálogo como ficou. */
  salvarFormatos(mudancas: readonly MudancaDeFormato[]): Promise<FormatoDoCatalogo[]>
  /** Encontros `agendado` ou `realizado` que ainda não terminaram (para a pré-visualização). */
  listarEncontrosOcupados(): Promise<EncontroOcupado[]>
}

/** Só estes campos viajam no `update` das configurações (o resto o painel nunca altera). */
export const CAMPOS_GRAVAVEIS_DAS_CONFIGURACOES = [
  'whatsapp_mentorias',
  'zoom_link_padrao',
  'empresa_nome',
  'empresa_razao_social',
  'empresa_cnpj',
  'video_apresentacao_url',
  'video_convencimento_url',
  'convite_validade_dias',
  'email_avisos',
  'aviso_novo_lead',
  'aviso_novo_cadastro',
  'duracao_minutos',
  'intervalo_minutos',
  'antecedencia_horas',
  'janela_dias',
  'prazo_agendamento_dias',
] as const

export function mudancasPermitidas(mudancas: MudancasDasConfiguracoes): MudancasDasConfiguracoes {
  const entrada = mudancas as Record<string, unknown>
  const saida: Record<string, unknown> = {}
  for (const campo of CAMPOS_GRAVAVEIS_DAS_CONFIGURACOES) {
    if (entrada[campo] !== undefined) saida[campo] = entrada[campo]
  }
  return saida as MudancasDasConfiguracoes
}
