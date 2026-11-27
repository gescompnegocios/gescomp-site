/**
 * Módulos, temas complementares e material de apoio da página inicial.
 * Fonte: encarte da GESCOMP Ensina (05-ensina/04-conteudo/modulos-e-temas.md).
 *
 * COMO EDITAR
 * - Cada módulo tem `titulo`, `resumo` (uma linha), `conteudos` (lista que abre em "Ver conteúdos")
 *   e, se houver, `notas` ("Na prática" e "Observação").
 * - Para mudar a ordem, mova o bloco. O número (01, 02...) é calculado pela posição.
 * - Texto simples, sem HTML. Escreva só o que o encarte ou a Gabriela confirmarem.
 *
 * A página inicial usa a tabela `temas` do Supabase. Estes dados são a reserva local quando
 * o catálogo hospedado ainda está carregando ou não pode ser consultado.
 */

export type Modulo = {
  slug?: string
  titulo: string
  resumo: string
  conteudos: readonly string[]
  notas: readonly { rotulo: 'Na prática' | 'Observação'; texto: string }[]
}

export const MODULOS: readonly Modulo[] = [
  {
    titulo: 'Abertura e legalização de empresas',
    resumo: 'Do primeiro contato às etapas de formalização.',
    conteudos: [
      'Como conduzir a conversa inicial e levantar as necessidades do cliente',
      'Natureza jurídica, porte empresarial e enquadramento tributário',
      'Escolha de CNAEs e análise das atividades',
      'Viabilidade, endereço, documentação e etapas de abertura',
      'Como elaborar orçamento e apresentar honorários',
      'Orientações ao cliente após a formalização',
    ],
    notas: [
      {
        rotulo: 'Na prática',
        texto:
          'Aprenda a estruturar o atendimento, identificar o caminho adequado e explicar as etapas ao futuro empresário.',
      },
    ],
  },
  {
    titulo: 'MEI na prática',
    resumo: 'Principais rotinas, obrigações e situações do MEI.',
    conteudos: [
      'Abertura, formalização e orientações iniciais',
      'DAS mensal, DASN-SIMEI e controle do faturamento',
      'Emissão de notas fiscais e contratação de empregado',
      'Parcelamentos, débitos e regularização',
      'Quando ocorre o desenquadramento e como proceder',
      'Transição para ME e reflexos no Simples Nacional',
    ],
    notas: [
      {
        rotulo: 'Na prática',
        texto:
          'Entenda a rotina do MEI e saiba orientar o cliente diante das obrigações e das mudanças de enquadramento.',
      },
    ],
  },
  {
    titulo: 'Simples Nacional',
    resumo: 'Conceitos, enquadramento e procedimentos selecionados.',
    conteudos: [
      'Funcionamento do regime e diferenças entre comércio e serviços',
      'Anexos I, II, III, IV e V e aplicação do Fator R',
      'Alíquota efetiva e segregação de receitas',
      'PGDAS-D: apuração, conferência e transmissão',
      'Pró-labore, INSS e distribuição de lucros',
      'DEFIS, exclusão, impedimentos e regularização',
    ],
    notas: [
      {
        rotulo: 'Na prática',
        texto:
          'Desenvolva o raciocínio para analisar atividades, compreender os anexos e acompanhar a apuração do Simples.',
      },
    ],
  },
  {
    titulo: 'Departamento Pessoal',
    resumo: 'Temas específicos da rotina trabalhista, conforme a necessidade do aluno.',
    conteudos: [
      'Admissão, documentação, registro e eventos do eSocial',
      'Folha de pagamento, adicionais, horas extras e descontos',
      'INSS, FGTS, IRRF e encargos',
      'Férias, terço constitucional e décimo terceiro',
      'Rescisão, aviso-prévio e verbas rescisórias',
      'FGTS Digital, DCTFWeb, fechamento e conferências',
    ],
    notas: [
      {
        rotulo: 'Na prática',
        texto:
          'Explore etapas específicas do Departamento Pessoal e pratique os procedimentos definidos para o encontro.',
      },
      {
        rotulo: 'Observação',
        texto:
          'Para quem já atua no setor ou tem clientes com funcionários e quer entender a folha da admissão ao fechamento mensal, recomenda-se no mínimo 4 encontros.',
      },
    ],
  },
  {
    titulo: 'Emissão de notas fiscais',
    resumo: 'Orientação por operação e assunto, com exemplos práticos.',
    conteudos: [
      'Diferenças entre NFS-e e NF-e',
      'Cadastro de clientes, tomadores e operações',
      'CFOP, CST, CSOSN, códigos de serviço e NBS',
      'Retenções e informações tributárias',
      'Cancelamento, substituição e correção de erros',
      'Cuidados na conferência antes da emissão',
    ],
    notas: [
      {
        rotulo: 'Na prática',
        texto: 'Ganhe mais segurança para orientar clientes e fazer emissões conforme a operação.',
      },
    ],
  },
  {
    titulo: 'Escrituração contábil',
    resumo: 'Fundamentos e procedimentos selecionados da escrituração na prática.',
    conteudos: [
      'Débito, crédito e plano de contas',
      'Classificação de receitas, despesas, ativos e passivos',
      'Lançamentos contábeis e conciliação bancária',
      'Folha, fornecedores, clientes e movimentações financeiras',
      'Balancete, demonstrações e fechamento contábil',
    ],
    notas: [
      {
        rotulo: 'Na prática',
        texto:
          'Compreenda a lógica dos lançamentos e desenvolva uma rotina de escrituração organizada.',
      },
      {
        rotulo: 'Observação',
        texto:
          'Para quem já atua no setor ou tem empresas, recomenda-se no mínimo 4 encontros, a depender do nível de conhecimento.',
      },
    ],
  },
]

export type TemaComplementar = { slug?: string; titulo: string; descricao: string }

/** Temas para encontros pontuais. */
export const TEMAS_COMPLEMENTARES: readonly TemaComplementar[] = [
  {
    titulo: 'Atendimento ao cliente',
    descricao: 'Roteiro de conversa, levantamento de informações e orientação.',
  },
  {
    titulo: 'Honorários contábeis',
    descricao: 'Precificação, proposta comercial e apresentação dos serviços.',
  },
  {
    titulo: 'Regularização de empresas',
    descricao: 'Levantamento de pendências, débitos, parcelamentos e certidões.',
  },
  {
    titulo: 'Obrigações acessórias',
    descricao: 'Visão prática de DEFIS, DCTFWeb, EFD-Reinf, ECF e ECD.',
  },
  {
    titulo: 'Rotina de escritório',
    descricao: 'Organização de documentos, prazos, processos e atendimento.',
  },
  {
    titulo: 'IRPF na prática',
    descricao: 'Documentos, preenchimento, transmissão e acompanhamento.',
  },
]

/** Aviso do encarte: os módulos não são uma formação completa. */
export const AVISO_DOS_MODULOS =
  'Os módulos são recortes de aprendizagem por assunto e não representam, necessariamente, uma formação completa na área. O conteúdo de cada encontro é combinado antes do agendamento.'

/** Material de apoio (encarte). */
export const MATERIAL_DE_APOIO: readonly string[] = [
  'Checklists e roteiros de atendimento',
  'Apostilas e resumos para consulta',
  'Modelos e exemplos didáticos',
  'Exercícios e situações práticas, quando aplicável',
  'Orientações para revisar os procedimentos',
]

export const NOTA_DO_MATERIAL =
  'O material de apoio é específico para o assunto contratado e complementa o encontro.'
