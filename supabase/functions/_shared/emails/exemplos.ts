/**
 * Dados FICTÍCIOS para testar e pré-visualizar os modelos (`npm run emails:preview` no `ensina/`).
 * Nenhuma pessoa, telefone ou e-mail aqui existe; os endereços usam domínios reservados (example.com).
 */
import {
  emailBoasVindas,
  emailEncontroAgendadoPeloAluno,
  emailEncontroConfirmado,
  emailEncontroRemarcado,
  emailLembrete24h,
  emailLembreteCadastro,
  emailMaterialDisponivel,
  emailNovaContratacao,
  emailNovoAluno,
  emailNovoInteressado,
} from './index.ts'
import type { EmailRenderizado } from './index.ts'
import type { AnexoEmail } from '../resend.ts'

export const SITE = 'https://ensina.gescompnegocios.com.br'
export const WHATSAPP_FICTICIO = 'https://wa.me/5500000000000'
export const ID_ENCONTRO_FICTICIO = '00000000-0000-4000-8000-000000000001'

export interface ExemploDeEmail {
  codigo: string
  nome: string
  email: EmailRenderizado
  anexos: AnexoEmail[]
  /** Valores que obrigatoriamente aparecem no assunto, HTML e/ou texto. */
  deveConter: string[]
  /** Valores que, pelo texto do pacote, só aparecem no assunto. */
  noAssunto?: string[]
}

