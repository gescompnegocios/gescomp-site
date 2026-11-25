/**
 * Regras do funil no SERVIDOR: catálogo de respostas, qualificação, pontuação, código do lead
 * e mensagem do WhatsApp. Módulo puro (sem `Deno.*`, sem `npm:`).
 *
 * Fonte: `05-ensina/01-produto/funil-de-perguntas.md`. Estes valores replicam os de
 * `ensina/src/config/funil.ts` (o navegador só mostra o resultado; quem decide é este arquivo).
 * Um teste (`funil-enviar.test.ts`) compara as duas cópias e falha se divergirem.
 * Para mudar uma pergunta, uma pontuação ou a regra: edite as DUAS cópias.
 */

export interface OpcaoDeResposta {
  /** Identificador estável enviado pelo navegador. */
  id: string
  /** Texto gravado em `leads` e mostrado à Gabriela. */
  rotulo: string
  /** Pontos somados à pontuação (0 a 100 no total). */
  pontos: number
  /** Se verdadeiro, quem escolhe esta opção não é qualificado. */
  desqualifica: boolean
}

export interface OpcaoDePerfil {
  id: string
  rotulo: string
  /** Frase usada na mensagem do WhatsApp ("Sou estudante de Ciências Contábeis."). */
  frase: string
}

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

export const CRC_SITUACOES: readonly { id: string; rotulo: string }[] = [
  { id: 'sim', rotulo: 'Sim' },
  { id: 'nao', rotulo: 'Não' },
  { id: 'em_andamento', rotulo: 'Em andamento' },
]

export const QUANDO: readonly OpcaoDeResposta[] = [
  { id: 'o_quanto_antes', rotulo: 'O quanto antes', pontos: 40, desqualifica: false },
  { id: 'proximas_semanas', rotulo: 'Nas próximas semanas', pontos: 25, desqualifica: false },
  { id: 'pesquisando', rotulo: 'Ainda estou só pesquisando', pontos: 0, desqualifica: true },
]

export const INVESTIMENTO: readonly OpcaoDeResposta[] = [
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

/** Temas (mesmos `slug` e títulos da tabela `temas`, ver o seed do SQL). */
export const TEMAS: readonly { id: string; titulo: string }[] = [
  { id: 'abertura-legalizacao', titulo: 'Abertura e legalização de empresas' },
  { id: 'mei-na-pratica', titulo: 'MEI na prática' },
  { id: 'simples-nacional', titulo: 'Simples Nacional' },
  { id: 'departamento-pessoal', titulo: 'Departamento Pessoal' },
  { id: 'notas-fiscais', titulo: 'Emissão de notas fiscais' },
  { id: 'escrituracao-contabil', titulo: 'Escrituração contábil' },
  { id: 'atendimento-ao-cliente', titulo: 'Atendimento ao cliente' },
  { id: 'honorarios-contabeis', titulo: 'Honorários contábeis' },
  { id: 'regularizacao-de-empresas', titulo: 'Regularização de empresas' },
  { id: 'obrigacoes-acessorias', titulo: 'Obrigações acessórias' },
  { id: 'rotina-de-escritorio', titulo: 'Rotina de escritório' },
  { id: 'irpf-na-pratica', titulo: 'IRPF na prática' },
]

/** Valor de `tema_id` para "Outro assunto" (o texto vai em `tema_outro`). */
export const TEMA_OUTRO = 'outro'
export const TEMA_OUTRO_ROTULO = 'Outro assunto'

// prettier-ignore
export const UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA',
  'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO',
] as const

export interface RespostasValidadas {
  perfil: string
  crc_situacao: string
  tema_id: string
  tema_outro: string | null
  dificuldade: string
  quando: string
  investimento: string
}

function opcao<T extends { id: string }>(lista: readonly T[], id: string): T {
  const achada = lista.find((o) => o.id === id)
  if (!achada) throw new RangeError(`Opção desconhecida: ${id}`)
  return achada
}

