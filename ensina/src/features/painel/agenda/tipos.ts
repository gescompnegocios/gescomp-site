/**
 * Tipos da agenda do painel (disponibilidade semanal, bloqueios e configurações). Espelham as tabelas
 * `disponibilidade`, `bloqueios` e `configuracoes` do SQL do pacote (`0001_gescomp_ensina.sql`).
 */

/** Dias na ordem em que a Gabriela os lê (segunda a domingo). `numero` segue o SQL: 0 = domingo. */
export const DIAS_DA_SEMANA = [
  { numero: 1, nome: 'Segunda-feira', curto: 'Seg' },
  { numero: 2, nome: 'Terça-feira', curto: 'Ter' },
  { numero: 3, nome: 'Quarta-feira', curto: 'Qua' },
  { numero: 4, nome: 'Quinta-feira', curto: 'Qui' },
  { numero: 5, nome: 'Sexta-feira', curto: 'Sex' },
  { numero: 6, nome: 'Sábado', curto: 'Sáb' },
  { numero: 0, nome: 'Domingo', curto: 'Dom' },
] as const

/** Faixa de atendimento de um dia da semana, em hora local de Brasília (`HH:MM`). */
export type FaixaDeDisponibilidade = {
  id: string
  /** 0 = domingo ... 6 = sábado. */
  dia_semana: number
  hora_inicio: string
  hora_fim: string
}

/** Bloqueio de agenda (folga, feriado, compromisso). Os instantes são ISO 8601 em UTC. */
export type Bloqueio = {
  id: string
  inicio: string
  fim: string
  motivo: string | null
  criado_em: string
}

export type NovoBloqueio = { inicio: string; fim: string; motivo: string | null }

/** Encontro que ocupa a agenda (status `agendado` ou `realizado`). */
export type EncontroOcupado = {
  inicio: string
  fim: string
  status?: string
}

export type Configuracoes = {
  /** Só dígitos com DDI (5579999999999) ou null (usa o do escritório). */
  whatsapp_mentorias: string | null
  /** Somente leitura no painel. */
  whatsapp_escritorio: string
  zoom_link_padrao: string | null
  empresa_nome: string
  empresa_razao_social: string | null
  empresa_cnpj: string | null
  video_apresentacao_url: string | null
  video_convencimento_url: string | null
  convite_validade_dias: number
  email_avisos: string
  aviso_novo_lead: boolean
  aviso_novo_cadastro: boolean
  duracao_minutos: number
  intervalo_minutos: number
  antecedencia_horas: number
  janela_dias: number
  prazo_agendamento_dias: number
  atualizado_em: string | null
}

/** Valores que o painel pode gravar (o WhatsApp do escritório e a data de alteração não). */
export type MudancasDasConfiguracoes = Partial<
  Omit<Configuracoes, 'whatsapp_escritorio' | 'atualizado_em'>
>

/** As quatro regras que decidem quais horários o aluno vê (as mesmas de `horarios_livres()`). */
export type RegrasDeAgenda = Pick<
  Configuracoes,
  'duracao_minutos' | 'intervalo_minutos' | 'antecedencia_horas' | 'janela_dias'
>

/** Valores padrão do pacote (iguais aos `default` da tabela `configuracoes`). */
export const CONFIGURACOES_PADRAO: Configuracoes = {
  whatsapp_mentorias: null,
  whatsapp_escritorio: '5579988771430',
  zoom_link_padrao: null,
  empresa_nome: 'GESCOMP Connect Hub',
  empresa_razao_social: null,
  empresa_cnpj: null,
  video_apresentacao_url: null,
  video_convencimento_url: null,
  convite_validade_dias: 7,
  email_avisos: 'escritoriogescomp@gmail.com',
  aviso_novo_lead: true,
  aviso_novo_cadastro: true,
  duracao_minutos: 90,
  intervalo_minutos: 15,
  antecedencia_horas: 12,
  janela_dias: 7,
  prazo_agendamento_dias: 7,
  atualizado_em: null,
}

/** Limites do SQL (`check`), usados nas validações. */
export const LIMITES = {
  duracao_minutos: { min: 15, max: 480 },
  intervalo_minutos: { min: 0, max: 240 },
  antecedencia_horas: { min: 0, max: 240 },
  janela_dias: { min: 1, max: 90 },
  convite_validade_dias: { min: 1, max: 60 },
} as const

/** Formato de mentoria (tabela `formatos`): 1, 2 ou 4 encontros e o valor cobrado, em centavos. */
export type FormatoDoCatalogo = {
  encontros: number
  nome: string
  valor_centavos: number
  destaque: boolean
  ativo: boolean
}

/** Só o valor muda no painel (nome, destaque e ordem seguem o encarte). */
export type MudancaDeFormato = { encontros: number; valor_centavos: number }
