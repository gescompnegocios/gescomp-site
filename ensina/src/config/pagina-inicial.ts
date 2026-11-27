/**
 * Textos da página inicial ("/"), num só lugar para editar com facilidade.
 * Base: 05-ensina/04-conteudo/pagina-da-mentoria.md e modulos-e-temas.md. Módulos e temas ficam em
 * `modulos.ts`. Português do Brasil, linguagem do dia a dia, sem emojis.
 *
 * REGRA: só afirme aqui o que o pacote do cliente sustenta. Sem avaliações, números ou promessas
 * que a Gabriela não tenha confirmado. O que ainda não foi decidido diz "a definir com a GESCOMP".
 */

export const ABERTURA = {
  identificacao: 'GESCOMP Ensina · Mentoria contábil individual',
  tituloInicio: 'A teoria você estudou.',
  tituloMeio: 'Agora vamos à',
  tituloDestaque: 'prática!',
  subtitulo:
    'Encontros individuais, ao vivo, para quem terminou Ciências Contábeis, já tem ou vai ter o CRC e ainda não se sente seguro(a) para atender os primeiros clientes.',
  botao: 'Quero minha mentoria',
} as const

/** Os quatro pontos da proposta, logo abaixo do título. */
export const PROPOSTA: readonly { titulo: string; texto: string }[] = [
  { titulo: 'Individual', texto: 'Um encontro só seu, com a Gabriela.' },
  { titulo: 'Ao vivo, pelo Zoom', texto: 'Cada encontro tem 1h30.' },
  { titulo: 'Sem gravação', texto: 'Não é videoaula pronta.' },
  { titulo: 'Material que é seu', texto: 'Você recebe depois do encontro e fica com ele.' },
]

export const VIDEO = {
  titulo: 'Apresentação da Gabriela',
  botaoAssistir: 'Assistir ao vídeo de apresentação',
  emBreve: 'Vídeo de apresentação em breve',
  /** Texto de apoio para quem não pode ouvir. Só descreve o que o vídeo e esta página já dizem. */
  resumo:
    'Em resumo: a Gabriela fala com quem está terminando Ciências Contábeis, já tem o CRC ativo e ainda não se sente seguro(a) para atender os primeiros clientes, e apresenta a GESCOMP Ensina. O vídeo já traz as legendas na imagem.',
  altDaCapa: 'Gabriela do Nascimento Vieira, contadora, no vídeo de apresentação da GESCOMP Ensina',
} as const

export const IDENTIFICACAO = {
  titulo: 'Você estudou, mas na hora de praticar bate a dúvida?',
  perguntas: [
    'Por onde começar com o primeiro cliente?',
    'Que documentos pedir?',
    'Como executar as rotinas do escritório?',
    'Quais obrigações cumprir, e quando?',
    'Como passar segurança para fechar o primeiro contrato?',
  ],
  fechamento: 'Você não está sozinho(a).',
  fechamentoDetalhe:
    'É exatamente essa ponte entre a faculdade e a rotina de escritório que a GESCOMP Ensina faz.',
} as const

export const COMO_FUNCIONA = {
  titulo: 'Como funciona',
  passos: [
    {
      titulo: 'Escolha o tema',
      texto: 'Identifique o assunto que deseja aprender ou aprofundar.',
    },
    {
      titulo: 'Converse com a Gabriela',
      texto: 'Responda a algumas perguntas e combine o formato ideal pelo WhatsApp.',
    },
    {
      titulo: 'Aprenda na prática',
      texto:
        'Encontro individual de 1h30, ao vivo pelo Zoom, com exemplos da rotina de escritório.',
    },
    {
      titulo: 'Receba o seu material',
      texto:
        'Depois do encontro, um material com o conteúdo do tema e os pontos trabalhados com você.',
    },
  ],
} as const

export const O_QUE_MUDA = {
  /** Duas frases curtas, uma por linha. */
  titulo: ['Não é mais uma videoaula.', 'Não é mais um PDF.'],
  texto: [
    'É um encontro individual em que a Gabriela conhece a sua dificuldade e trabalha diretamente nela.',
    'O material vem depois, preparado a partir do que foi trabalhado com você, para relembrar e consultar sempre que precisar. E ele é seu.',
  ],
} as const

export const APLICACAO_PRATICA = {
  titulo: 'O que você leva e aplica já',
  itens: [
    'Um caso real da rotina de escritório, trabalhado com você.',
    'O passo a passo do que fazer na prática com o seu cliente.',
    'Um material feito a partir da sua dúvida, para consultar na hora que precisar.',
    'Cada encontro termina com algo que você consegue aplicar.',
  ],
} as const