export function montarExemplos(): ExemploDeEmail[] {
  const base = { link_whatsapp: WHATSAPP_FICTICIO }
  const encontro = {
    id_encontro: ID_ENCONTRO_FICTICIO,
    inicio: '2026-11-25T22:00:00Z', // 19:00 em Brasília
    tema: 'Folha de Pagamento (exemplo)',
    numero: 2,
    encontros_total: 3,
    link_reuniao: 'https://zoom.example.com/j/0000000000',
    url_area_aluno: `${SITE}/aluno`,
    gerado_em: '2026-11-20T12:00:00Z',
    ...base,
  }

  const e5 = emailEncontroConfirmado({ ...encontro, remarcacoes: 0 })
  const e6 = emailEncontroRemarcado({
    ...encontro,
    inicio: '2026-11-26T21:00:00Z', // 18:00 em Brasília
    inicio_anterior: '2026-11-25T22:00:00Z',
    remarcacoes: 1,
  })

  return [
    {
      codigo: 'E1',
      nome: 'boas-vindas',
      email: emailBoasVindas({
        primeiro_nome: 'Maria',
        tema: 'Folha de Pagamento (exemplo)',
        formato: 'Mentoria de 3 encontros (exemplo)',
        encontros_total: 3,
        url_login: `${SITE}/entrar`,
        email: 'aluna@example.com',
        prazo_agendamento: '02/12/2026',
        url_regras: `${SITE}/regras`,
        ...base,
      }),
      anexos: [],
      deveConter: [
        'Maria',
        'Folha de Pagamento (exemplo)',
        'Mentoria de 3 encontros (exemplo)',
        '3 encontros de 1h30',
        `${SITE}/entrar`,
        'aluna@example.com',
        '02/12/2026',
        `${SITE}/regras`,
        WHATSAPP_FICTICIO,
      ],
    },
    {
      codigo: 'E2',
      nome: 'novo-aluno',
      email: emailNovoAluno({
        nome: 'Maria Exemplo',
        tema: 'Folha de Pagamento (exemplo)',
        formato: 'Mentoria de 3 encontros (exemplo)',
        valor: 'R$ 100,00',
        forma_pagamento: 'InfinitePay',
        data_pagamento: '18/11/2026',
        whatsapp: '(00) 90000-0000',
        email: 'aluna@example.com',
        dificuldade: 'Tenho dúvida sobre o cálculo de férias proporcionais.',
        url_ficha: `${SITE}/painel/alunos/${ID_ENCONTRO_FICTICIO}`,
        ...base,
      }),
      anexos: [],
      deveConter: [
        'Maria Exemplo',
        'Folha de Pagamento (exemplo)',
        'R$ 100,00',
        'InfinitePay',
        '18/11/2026',
        '(00) 90000-0000',
        'aluna@example.com',
        'cálculo de férias proporcionais',
        `${SITE}/painel/alunos/${ID_ENCONTRO_FICTICIO}`,
      ],
    },
    {
      codigo: 'E3',
      nome: 'novo-interessado',
      email: emailNovoInteressado({
        nome: 'João Exemplo',
        tema: 'Rotinas de Departamento Pessoal (exemplo)',
        codigo: 'GE-ABCD',
        perfil: 'Atuando na área (exemplo)',
        quando: 'Agora, quero começar logo (exemplo)',
        dificuldade: 'Quero entender melhor o eSocial.',
        url_interessado: `${SITE}/painel/interessados`,
        link_whatsapp_lead: 'https://wa.me/5500000000001',
        ...base,
      }),
      anexos: [],
      noAssunto: ['João Exemplo', 'Rotinas de Departamento Pessoal (exemplo)'],
      deveConter: [
        'GE-ABCD',
        'Atuando na área (exemplo)',
        'Agora, quero começar logo (exemplo)',
        'Quero entender melhor o eSocial.',
        `${SITE}/painel/interessados`,
        'https://wa.me/5500000000001',
      ],
    },
    {
      codigo: 'E4',
      nome: 'lembrete-cadastro',
      email: emailLembreteCadastro({
        primeiro_nome: 'Maria',
        tema: 'Folha de Pagamento (exemplo)',
        url_cadastro: `${SITE}/cadastro/TOKEN-DE-EXEMPLO`,
        validade: '26/11/2026',
        ...base,
      }),
      anexos: [],
      deveConter: [
        'Maria',
        'Folha de Pagamento (exemplo)',
        `${SITE}/cadastro/TOKEN-DE-EXEMPLO`,
        '26/11/2026',
      ],
    },
    {
      codigo: 'E5',
      nome: 'encontro-confirmado',
      email: e5,
      anexos: e5.anexos,
      deveConter: [
        'quarta-feira, 25 de novembro de 2026',
        '19:00',
        'Folha de Pagamento (exemplo)',
        'Encontro 2 de 3',
        'https://zoom.example.com/j/0000000000',
        `${SITE}/aluno`,
        'https://calendar.google.com/calendar/render',
        'encontro.ics',
      ],
    },
    {
      codigo: 'E6',
      nome: 'encontro-remarcado',
      email: e6,
      anexos: e6.anexos,
      deveConter: [
        'quinta-feira, 26 de novembro de 2026',
        '18:00',
        '25/11/2026 às 19:00',
        'Folha de Pagamento (exemplo)',
        'https://zoom.example.com/j/0000000000',
        'encontro.ics',
      ],
    },
    {
      codigo: 'E7',
      nome: 'encontro-agendado-pelo-aluno',
      email: emailEncontroAgendadoPeloAluno({
        nome: 'Maria Exemplo',
        tema: 'Folha de Pagamento (exemplo)',
        inicio: '2026-11-25T22:00:00Z',
        numero: 2,
        encontros_total: 3,
        url_agenda: `${SITE}/painel/agenda`,
        ...base,
      }),
      anexos: [],
      deveConter: [
        'Maria Exemplo',
        '25/11/2026',
        '19:00',
        'Folha de Pagamento (exemplo)',
        'Encontro 2 de 3',
        `${SITE}/painel/agenda`,
      ],
    },
    {
      codigo: 'E8',
      nome: 'lembrete-24h',
      email: emailLembrete24h({
        tema: 'Folha de Pagamento (exemplo)',
        inicio: '2026-11-25T22:00:00Z',
        link_reuniao: 'https://zoom.example.com/j/0000000000',
        ...base,
      }),
      anexos: [],
      deveConter: [
        'quarta-feira, 25 de novembro de 2026',
        '19:00',
        'Folha de Pagamento (exemplo)',
        'https://zoom.example.com/j/0000000000',
      ],
    },
    {
      codigo: 'E9',
      nome: 'material-disponivel',
      email: emailMaterialDisponivel({
        tema: 'Folha de Pagamento (exemplo)',
        titulo_material: 'Apostila do encontro 2 (exemplo)',
        url_materiais: `${SITE}/aluno/materiais`,
        ...base,
      }),
      anexos: [],
      noAssunto: ['Folha de Pagamento (exemplo)'],
      deveConter: ['Apostila do encontro 2 (exemplo)', `${SITE}/aluno/materiais`],
    },
    {
      codigo: 'E10',
      nome: 'nova-contratacao',
      email: emailNovaContratacao({
        tema: 'Rotinas de Departamento Pessoal (exemplo)',
        formato: 'Mentoria de 1 encontro (exemplo)',
        url_login: `${SITE}/entrar`,
        ...base,
      }),
      anexos: [],
      deveConter: [
        'Rotinas de Departamento Pessoal (exemplo)',
        'Mentoria de 1 encontro (exemplo)',
        `${SITE}/entrar`,
      ],
    },
  ]
}
