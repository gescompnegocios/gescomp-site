/**
 * Modelos de e-mail para o aluno: E1, E4, E5, E6, E8, E9 e E10.
 * Os textos vêm de `01-produto/emails.md`, sem acréscimos. Onde o pacote não diz o que fazer
 * (ex.: encontro sem link do Zoom), o texto está marcado com "DECISÃO" e registrado em
 * `docs/ensina/decisoes-tecnicas.md` ou `duvidas.md`.
 *
 * Os nomes das variáveis são os de `emails.md` ({{primeiro_nome}} vira `primeiro_nome`), com
 * estas diferenças: as datas de encontro chegam como instante ISO (`inicio`, `inicio_anterior`)
 * e `data_extenso`, `hora` e `data_curta` são calculadas aqui, no fuso de Brasília.
 */
import { dataExtenso, dataHora, hora } from '../datas.ts'
import { criarIcs, linkGoogleAgenda, NOME_ARQUIVO_ICS } from '../ics.ts'
import { renderizarEmail } from './layout.ts'
import type { Bloco, EmailRenderizado, IdentidadeEmail, Trecho } from './layout.ts'
import { encontrosPorExtenso, exigir, linkUrl, negrito } from './base.ts'
import type { EmailComAnexos } from './base.ts'

// ------------------------------------------------------------------ E1

export interface VariaveisE1 {
  primeiro_nome: string
  tema: string
  formato: string
  encontros_total: number
  url_login: string
  email: string
  /** Prazo para agendar, já no formato dd/mm/aaaa. */
  prazo_agendamento: string
  link_whatsapp: string
  url_regras: string
  identidade?: IdentidadeEmail
}

/** E1. Boas-vindas (aluno, logo após o cadastro). */
export function emailBoasVindas(v: VariaveisE1): EmailRenderizado {
  const { identidade, ...obrigatorias } = v
  exigir('E1', { ...obrigatorias })
  const blocos: Bloco[] = [
    { tipo: 'paragrafo', trechos: [`Olá, ${v.primeiro_nome}!`] },
    {
      tipo: 'paragrafo',
      trechos: [
        'Seu cadastro na ',
        negrito('GESCOMP Ensina'),
        ' foi concluído. Que bom ter você aqui!',
      ],
    },
    { tipo: 'titulo', texto: 'O que você contratou' },
    {
      tipo: 'lista',
      itens: [
        [`Tema: ${v.tema}`],
        [
          `Formato: ${v.formato} (${encontrosPorExtenso(v.encontros_total)} de 1h30, ao vivo e individual)`,
        ],
      ],
    },
    { tipo: 'titulo', texto: 'Como acessar a sua área do aluno' },
    {
      tipo: 'lista',
      itens: [
        ['Endereço: ', linkUrl(v.url_login)],
        [`E-mail de acesso: ${v.email}`],
        [
          'Senha: a que você criou no cadastro. Se esquecer, use "Esqueci a senha" na tela de entrada.',
        ],
      ],
    },
    { tipo: 'botoes', botoes: [{ rotulo: 'Entrar na área do aluno', url: v.url_login }] },
    { tipo: 'titulo', texto: 'Como funciona, passo a passo' },
    {
      tipo: 'passos',
      itens: [
        [
          negrito('Agende o seu encontro.'),
          ` Na área do aluno, clique em "Agendar meu encontro" e escolha um dos horários livres da Gabriela. O ideal é agendar até ${v.prazo_agendamento}.`,
        ],
        [
          negrito('Receba a confirmação.'),
          ' Você recebe um e-mail com a data, o horário e o link do Zoom, e pode salvar o encontro na agenda do celular.',
        ],
        [
          negrito('Participe do encontro.'),
          ' No dia, entre pelo botão "Entrar no Zoom" na área do aluno ou pelo link do e-mail. Enviamos um lembrete 24 horas antes. O encontro é ao vivo, individual, com 1h30 de duração, e não é gravado. Tenha à mão as suas dúvidas e, se quiser, exemplos do seu dia a dia.',
        ],
        [
          negrito('Receba o seu material.'),
          ' Depois do encontro, a Gabriela prepara o material com o conteúdo do tema e os pontos trabalhados com você. Ele fica disponível para baixar em "Materiais" na área do aluno, e você recebe um aviso por e-mail. O material é seu.',
        ],
      ],
    },
    { tipo: 'titulo', texto: 'O que você encontra na área do aluno' },
    {
      tipo: 'lista',
      itens: [
        ['Sua mentoria: tema, formato e progresso dos encontros.'],
        ['Agendamento e próximo encontro, com o link do Zoom.'],
        ['Materiais para baixar.'],
        ['Seus dados, que você pode atualizar quando precisar.'],
      ],
    },
    {
      tipo: 'paragrafo',
      trechos: [
        negrito('Precisa remarcar ou tem alguma dúvida?'),
        ' Fale com a Gabriela pelo WhatsApp: ',
        linkUrl(v.link_whatsapp),
      ],
    },
    { tipo: 'paragrafo', trechos: ['As regras da mentoria estão em ', linkUrl(v.url_regras), '.'] },
    { tipo: 'paragrafo', trechos: ['Até breve!'] },
    { tipo: 'paragrafo', trechos: [negrito('Gabriela Vieira'), '\nGESCOMP Ensina'] },
  ]
  return renderizarEmail({
    assunto: `Bem-vindo(a) à GESCOMP Ensina, ${v.primeiro_nome}! Veja como funciona`,
    preheader: 'Seu cadastro foi concluído. Veja como agendar o seu encontro.',
    blocos,
    linkWhatsapp: v.link_whatsapp,
    identidade,
  })
}

