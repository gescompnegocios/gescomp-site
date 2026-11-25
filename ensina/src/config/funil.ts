/**
 * Funil de perguntas: perguntas, opções, pontuação e regra de qualificação, num só lugar.
 * Fonte: 05-ensina/01-produto/funil-de-perguntas.md (modelo para a Gabriela aprovar, P1).
 *
 * COMO EDITAR
 * - Texto de pergunta ou de opção: troque aqui (`pergunta`, `rotulo`). O `id` é o valor que
 *   viaja até o servidor; só mude um `id` junto com a cópia do servidor.
 * - Pontuação e regra: `pontos` (0 a 100 no total) e `desqualifica` (a opção tira a pessoa da
 *   lista de qualificados) em QUANDO e INVESTIMENTO; perfil e CRC nunca desqualificam.
 * - ATENÇÃO: o servidor decide de verdade. A cópia dele está em
 *   `supabase/functions/funil-enviar/regras.ts` e deve ficar IGUAL a esta. O teste
 *   `supabase/functions/funil-enviar/funil-enviar.test.ts` falha se elas divergirem.
 *   O navegador usa estes valores só para mostrar as perguntas (e na simulação de testes).
 *
 * Este arquivo não importa nada (roda no navegador e nos testes do Node).
 */

export type Opcao = { id: string; rotulo: string }
export type OpcaoComPontos = Opcao & { pontos: number; desqualifica: boolean }
export type OpcaoDePerfil = Opcao & { frase: string }

export const PERFIS: readonly OpcaoDePerfil[] = [
  {
    id: 'estudante',
    rotulo: 'Estudante de Ciências Contábeis',
    frase: 'Sou estudante de Ciências Contábeis.',
  },
  { id: 'recem_formado', rotulo: 'Recém-formado(a)', frase: 'Sou recém-formado(a).' },
  { id: 'atua_na_area', rotulo: 'Já atuo na área contábil', frase: 'Já atuo na área contábil.' },
  {
    id: 'tem_empresa',
    rotulo: 'Tenho empresa e quero entender a parte contábil',
    frase: 'Tenho empresa e quero entender a parte contábil.',
  },
  { id: 'outro', rotulo: 'Outro', frase: 'Meu perfil: outro.' },
]

export const CRC_SITUACOES: readonly Opcao[] = [
  { id: 'sim', rotulo: 'Sim' },
  { id: 'nao', rotulo: 'Não' },
  { id: 'em_andamento', rotulo: 'Em andamento' },
]

export const QUANDO: readonly OpcaoComPontos[] = [
  { id: 'o_quanto_antes', rotulo: 'O quanto antes', pontos: 40, desqualifica: false },
  { id: 'proximas_semanas', rotulo: 'Nas próximas semanas', pontos: 25, desqualifica: false },
  { id: 'pesquisando', rotulo: 'Ainda estou só pesquisando', pontos: 0, desqualifica: true },
]

export const INVESTIMENTO: readonly OpcaoComPontos[] = [
  { id: 'sim', rotulo: 'Sim', pontos: 40, desqualifica: false },
  {
    id: 'entender',
    rotulo: 'Gostaria de entender melhor as opções',
    pontos: 20,
    desqualifica: false,
  },
  { id: 'nao_no_momento', rotulo: 'Não no momento', pontos: 0, desqualifica: true },
]

/** `dificuldade` com este tamanho (em caracteres) ou mais vale pontos extras. */
export const DIFICULDADE_MINIMA = 30
export const DIFICULDADE_PONTOS = 20
export const DIFICULDADE_MAXIMA = 500

export type Tema = Opcao & { tipo: 'modulo' | 'complementar' }

/** Os 6 módulos e os 6 temas complementares (mesmos `slug` e títulos do banco e de config/modulos.ts). */
export const TEMAS: readonly Tema[] = [
  { id: 'abertura-legalizacao', rotulo: 'Abertura e legalização de empresas', tipo: 'modulo' },
  { id: 'mei-na-pratica', rotulo: 'MEI na prática', tipo: 'modulo' },
  { id: 'simples-nacional', rotulo: 'Simples Nacional', tipo: 'modulo' },
  { id: 'departamento-pessoal', rotulo: 'Departamento Pessoal', tipo: 'modulo' },
  { id: 'notas-fiscais', rotulo: 'Emissão de notas fiscais', tipo: 'modulo' },
  { id: 'escrituracao-contabil', rotulo: 'Escrituração contábil', tipo: 'modulo' },
  { id: 'atendimento-ao-cliente', rotulo: 'Atendimento ao cliente', tipo: 'complementar' },
  { id: 'honorarios-contabeis', rotulo: 'Honorários contábeis', tipo: 'complementar' },
  { id: 'regularizacao-de-empresas', rotulo: 'Regularização de empresas', tipo: 'complementar' },
  { id: 'obrigacoes-acessorias', rotulo: 'Obrigações acessórias', tipo: 'complementar' },
  { id: 'rotina-de-escritorio', rotulo: 'Rotina de escritório', tipo: 'complementar' },
  { id: 'irpf-na-pratica', rotulo: 'IRPF na prática', tipo: 'complementar' },
]

/** Valor de `tema_id` para "Outro assunto" (o texto livre vai em `tema_outro`). */
export const TEMA_OUTRO = 'outro'
export const TEMA_OUTRO_ROTULO = 'Outro assunto'
export const TEMA_OUTRO_MAXIMO = 100

// prettier-ignore
export const UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA',
  'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
] as const

// ----------------------------------------------------------------------------- passos

export type CampoDeEscolha = 'perfil' | 'crc_situacao' | 'tema_id' | 'quando' | 'investimento'