export const rotuloDoPerfil = (id: string): string => opcao(PERFIS, id).rotulo
export const rotuloDoCrc = (id: string): string => opcao(CRC_SITUACOES, id).rotulo
export const rotuloDoQuando = (id: string): string => opcao(QUANDO, id).rotulo
export const rotuloDoInvestimento = (id: string): string => opcao(INVESTIMENTO, id).rotulo

/** Título do tema para e-mail e mensagem: o do catálogo, ou o texto livre, ou "Outro assunto". */
export function tituloDoTema(r: Pick<RespostasValidadas, 'tema_id' | 'tema_outro'>): string {
  if (r.tema_id === TEMA_OUTRO) return r.tema_outro?.trim() || TEMA_OUTRO_ROTULO
  return opcao(TEMAS, r.tema_id).titulo
}

/**
 * Qualificado quando `investimento` ≠ "Não no momento" E `quando` ≠ "Ainda estou só pesquisando".
 * Perfil e CRC nunca desqualificam.
 */
export function estaQualificado(r: Pick<RespostasValidadas, 'quando' | 'investimento'>): boolean {
  return !opcao(QUANDO, r.quando).desqualifica && !opcao(INVESTIMENTO, r.investimento).desqualifica
}

/** Pontuação de 0 a 100 (quando + investimento + dificuldade detalhada). */
export function calcularPontuacao(
  r: Pick<RespostasValidadas, 'quando' | 'investimento' | 'dificuldade'>,
): number {
  const detalhada = Array.from(r.dificuldade.trim()).length >= DIFICULDADE_MINIMA
  return (
    opcao(QUANDO, r.quando).pontos +
    opcao(INVESTIMENTO, r.investimento).pontos +
    (detalhada ? DIFICULDADE_PONTOS : 0)
  )
}

// ----------------------------------------------------------------------------- código do lead

/** Sem I, L, O, 0 e 1 (mesmo alfabeto de `gerar_codigo_lead()` no SQL). */
export const ALFABETO_DO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const REGEX_CODIGO = /^GE-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/

/** Gera `GE-XXXX` com `crypto.getRandomValues` e descarta valores que viciariam o sorteio. */
export function gerarCodigo(
  sortear: () => ArrayLike<number> = () => crypto.getRandomValues(new Uint8Array(8)),
): string {
  const n = ALFABETO_DO_CODIGO.length
  const limite = 256 - (256 % n)
  let letras = ''
  while (letras.length < 4) {
    for (const byte of Array.from(sortear())) {
      if (byte < limite && letras.length < 4) letras += ALFABETO_DO_CODIGO.charAt(byte % n)
    }
  }
  return `GE-${letras}`
}

// ----------------------------------------------------------------------------- WhatsApp

export function montarMensagemWhatsApp(entrada: {
  nome: string
  codigo: string
  tema: string
  perfilId: string
}): string {
  const frase = opcao(PERFIS, entrada.perfilId).frase
  return (
    `Olá, Gabriela! Sou ${entrada.nome} e respondi o questionário da GESCOMP Ensina ` +
    `(código ${entrada.codigo}). Tenho interesse no tema ${entrada.tema}. ${frase}`
  )
}

/** Só dígitos com DDI (ex.: 5579999999999). Null se não parecer um número de telefone. */
export function digitosDoWhatsApp(valor: string): string | null {
  const digitos = valor.replace(/\D/g, '')
  return /^\d{10,15}$/.test(digitos) ? digitos : null
}

export function montarUrlWhatsApp(numeroComDdi: string, mensagem: string): string {
  const digitos = digitosDoWhatsApp(numeroComDdi)
  if (!digitos) throw new RangeError('Número de WhatsApp inválido.')
  return `https://wa.me/${digitos}?text=${encodeURIComponent(mensagem)}`
}