// ------------------------------------------------------------------ E4

export interface VariaveisE4 {
  primeiro_nome: string
  tema: string
  url_cadastro: string
  /** Validade do link, já formatada (ex.: 26/11/2026). */
  validade: string
  link_whatsapp: string
  identidade?: IdentidadeEmail
}

/** E4. Lembrete de cadastro não concluído (aluno, 48 horas depois do link, uma vez só). */
export function emailLembreteCadastro(v: VariaveisE4): EmailRenderizado {
  const { identidade, ...obrigatorias } = v
  exigir('E4', obrigatorias)
  return renderizarEmail({
    assunto: `Falta pouco, ${v.primeiro_nome}: conclua seu cadastro na GESCOMP Ensina`,
    preheader: `Seu acesso à mentoria de ${v.tema} está esperando por você.`,
    linkWhatsapp: v.link_whatsapp,
    identidade: v.identidade,
    blocos: [
      {
        tipo: 'paragrafo',
        trechos: [
          `Olá, ${v.primeiro_nome}! Seu acesso à mentoria de `,
          negrito(v.tema),
          ' está esperando por você. Leva 2 minutinhos:',
        ],
      },
      { tipo: 'botoes', botoes: [{ rotulo: 'Concluir meu cadastro', url: v.url_cadastro }] },
      {
        tipo: 'paragrafo',
        trechos: [`O link vale até ${v.validade}. Se expirar, é só pedir um novo à Gabriela.`],
      },
    ],
  })
}

// ------------------------------------------------------------------ E5 e E6

interface DadosDoEncontro {
  /** Id do encontro: vira o UID do .ics. */
  id_encontro: string
  /** Início do encontro (ISO 8601, com fuso ou Z). */
  inicio: string
  /** Fim do encontro; sem ele, 90 minutos depois do início. */
  fim?: string | null
  /** `encontros.remarcacoes`: vira o SEQUENCE do .ics. */
  remarcacoes: number
  tema: string
  numero: number
  encontros_total: number
  /** Link do Zoom. Pode faltar se a Gabriela ainda não informou. */
  link_reuniao?: string | null
  url_area_aluno: string
  link_whatsapp: string
  identidade?: IdentidadeEmail
  /** Para testes: fixa o DTSTAMP do .ics. */
  gerado_em?: string
}

function linhaZoom(link: string | null | undefined, whats: string): Trecho[] {
  // DECISÃO (duvidas.md): se não há link, o e-mail diz isso e aponta o WhatsApp, sem prometer prazo.
  if (link) return ['Link do Zoom: ', linkUrl(link)]
  return ['Link do Zoom: ainda não informado. Fale com a Gabriela pelo WhatsApp: ', linkUrl(whats)]
}

