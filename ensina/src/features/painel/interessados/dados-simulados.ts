/**
 * Fichas FICTÍCIAS para o modo de demonstração do painel (`VITE_PAINEL_SIMULADO=true`).
 * Nomes, e-mails (`@example.*`) e números de WhatsApp são inventados e não pertencem a ninguém;
 * nenhum dado real entra aqui (o repositório é público). As datas são relativas a "agora", para a
 * lista sempre ter fichas de hoje, da semana e do mês. Este módulo só é carregado pela simulação.
 */
import type { Lead, StatusDoLead } from './tipos.ts'

const HORA = 3_600_000

type Semente = {
  codigo: string
  nome: string
  telefone: string
  email: string | null
  cidade: string
  uf: string
  perfil: string
  crc: string
  tema: string | null
  temaOutro?: string
  dificuldade: string | null
  quando: string
  investimento: string
  qualificado: boolean
  pontuacao: number
  status: StatusDoLead
  /** Há quantas horas a pessoa respondeu o funil. */
  horasAtras: number
  visto: boolean
  origem?: Record<string, string>
  anotacao?: string
}

const SEMENTES: readonly Semente[] = [
  {
    codigo: 'GE-4F7K',
    nome: 'Mariana Teixeira Lima',
    telefone: '5579900000012',
    email: 'mariana.lima@example.com',
    cidade: 'Aracaju',
    uf: 'SE',
    perfil: 'Já atuo na área contábil',
    crc: 'Sim',
    tema: 'notas-fiscais',
    dificuldade:
      'Emissão de nota para médicos PJ conforme a reforma tributária. Tenho dúvida sobre qual código de serviço usar e como ficam as retenções.',
    quando: 'O quanto antes',
    investimento: 'Sim',
    qualificado: true,
    pontuacao: 100,
    status: 'novo',
    horasAtras: 2,
    visto: false,
    origem: { utm_source: 'instagram', utm_medium: 'social', utm_campaign: 'mentoria-novembro' },
  },
  {
    codigo: 'GE-9PX3',
    nome: 'Rafael Nogueira Prado',
    telefone: '5579900000027',
    email: 'rafael.prado@example.com',
    cidade: 'Nossa Senhora do Socorro',
    uf: 'SE',
    perfil: 'Estudante de Ciências Contábeis',
    crc: 'Não',
    tema: 'mei-na-pratica',
    dificuldade:
      'Quero entender como funciona a DASN-SIMEI e o que acontece quando o MEI passa do limite de faturamento.',
    quando: 'O quanto antes',
    investimento: 'Gostaria de entender melhor as opções',
    qualificado: true,
    pontuacao: 80,
    status: 'novo',
    horasAtras: 5,
    visto: false,
    origem: {
      utm_source: 'instagram',
      utm_medium: 'cpc',
      utm_campaign: 'mentoria-novembro',
      utm_content: 'video-01',
      fbclid: 'fb-fictício',
    },
  },
  {
    codigo: 'GE-K82M',
    nome: 'Camila Ferreira Santos',
    telefone: '5579900000034',
    email: 'camila.santos@example.com',
    cidade: 'Aracaju',
    uf: 'SE',
    perfil: 'Tenho empresa e quero entender a parte contábil',
    crc: 'Não',
    tema: 'simples-nacional',
    dificuldade: 'Não sei se meu negócio deve continuar no Simples.',
    quando: 'Nas próximas semanas',
    investimento: 'Sim',
    qualificado: true,
    pontuacao: 65,
    status: 'novo',
    horasAtras: 20,
    visto: false,
    origem: { utm_source: 'google', utm_medium: 'organico' },
  },
  {
    codigo: 'GE-T6HW',
    nome: 'Lucas Andrade Moura',
    telefone: '5579900000041',
    email: null,
    cidade: 'Estância',
    uf: 'SE',
    perfil: 'Recém-formado(a)',
    crc: 'Em andamento',
    tema: 'departamento-pessoal',
    dificuldade:
      'Cálculo de rescisão e eventos do eSocial. Acabei de entrar num escritório e fico inseguro nas rotinas de folha.',
    quando: 'O quanto antes',
    investimento: 'Sim',
    qualificado: true,
    pontuacao: 100,
    status: 'novo',
    horasAtras: 30,
    visto: true,
    origem: { utm_source: 'indicacao' },
  },
  {
    codigo: 'GE-B35R',
    nome: 'Beatriz Cavalcante Rocha',
    telefone: '5579900000058',
    email: 'beatriz.rocha@example.com',
    cidade: 'Lagarto',
    uf: 'SE',
    perfil: 'Já atuo na área contábil',
    crc: 'Sim',
    tema: 'honorarios-contabeis',
    dificuldade:
      'Como montar uma tabela de honorários e apresentar o orçamento sem perder o cliente na negociação.',
    quando: 'Nas próximas semanas',
    investimento: 'Gostaria de entender melhor as opções',
    qualificado: true,
    pontuacao: 65,
    status: 'em_conversa',
    horasAtras: 52,
    visto: true,
    origem: { utm_source: 'instagram', utm_medium: 'social', utm_campaign: 'mentoria-novembro' },
    anotacao:
      'Conversei por WhatsApp na terça. Quer o pacote de 4 encontros; ficou de me responder até sexta.',
  },
  {
    codigo: 'GE-N7CD',
    nome: 'Thiago Barreto Silva',
    telefone: '5579900000065',
    email: 'thiago.silva@example.com',
    cidade: 'São Cristóvão',
    uf: 'SE',
    perfil: 'Estudante de Ciências Contábeis',
    crc: 'Não',
    tema: 'escrituracao-contabil',
    dificuldade: 'Fechamento do balancete e conciliação contábil no sistema do escritório.',
    quando: 'Ainda estou só pesquisando',
    investimento: 'Não no momento',
    qualificado: false,
    pontuacao: 0,
    status: 'nao_qualificado',
    horasAtras: 70,
    visto: true,
    origem: { utm_source: 'facebook', utm_medium: 'cpc', utm_campaign: 'mentoria-novembro' },
  },
  {
    codigo: 'GE-W2EJ',
    nome: 'Patrícia Gomes Albuquerque',
    telefone: '5579900000072',
    email: 'patricia.gomes@example.com',
    cidade: 'Itabaiana',
    uf: 'SE',
    perfil: 'Tenho empresa e quero entender a parte contábil',
    crc: 'Não',
    tema: null,
    temaOutro: 'Planejamento tributário para clínica de estética',
    dificuldade:
      'Quero saber se compensa mudar de regime tributário e o que precisa mudar na rotina da clínica.',
    quando: 'O quanto antes',
    investimento: 'Sim',
    qualificado: true,
    pontuacao: 100,
    status: 'convite_enviado',
    horasAtras: 96,
    visto: true,
    origem: { utm_source: 'whatsapp', utm_medium: 'status' },
    anotacao: 'Link de cadastro enviado. Pagamento combinado para quinta.',
  },
  {
    codigo: 'GE-H4QY',
    nome: 'Eduardo Pires Menezes',
    telefone: '5579900000089',
    email: 'eduardo.menezes@example.com',
    cidade: 'Aracaju',
    uf: 'SE',
    perfil: 'Já atuo na área contábil',
    crc: 'Sim',
    tema: 'obrigacoes-acessorias',
    dificuldade:
      'Organizar o calendário de obrigações acessórias de vários clientes sem perder prazo.',
    quando: 'Nas próximas semanas',
    investimento: 'Sim',
    qualificado: true,
    pontuacao: 85,
    status: 'cadastrado',
    horasAtras: 190,
    visto: true,
    origem: { utm_source: 'instagram', utm_medium: 'social' },
  },
  {
    codigo: 'GE-S9AM',
    nome: 'Juliana Matos Carvalho',
    telefone: '5579900000096',
    email: 'juliana.carvalho@example.com',
    cidade: 'Propriá',
    uf: 'SE',
    perfil: 'Recém-formado(a)',
    crc: 'Em andamento',
    tema: 'abertura-legalizacao',
    dificuldade: 'Escolha de CNAE e enquadramento na abertura de empresas de serviços.',
    quando: 'Nas próximas semanas',
    investimento: 'Não no momento',
    qualificado: false,
    pontuacao: 45,
    status: 'nao_qualificado',
    horasAtras: 240,
    visto: true,
    origem: { utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'abertura-de-empresas' },
  },
  {
    codigo: 'GE-V5ZE',
    nome: 'Henrique Duarte Sampaio',
    telefone: '5579900000103',
    email: 'henrique.sampaio@example.com',
    cidade: 'Aracaju',
    uf: 'SE',
    perfil: 'Outro',
    crc: 'Não',
    tema: 'irpf-na-pratica',
    dificuldade: 'Declaração de ganho de capital na venda de imóvel e de ações.',
    quando: 'O quanto antes',
    investimento: 'Sim',
    qualificado: true,
    pontuacao: 80,
    status: 'perdido',
    horasAtras: 330,
    visto: true,
    origem: { utm_source: 'instagram', utm_medium: 'social', utm_campaign: 'mentoria-outubro' },
    anotacao: 'Preferiu esperar o próximo semestre.',
  },
  {
    codigo: 'GE-C3RT',
    nome: 'Larissa Vieira Costa',
    telefone: '5579900000110',
    email: 'larissa.costa@example.com',
    cidade: 'Aracaju',
    uf: 'SE',
    perfil: 'Estudante de Ciências Contábeis',
    crc: 'Não',
    tema: 'atendimento-ao-cliente',
    dificuldade:
      'Como conduzir a primeira reunião com um cliente novo e levantar o que ele realmente precisa.',
    quando: 'Nas próximas semanas',
    investimento: 'Gostaria de entender melhor as opções',
    qualificado: true,
    pontuacao: 65,
    status: 'em_conversa',
    horasAtras: 410,
    visto: true,
    origem: { utm_source: 'instagram', utm_medium: 'social' },
  },
  {
    codigo: 'GE-D8JX',
    nome: 'Gustavo Henrique Leal',
    telefone: '5579900000127',
    email: null,
    cidade: 'Nossa Senhora da Glória',
    uf: 'SE',
    perfil: 'Tenho empresa e quero entender a parte contábil',
    crc: 'Não',
    tema: 'regularizacao-de-empresas',
    dificuldade: 'Empresa com pendências na Receita e na prefeitura.',
    quando: 'Ainda estou só pesquisando',
    investimento: 'Gostaria de entender melhor as opções',
    qualificado: false,
    pontuacao: 20,
    status: 'nao_qualificado',
    horasAtras: 520,
    visto: true,
  },
  {
    codigo: 'GE-M6PB',
    nome: 'Aline Nascimento Freitas',
    telefone: '5579900000134',
    email: 'aline.freitas@example.com',
    cidade: 'Aracaju',
    uf: 'SE',
    perfil: 'Já atuo na área contábil',
    crc: 'Sim',
    tema: 'rotina-de-escritorio',
    dificuldade:
      'Organizar a rotina do escritório e distribuir as tarefas da equipe sem retrabalho.',
    quando: 'O quanto antes',
    investimento: 'Sim',
    qualificado: true,
    pontuacao: 100,
    status: 'novo',
    horasAtras: 640,
    visto: true,
    origem: { utm_source: 'youtube', utm_medium: 'video' },
  },
]

/** As fichas fictícias, com `criado_em` relativo a `agora`. */
export function gerarLeadsSimulados(agora: Date = new Date()): Lead[] {
  return SEMENTES.map((s, i) => {
    const criado = new Date(agora.getTime() - s.horasAtras * HORA)
    return {
      id: `00000000-0000-4000-8000-${String(100 + i).padStart(12, '0')}`,
      codigo: s.codigo,
      nome: s.nome,
      whatsapp: s.telefone,
      email: s.email,
      cidade: s.cidade,
      uf: s.uf,
      perfil: s.perfil,
      crc_situacao: s.crc,
      tema_slug: s.tema,
      tema_outro: s.temaOutro ?? null,
      dificuldade: s.dificuldade,
      quando: s.quando,
      investimento: s.investimento,
      qualificado: s.qualificado,
      pontuacao: s.pontuacao,
      status: s.status,
      utm: s.origem ?? {},
      observacoes: s.anotacao ?? null,
      visto_em: s.visto
        ? new Date(criado.getTime() + Math.min(s.horasAtras, 6) * HORA).toISOString()
        : null,
      criado_em: criado.toISOString(),
      atualizado_em: criado.toISOString(),
    }
  })
}
