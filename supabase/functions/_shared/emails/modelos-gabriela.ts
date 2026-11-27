/**
 * Modelos de e-mail para a Gabriela: E2, E3 e E7. Textos de `01-produto/emails.md`.
 * O texto vindo do aluno (nome, dificuldade) é escapado pelo layout e cortado aqui.
 */
import { dataCurta, hora } from '../datas.ts'
import { limitar, limparBloco, limparLinha } from '../texto.ts'
import { renderizarEmail } from './layout.ts'
import type { Bloco, EmailRenderizado, IdentidadeEmail, Trecho } from './layout.ts'
import { exigir, negrito } from './base.ts'

const MAX_NOME = 120
const MAX_DIFICULDADE = 1000

function dificuldade(valor: string | null | undefined): Trecho[][] {
  const texto = valor ? limitar(limparBloco(valor), MAX_DIFICULDADE) : ''
  return texto ? [[`Dificuldade: "${texto}"`]] : []
}

// ------------------------------------------------------------------ E2

export interface VariaveisE2 {
  nome: string
  tema: string
  formato: string
  /** Valor já formatado (ex.: R$ 100,00). */
  valor: string
  forma_pagamento: string
  /** Data do pagamento informada pela Gabriela (dd/mm/aaaa). Opcional. */
  data_pagamento?: string | null
  whatsapp: string
  email: string
  dificuldade?: string | null
  url_ficha: string
  link_whatsapp: string
  identidade?: IdentidadeEmail
}

/** E2. Novo aluno cadastrado (Gabriela). */
export function emailNovoAluno(v: VariaveisE2): EmailRenderizado {
  exigir('E2', {
    nome: v.nome,
    tema: v.tema,
    formato: v.formato,
    valor: v.valor,
    forma_pagamento: v.forma_pagamento,
    whatsapp: v.whatsapp,
    email: v.email,
    url_ficha: v.url_ficha,
    link_whatsapp: v.link_whatsapp,
  })
  const nome = limitar(limparLinha(v.nome), MAX_NOME)
  const pagamento = v.data_pagamento
    ? `${v.forma_pagamento}, ${v.data_pagamento}`
    : v.forma_pagamento
  const itens: Trecho[][] = [
    [`Tema: ${v.tema} · Formato: ${v.formato} · Valor: ${v.valor} (${pagamento})`],
    [`WhatsApp: ${v.whatsapp} · E-mail: ${v.email}`],
    ...dificuldade(v.dificuldade),
  ]
  return renderizarEmail({
    assunto: `Novo aluno: ${nome} (${v.tema})`,
    preheader: `${nome} concluiu o cadastro.`,
    linkWhatsapp: v.link_whatsapp,
    identidade: v.identidade,
    blocos: [
      { tipo: 'paragrafo', trechos: [negrito(nome), ' concluiu o cadastro.'] },
      { tipo: 'lista', itens },
      { tipo: 'botoes', botoes: [{ rotulo: 'Abrir ficha no painel', url: v.url_ficha }] },
    ],
  })
}

// ------------------------------------------------------------------ E3

export interface VariaveisE3 {
  nome: string
  tema: string
  codigo: string
  perfil: string
  quando: string
  dificuldade?: string | null
  url_interessado: string
  link_whatsapp_lead: string
  link_whatsapp: string
  identidade?: IdentidadeEmail
}

/** E3. Novo interessado qualificado (Gabriela, opcional, liga/desliga nas configurações). */
export function emailNovoInteressado(v: VariaveisE3): EmailRenderizado {
  exigir('E3', {
    nome: v.nome,
    tema: v.tema,
    codigo: v.codigo,
    perfil: v.perfil,
    quando: v.quando,
    url_interessado: v.url_interessado,
    link_whatsapp_lead: v.link_whatsapp_lead,
    link_whatsapp: v.link_whatsapp,
  })
  const nome = limitar(limparLinha(v.nome), MAX_NOME)
  const blocos: Bloco[] = [
    {
      tipo: 'paragrafo',
      trechos: [`Código ${v.codigo} · Perfil: ${v.perfil} · Quando: ${v.quando}`],
    },
  ]
  for (const item of dificuldade(v.dificuldade)) blocos.push({ tipo: 'paragrafo', trechos: item })
  blocos.push({
    tipo: 'botoes',
    botoes: [
      { rotulo: 'Abrir no painel', url: v.url_interessado },
      { rotulo: 'WhatsApp', url: v.link_whatsapp_lead },
    ],
  })
  return renderizarEmail({
    assunto: `Novo interessado: ${nome} (${v.tema})`,
    preheader: `Código ${v.codigo} · ${v.perfil}`,
    linkWhatsapp: v.link_whatsapp,
    identidade: v.identidade,
    blocos,
  })
}

// ------------------------------------------------------------------ E7

export interface VariaveisE7 {
  nome: string
  tema: string
  /** Início do encontro (ISO 8601). */
  inicio: string
  numero: number
  encontros_total: number
  url_agenda: string
  link_whatsapp: string
  identidade?: IdentidadeEmail
}

/**
 * E7. Encontro agendado pelo aluno (Gabriela).
 * O pacote só define o assunto. DECISÃO (duvidas.md): o corpo repete os dados do encontro, no
 * mesmo estilo do E5, e traz um botão para a agenda do painel. Sujeito à aprovação da Gabriela.
 */
export function emailEncontroAgendadoPeloAluno(v: VariaveisE7): EmailRenderizado {
  const { identidade, ...obrigatorias } = v
  exigir('E7', obrigatorias)
  const nome = limitar(limparLinha(v.nome), MAX_NOME)
  const dia = dataCurta(v.inicio)
  const h = hora(v.inicio)
  return renderizarEmail({
    assunto: `Encontro agendado: ${nome} em ${dia} às ${h}`,
    preheader: `${nome} escolheu um horário pela área do aluno.`,
    linkWhatsapp: v.link_whatsapp,
    identidade: v.identidade,
    blocos: [
      { tipo: 'paragrafo', trechos: [negrito(nome), ' agendou um encontro pela área do aluno.'] },
      {
        tipo: 'lista',
        itens: [
          [`Tema: ${v.tema}`],
          [`Data: ${dia} · Horário: ${h} (horário de Brasília) · Duração: 1h30`],
          [`Encontro ${v.numero} de ${v.encontros_total}`],
        ],
      },
      { tipo: 'botoes', botoes: [{ rotulo: 'Abrir na agenda do painel', url: v.url_agenda }] },
    ],
  })
}