export type Passo =
  | { tipo: 'escolha'; campo: CampoDeEscolha; pergunta: string }
  | { tipo: 'texto'; campo: 'dificuldade'; pergunta: string; exemplo: string }
  | { tipo: 'contato'; pergunta: string }

/** Um passo por tela, na ordem do arquivo funil-de-perguntas.md. */
export const PASSOS: readonly Passo[] = [
  { tipo: 'escolha', campo: 'perfil', pergunta: 'Qual destas opções descreve você hoje?' },
  { tipo: 'escolha', campo: 'crc_situacao', pergunta: 'Você tem CRC ativo?' },
  {
    tipo: 'escolha',
    campo: 'tema_id',
    pergunta: 'Qual tema você quer aprender ou aprofundar?',
  },
  {
    tipo: 'texto',
    campo: 'dificuldade',
    pergunta: 'Conte em poucas palavras qual é a sua maior dificuldade hoje nesse tema.',
    exemplo: 'Ex.: emissão de nota para médicos PJ conforme a reforma tributária',
  },
  {
    tipo: 'escolha',
    campo: 'quando',
    pergunta: 'Quando você gostaria de fazer a mentoria?',
  },
  {
    tipo: 'escolha',
    campo: 'investimento',
    pergunta:
      'A mentoria é individual e tem investimento a partir de R$ 150 (1 encontro de 1h30). Isso cabe no seu momento?',
  },
  { tipo: 'contato', pergunta: 'Seus dados para a Gabriela falar com você' },
]

export const OPCOES_POR_CAMPO: Record<CampoDeEscolha, readonly Opcao[]> = {
  perfil: PERFIS,
  crc_situacao: CRC_SITUACOES,
  tema_id: [...TEMAS, { id: TEMA_OUTRO, rotulo: TEMA_OUTRO_ROTULO }],
  quando: QUANDO,
  investimento: INVESTIMENTO,
}

// ----------------------------------------------------------------------------- regra

export type RespostasDoFunil = {
  perfil: string
  crc_situacao: string
  tema_id: string
  tema_outro: string
  dificuldade: string
  quando: string
  investimento: string
}

function achar<T extends Opcao>(lista: readonly T[], id: string): T | undefined {
  return lista.find((o) => o.id === id)
}

/**
 * Qualificado quando `investimento` ≠ "Não no momento" E `quando` ≠ "Ainda estou só pesquisando".
 * Perfil e CRC não desqualificam ninguém. Resposta desconhecida ou vazia não qualifica.
 */
export function estaQualificado(r: Pick<RespostasDoFunil, 'quando' | 'investimento'>): boolean {
  const quando = achar(QUANDO, r.quando)
  const investimento = achar(INVESTIMENTO, r.investimento)
  return Boolean(quando && investimento && !quando.desqualifica && !investimento.desqualifica)
}

/** Pontuação de 0 a 100: quando (até 40) + investimento (até 40) + dificuldade detalhada (20). */
export function calcularPontuacao(
  r: Pick<RespostasDoFunil, 'quando' | 'investimento' | 'dificuldade'>,
): number {
  const detalhada = Array.from(r.dificuldade.trim()).length >= DIFICULDADE_MINIMA
  return (
    (achar(QUANDO, r.quando)?.pontos ?? 0) +
    (achar(INVESTIMENTO, r.investimento)?.pontos ?? 0) +
    (detalhada ? DIFICULDADE_PONTOS : 0)
  )
}

/** Título do tema para a mensagem: o do catálogo, o texto livre ou "Outro assunto". */
export function tituloDoTema(r: Pick<RespostasDoFunil, 'tema_id' | 'tema_outro'>): string {
  if (r.tema_id === TEMA_OUTRO) return r.tema_outro.trim() || TEMA_OUTRO_ROTULO
  return achar(TEMAS, r.tema_id)?.rotulo ?? TEMA_OUTRO_ROTULO
}

/**
 * Mensagem pronta do WhatsApp (fluxo-completo.md, passo 3): nome, código, tema e perfil.
 * O servidor monta a mesma mensagem; esta cópia serve à simulação e aos testes.
 */
export function montarMensagemWhatsApp(entrada: {
  nome: string
  codigo: string
  tema: string
  perfilId: string
}): string {
  const frase = achar(PERFIS, entrada.perfilId)?.frase ?? 'Meu perfil: outro.'
  return (
    `Olá, Gabriela! Sou ${entrada.nome} e respondi o questionário da GESCOMP Ensina ` +
    `(código ${entrada.codigo}). Tenho interesse no tema ${entrada.tema}. ${frase}`
  )
}

// ----------------------------------------------------------------------------- textos das telas

/** Primeiro nome para as saudações ("Maria Souza" vira "Maria"). */
export function primeiroNome(nomeCompleto: string): string {
  return nomeCompleto.trim().split(/\s+/)[0] ?? ''
}

export const INSTAGRAM_URL = 'https://www.instagram.com/gescomp_'

export const TEXTOS_DO_RESULTADO = {
  qualificado: {
    titulo: (nome: string) => `Perfeito, ${nome}!`,
    texto:
      'Pelas suas respostas, a mentoria individual combina com o seu momento. Agora é só falar com a Gabriela pelo WhatsApp para combinar o tema e o formato ideal.',
    botao: 'Falar com a Gabriela no WhatsApp',
  },
  naoQualificado: {
    titulo: (nome: string) => `Obrigada pelo interesse, ${nome}!`,
    texto:
      'Suas respostas foram recebidas. Quando for o momento certo para você, a GESCOMP Ensina estará aqui. Enquanto isso, acompanhe as dicas no Instagram.',
    botaoInstagram: 'Instagram @gescomp_',
    botaoSite: 'Conhecer a GESCOMP',
  },
} as const