export const MODULOS_TEXTOS = {
  titulo: 'Aprenda por tema, de acordo com a sua necessidade.',
  tituloComplementares: 'Temas complementares',
  introComplementares: 'Para encontros pontuais.',
  verConteudos: 'Ver conteúdos',
  ocultarConteudos: 'Ocultar conteúdos',
} as const

export const MATERIAL_TEXTOS = {
  titulo: 'Você leva o aprendizado para além do encontro.',
} as const

export type FormatoDeMentoria = {
  nome: string
  encontros: number
  /** Valor em reais, para a tela e para os dados estruturados. */
  valor: number
  destaque?: string
}

/** Formatos e valores (encarte). A venda é feita pela Gabriela, pelo WhatsApp. */
export const FORMATOS: readonly FormatoDeMentoria[] = [
  { nome: 'Mentoria individual', encontros: 1, valor: 150 },
  { nome: 'Treinamento específico', encontros: 2, valor: 270 },
  { nome: 'Pacote de mentoria', encontros: 4, valor: 500, destaque: 'Mais completo' },
]

export const FORMATOS_TEXTOS = {
  titulo: 'Escolha o formato ideal para você.',
  duracao: '1h30',
  cobranca: 'Cobrança por encontro ou pacote, sem mensalidade.',
  escopo: 'Os encontros podem abordar um ou mais temas, conforme o combinado antes do agendamento.',
  pagamento: 'As formas de pagamento são combinadas com a Gabriela, pelo WhatsApp.',
} as const

export const SOBRE = {
  titulo: 'Quem está à frente da GESCOMP Ensina?',
  nome: 'Gabriela do Nascimento Vieira',
  cargo: 'Contadora',
  registro: 'CRC-SE 009186/SE',
  anosDeAtuacao: 12,
  texto: [
    'Sou Gabriela Vieira, fundadora da GESCOMP. Tenho experiência prática na rotina de escritório e no atendimento a empresas.',
    'À frente do meu próprio escritório, também desenvolvo um trabalho de mentoria e parcerias com profissionais da contabilidade que buscam ampliar os seus conhecimentos.',
  ],
} as const

export type Pergunta = { pergunta: string; resposta: string }

export const PERGUNTAS: readonly Pergunta[] = [
  {
    pergunta: 'Isso não é só mais um PDF?',
    resposta:
      'A Gabriela trabalha a sua dificuldade durante um encontro individual e ao vivo. Depois, você recebe material preparado a partir do que foi visto com você, para consultar e aplicar.',
  },
  {
    pergunta: 'A mentoria é gravada?',
    resposta:
      'Não. O encontro é ao vivo e individual, pelo Zoom. Depois, você recebe um material com o conteúdo trabalhado.',
  },
  { pergunta: 'Quanto tempo dura cada encontro?', resposta: '1h30.' },
  {
    pergunta: 'Em quanto tempo consigo marcar?',
    resposta:
      'Depois do cadastro, você escolhe um dos horários livres na sua área do aluno, normalmente dentro de 7 dias.',
  },
  {
    pergunta: 'Posso escolher mais de um tema?',
    resposta:
      'Sim. Os encontros podem abordar um ou mais temas, conforme o combinado com a Gabriela.',
  },
  {
    pergunta: 'Preciso já ter CRC?',
    resposta: 'Não. A mentoria atende estudantes, recém-formados e profissionais.',
  },
  {
    pergunta: 'Como recebo o material?',
    resposta: 'Na sua área do aluno, para baixar. Você também recebe um aviso por e-mail.',
  },
  {
    pergunta: 'Como funciona o pagamento?',
    resposta: 'A Gabriela combina com você pelo WhatsApp, com Pix ou cartão. Não há mensalidade.',
  },
  {
    pergunta: 'Posso remarcar ou cancelar um encontro?',
    resposta:
      'A definir com a GESCOMP. O que já está combinado fica em [Regras da mentoria](/regras).',
  },
]

export const PERGUNTAS_TEXTOS = { titulo: 'Perguntas frequentes' } as const

export const CHAMADA_FINAL = {
  titulo: 'Vamos aprender fazendo?',
  botao: 'Quero minha mentoria',
  jaSouAluno: 'Já sou aluno(a)? Entrar na área do aluno',
} as const

/** "1 encontro de 1h30", "2 encontros de 1h30". Usado na tela e nos dados estruturados. */
export function descricaoDoFormato(formato: FormatoDeMentoria): string {
  const encontros = formato.encontros === 1 ? 'encontro' : 'encontros'
  return `${formato.encontros} ${encontros} de ${FORMATOS_TEXTOS.duracao}`
}