function dadosIcs(v: DadosDoEncontro) {
  return {
    id: v.id_encontro,
    tema: v.tema,
    inicio: v.inicio,
    fim: v.fim ?? null,
    remarcacoes: v.remarcacoes,
    linkReuniao: v.link_reuniao ?? null,
    urlAreaAluno: v.url_area_aluno,
    numero: v.numero,
    encontrosTotal: v.encontros_total,
    ...(v.gerado_em ? { geradoEm: v.gerado_em } : {}),
  }
}

export type VariaveisE5 = DadosDoEncontro

/** E5. Encontro confirmado (aluno), com o `encontro.ics` em anexo. */
export function emailEncontroConfirmado(v: VariaveisE5): EmailComAnexos {
  exigir('E5', {
    id_encontro: v.id_encontro,
    inicio: v.inicio,
    tema: v.tema,
    numero: v.numero,
    encontros_total: v.encontros_total,
    url_area_aluno: v.url_area_aluno,
    link_whatsapp: v.link_whatsapp,
  })
  const dia = dataExtenso(v.inicio)
  const h = hora(v.inicio)
  const ics = dadosIcs(v)
  const email = renderizarEmail({
    assunto: `Encontro confirmado: ${dia} às ${h}`,
    preheader: `${dia} às ${h} (horário de Brasília), com a Gabriela.`,
    linkWhatsapp: v.link_whatsapp,
    identidade: v.identidade,
    blocos: [
      {
        tipo: 'paragrafo',
        trechos: ['Seu encontro de ', negrito(v.tema), ' com a Gabriela está marcado.'],
      },
      {
        tipo: 'lista',
        itens: [
          [`Data: ${dia} · Horário: ${h} (horário de Brasília) · Duração: 1h30`],
          [`Encontro ${v.numero} de ${v.encontros_total}`],
          linhaZoom(v.link_reuniao, v.link_whatsapp),
        ],
      },
      {
        tipo: 'botoes',
        botoes: [
          { rotulo: 'Ver na área do aluno', url: v.url_area_aluno },
          { rotulo: 'Adicionar ao Google Agenda', url: linkGoogleAgenda(ics) },
        ],
      },
      { tipo: 'paragrafo', trechos: [`Anexo: ${NOME_ARQUIVO_ICS}`] },
      {
        tipo: 'paragrafo',
        trechos: [
          'Precisa remarcar? Fale com a Gabriela pelo WhatsApp: ',
          linkUrl(v.link_whatsapp),
        ],
      },
    ],
  })
  return { ...email, anexos: [{ nome: NOME_ARQUIVO_ICS, conteudo: criarIcs(ics) }] }
}

export interface VariaveisE6 extends DadosDoEncontro {
  /** Início anterior (ISO). Se não houver histórico, a linha "Antes" é omitida. */
  inicio_anterior?: string | null
}

/** E6. Encontro remarcado (aluno), com o `encontro.ics` atualizado (mesmo UID, SEQUENCE maior). */
export function emailEncontroRemarcado(v: VariaveisE6): EmailComAnexos {
  exigir('E6', {
    id_encontro: v.id_encontro,
    inicio: v.inicio,
    tema: v.tema,
    numero: v.numero,
    encontros_total: v.encontros_total,
    url_area_aluno: v.url_area_aluno,
    link_whatsapp: v.link_whatsapp,
  })
  const dia = dataExtenso(v.inicio)
  const h = hora(v.inicio)
  const itens: Trecho[][] = []
  if (v.inicio_anterior) itens.push(['Antes: ', { riscado: dataHora(v.inicio_anterior) }])
  itens.push([negrito(`Agora: ${dia} às ${h}`)])
  itens.push(linhaZoom(v.link_reuniao, v.link_whatsapp))
  const email = renderizarEmail({
    assunto: `Seu encontro mudou para ${dia} às ${h}`,
    preheader: `A Gabriela remarcou o seu encontro de ${v.tema}.`,
    linkWhatsapp: v.link_whatsapp,
    identidade: v.identidade,
    blocos: [
      {
        tipo: 'paragrafo',
        trechos: ['A Gabriela remarcou o seu encontro de ', negrito(v.tema), '.'],
      },
      { tipo: 'lista', itens },
      { tipo: 'paragrafo', trechos: [`Anexo: ${NOME_ARQUIVO_ICS} atualizado.`] },
    ],
  })
  return { ...email, anexos: [{ nome: NOME_ARQUIVO_ICS, conteudo: criarIcs(dadosIcs(v)) }] }
}

// ------------------------------------------------------------------ E8

export interface VariaveisE8 {
  tema: string
  inicio: string
  link_reuniao?: string | null
  link_whatsapp: string
  identidade?: IdentidadeEmail
}

/** E8. Lembrete de 24 horas (aluno). */
export function emailLembrete24h(v: VariaveisE8): EmailRenderizado {
  exigir('E8', { tema: v.tema, inicio: v.inicio, link_whatsapp: v.link_whatsapp })
  const dia = dataExtenso(v.inicio)
  const h = hora(v.inicio)
  const blocos: Bloco[] = [
    {
      tipo: 'paragrafo',
      trechos: [`Amanhã, ${dia}, às ${h}, é o seu encontro de `, negrito(v.tema), '.'],
    },
  ]
  if (v.link_reuniao) {
    blocos.push({ tipo: 'botoes', botoes: [{ rotulo: 'Entrar no Zoom', url: v.link_reuniao }] })
  } else {
    blocos.push({ tipo: 'paragrafo', trechos: linhaZoom(null, v.link_whatsapp) })
  }
  blocos.push({
    tipo: 'paragrafo',
    trechos: ['Dica: separe as suas dúvidas e, se quiser, exemplos reais do seu dia a dia.'],
  })
  return renderizarEmail({
    assunto: `Amanhã: seu encontro da GESCOMP Ensina às ${h}`,
    preheader: `Amanhã, ${dia}, às ${h}: seu encontro de ${v.tema}.`,
    blocos,
    linkWhatsapp: v.link_whatsapp,
    identidade: v.identidade,
  })
}

// ------------------------------------------------------------------ E9

export interface VariaveisE9 {
  tema: string
  titulo_material: string
  url_materiais: string
  link_whatsapp: string
  identidade?: IdentidadeEmail
}

/** E9. Material disponível (aluno). */
export function emailMaterialDisponivel(v: VariaveisE9): EmailRenderizado {
  const { identidade, ...obrigatorias } = v
  exigir('E9', obrigatorias)
  return renderizarEmail({
    assunto: `Seu material de ${v.tema} está disponível`,
    preheader: `A Gabriela enviou o material: ${v.titulo_material}.`,
    linkWhatsapp: v.link_whatsapp,
    identidade: v.identidade,
    blocos: [
      {
        tipo: 'paragrafo',
        trechos: [
          'A Gabriela enviou o material do seu encontro: ',
          negrito(v.titulo_material),
          '.',
        ],
      },
      { tipo: 'botoes', botoes: [{ rotulo: 'Baixar na área do aluno', url: v.url_materiais }] },
      {
        tipo: 'paragrafo',
        trechos: ['O material é seu: guarde para revisar sempre que precisar.'],
      },
    ],
  })
}

// ------------------------------------------------------------------ E10

export interface VariaveisE10 {
  tema: string
  formato: string
  /** Endereço da área do aluno (DECISÃO: o botão não está no texto do pacote). */
  url_login: string
  link_whatsapp: string
  identidade?: IdentidadeEmail
}

/** E10. Nova contratação (aluno que já tem conta). */
export function emailNovaContratacao(v: VariaveisE10): EmailRenderizado {
  const { identidade, ...obrigatorias } = v
  exigir('E10', obrigatorias)
  return renderizarEmail({
    assunto: `Nova mentoria liberada: ${v.tema}`,
    preheader: 'Sua nova mentoria já está na sua área do aluno.',
    linkWhatsapp: v.link_whatsapp,
    identidade: v.identidade,
    blocos: [
      {
        tipo: 'paragrafo',
        trechos: [
          'Sua nova mentoria (',
          negrito(v.tema),
          `, ${v.formato}) já está na sua área do aluno. É só entrar e agendar.`,
        ],
      },
      { tipo: 'botoes', botoes: [{ rotulo: 'Entrar na área do aluno', url: v.url_login }] },
    ],
  })
}
