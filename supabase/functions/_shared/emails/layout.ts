/**
 * Layout base dos e-mails da GESCOMP Ensina: HTML e versão em texto a partir dos mesmos blocos.
 *
 * Compatível com Gmail (computador e celular) e Outlook (motor do Word):
 *  - só tabelas, CSS inline, logo HTTPS com texto alternativo, sem fontes da web;
 *  - largura 600 px (atributo `width`) que encolhe no celular (`max-width` + `width:100%`);
 *  - botão "à prova de Outlook": a cor de fundo e o espaçamento ficam na célula da tabela;
 *  - cores reais do site contábil (D-003): petróleo escuro #003F4A, laranja #F28A1E com texto
 *    #003F4A (contraste AA), fundo #F1F5F4, texto #12292D.
 * Todo texto vindo de pessoas é escapado aqui; os modelos nunca montam HTML na mão.
 */
import { escaparHtml, limparBloco, limparLinha, urlSegura } from '../texto.ts'

export const CORES = {
  petroleoEscuro: '#003F4A',
  petroleo: '#0B5963',
  laranja: '#F28A1E',
  ambar: '#FFB547',
  fundo: '#F1F5F4',
  superficie: '#FFFFFF',
  texto: '#12292D',
  textoSecundario: '#45585B',
  borda: '#BFE6E2',
  linha: '#D6E4E4',
} as const

const FAMILIA_FONTE = 'Arial, Helvetica, sans-serif'


/** Trecho de texto corrido. Texto puro é sempre escapado. */
export type Trecho =
  string | { negrito: string } | { riscado: string } | { link: { texto: string; url: string } }

export interface BotaoEmail {
  rotulo: string
  url: string
  /** Padrão: o primeiro botão do grupo é o principal (laranja); os demais são secundários. */
  principal?: boolean
}

export type Bloco =
  | { tipo: 'paragrafo'; trechos: Trecho[] }
  | { tipo: 'titulo'; texto: string }
  | { tipo: 'lista'; itens: Trecho[][] }
  | { tipo: 'passos'; itens: Trecho[][] }
  | { tipo: 'botoes'; botoes: BotaoEmail[] }

export interface IdentidadeEmail {
  nome: string
  razaoSocial: string
  cnpj: string
}
export interface ConteudoEmail {
  assunto: string
  /** Frase curta que aparece na lista de e-mails, depois do assunto. */
  preheader: string
  blocos: Bloco[]
  /** Link do WhatsApp da Gabriela, para o rodapé de todos os e-mails. */
  linkWhatsapp?: string
  identidade?: IdentidadeEmail
  logoUrl?: string
}

export interface EmailRenderizado {
  assunto: string
  html: string
  texto: string
}

// ---------------------------------------------------------------- texto corrido

function textoPuro(valor: string): string {
  return limparBloco(valor, false)
}

function trechoParaTexto(t: Trecho): string {
  if (typeof t === 'string') return textoPuro(t)
  if ('negrito' in t) return textoPuro(t.negrito)
  if ('riscado' in t) return textoPuro(t.riscado)
  const url = urlSegura(t.link.url)
  const rotulo = textoPuro(t.link.texto)
  // Quando o texto do link já é o próprio endereço, não repete.
  return rotulo === t.link.url || rotulo === url ? url : `${rotulo} (${url})`
}

function trechosParaTexto(trechos: Trecho[]): string {
  return trechos.map(trechoParaTexto).join('')
}

function comQuebras(valor: string): string {
  return escaparHtml(textoPuro(valor)).replace(/\n/g, '<br>')
}

function estiloLink(): string {
  return `color:${CORES.petroleo};text-decoration:underline;`
}

function trechoParaHtml(t: Trecho): string {
  if (typeof t === 'string') return comQuebras(t)
  if ('negrito' in t) return `<strong>${comQuebras(t.negrito)}</strong>`
  if ('riscado' in t)
    return `<s style="color:${CORES.textoSecundario};">${comQuebras(t.riscado)}</s>`
  const url = escaparHtml(urlSegura(t.link.url))
  return `<a href="${url}" style="${estiloLink()}">${comQuebras(t.link.texto)}</a>`
}

function trechosParaHtml(trechos: Trecho[]): string {
  return trechos.map(trechoParaHtml).join('')
}

// ---------------------------------------------------------------- blocos em HTML

const ESTILO_TEXTO = `font-family:${FAMILIA_FONTE};font-size:16px;line-height:1.55;color:${CORES.texto};`

function paragrafoHtml(trechos: Trecho[]): string {
  return `<tr><td style="padding:0 0 16px 0;${ESTILO_TEXTO}">${trechosParaHtml(trechos)}</td></tr>`
}

function tituloHtml(texto: string): string {
  return (
    `<tr><td style="padding:8px 0 8px 0;font-family:${FAMILIA_FONTE};font-size:18px;line-height:1.3;` +
    `font-weight:bold;color:${CORES.petroleoEscuro};">${comQuebras(texto)}</td></tr>`
  )
}

function listaHtml(itens: Trecho[][], ordenada: boolean): string {
  const marcador = ordenada ? 'ol' : 'ul'
  const lis = itens
    .map((item) => `<li style="margin:0 0 8px 0;${ESTILO_TEXTO}">${trechosParaHtml(item)}</li>`)
    .join('')
  return (
    `<tr><td style="padding:0 0 8px 0;${ESTILO_TEXTO}">` +
    `<${marcador} style="margin:0;padding:0 0 0 22px;${ESTILO_TEXTO}">${lis}</${marcador}></td></tr>`
  )
}

function botaoHtml(botao: BotaoEmail, principal: boolean): string {
  const url = escaparHtml(urlSegura(botao.url))
  const rotulo = escaparHtml(limparLinha(botao.rotulo))
  const fundo = principal ? CORES.laranja : CORES.superficie
  const corTexto = CORES.petroleoEscuro
  const borda = principal ? CORES.laranja : CORES.petroleo
  return (
    `<table role="presentation" border="0" cellpadding="0" cellspacing="0" style="border-collapse:separate;">` +
    `<tr><td align="center" bgcolor="${fundo}" style="background-color:${fundo};border:2px solid ${borda};` +
    `border-radius:12px;padding:12px 24px;mso-padding-alt:12px 24px;">` +
    `<a href="${url}" style="display:block;font-family:${FAMILIA_FONTE};font-size:16px;line-height:24px;` +
    `font-weight:bold;color:${corTexto};text-decoration:none;">${rotulo}</a></td></tr></table>`
  )
}

function botoesHtml(botoes: BotaoEmail[]): string {
  const celulas = botoes
    .map((b, i) => {
      const principal = b.principal ?? i === 0
      return `<tr><td style="padding:0 0 12px 0;">${botaoHtml(b, principal)}</td></tr>`
    })
    .join('')
  return (
    `<tr><td style="padding:8px 0 8px 0;"><table role="presentation" border="0" cellpadding="0" ` +
    `cellspacing="0">${celulas}</table></td></tr>`
  )
}

function blocoParaHtml(b: Bloco): string {
  switch (b.tipo) {
    case 'paragrafo':
      return paragrafoHtml(b.trechos)
    case 'titulo':
      return tituloHtml(b.texto)
    case 'lista':
      return listaHtml(b.itens, false)
    case 'passos':
      return listaHtml(b.itens, true)
    case 'botoes':
      return botoesHtml(b.botoes)
  }
}

// ---------------------------------------------------------------- blocos em texto

function blocoParaTexto(b: Bloco): string {
  switch (b.tipo) {
    case 'paragrafo':
      return trechosParaTexto(b.trechos)
    case 'titulo':
      return textoPuro(b.texto).toUpperCase()
    case 'lista':
      return b.itens.map((item) => `- ${trechosParaTexto(item)}`).join('\n')
    case 'passos':
      return b.itens.map((item, i) => `${i + 1}. ${trechosParaTexto(item)}`).join('\n')
    case 'botoes':
      return b.botoes
        .map((botao) => `${limparLinha(botao.rotulo)}: ${urlSegura(botao.url)}`)
        .join('\n')
  }
}

// ---------------------------------------------------------------- página inteira

function textoIdentidade(identidade?: IdentidadeEmail): string {
  if (!identidade) return 'GESCOMP Ensina'
  return [limparLinha(identidade.nome), limparLinha(identidade.razaoSocial), 'CNPJ ' + limparLinha(identidade.cnpj)].join(' \u00b7 ')
}

export function rodapeTexto(linkWhatsapp?: string, identidade?: IdentidadeEmail): string {
  if (!linkWhatsapp) return textoIdentidade(identidade)
  return textoIdentidade(identidade) + ' \u00b7 D\u00favidas? Fale com a Gabriela pelo WhatsApp: ' + urlSegura(linkWhatsapp)
}

/** Monta o e-mail completo (HTML + texto) a partir do conteúdo. */
export function renderizarEmail(c: ConteudoEmail): EmailRenderizado {
  const assunto = limparLinha(c.assunto)
  const preheader = escaparHtml(limparLinha(c.preheader))
  const whats = c.linkWhatsapp ? urlSegura(c.linkWhatsapp) : undefined
  const corpo = c.blocos.map(blocoParaHtml).join('\n')
  const env = (globalThis as { Deno?: { env: { get(nome: string): string | undefined } } }).Deno?.env
  const marcaConfigurada = c.logoUrl ?? env?.get('ENSINA_EMAIL_LOGO_URL') ??
    (env?.get('SUPABASE_URL') === 'https://qoyvypeyqspdlkfermmd.supabase.co' ? 'https://qoyvypeyqspdlkfermmd.supabase.co/functions/v1/ensina-marca-email-hml/logo.png' : 'https://ensina.gescompnegocios.com.br/img/logo-email-gescomp-ensina.png')
  const marcaUrl = marcaConfigurada ? urlSegura(marcaConfigurada) : undefined


  const html = [
    '<!DOCTYPE html>',
    '<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta http-equiv="X-UA-Compatible" content="IE=edge">',
    '<meta name="color-scheme" content="light">',
    '<meta name="supported-color-schemes" content="light">',
    `<title>${escaparHtml(assunto)}</title>`,
    '<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->',
    '</head>',
    `<body style="margin:0;padding:0;background-color:${CORES.fundo};">`,
    `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${CORES.fundo};opacity:0;">${preheader}</div>`,
    `<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" bgcolor="${CORES.fundo}" style="background-color:${CORES.fundo};">`,
    '<tr><td align="center" style="padding:24px 12px;">',
    '<!--[if mso]><table role="presentation" width="600" align="center" border="0" cellpadding="0" cellspacing="0"><tr><td><![endif]-->',
    '<table role="presentation" width="600" border="0" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">',
    // Topo com o nome do app (não há logotipo do Ensina no pacote; sem imagem externa).
    marcaUrl ? `<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;border-top:4px solid #003F4A;padding:16px 24px"><img src="${escaparHtml(marcaUrl)}" width="180" height="60" alt="GESCOMP Ensina" style="display:block;width:180px;height:60px;max-width:100%;border:0"></td></tr>` : `<tr><td bgcolor="${CORES.petroleoEscuro}" style="background-color:${CORES.petroleoEscuro};padding:20px 24px;border-radius:16px 16px 0 0;font-family:${FAMILIA_FONTE};font-size:22px;line-height:1.2;font-weight:bold;color:#FFFFFF;">GESCOMP <span style="color:${CORES.ambar};">Ensina</span></td></tr>`,
    `<tr><td bgcolor="${CORES.laranja}" height="4" style="background-color:${CORES.laranja};font-size:0;line-height:0;height:4px;">&nbsp;</td></tr>`,
    // Conteúdo
    `<tr><td bgcolor="${CORES.superficie}" style="background-color:${CORES.superficie};padding:28px 24px 12px 24px;border-left:1px solid ${CORES.borda};border-right:1px solid ${CORES.borda};">`,
    '<table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">',
    corpo,
    '</table>',
    '</td></tr>',
    // Rodapé
    `<tr><td bgcolor="${CORES.superficie}" style="background-color:${CORES.superficie};padding:16px 24px 24px 24px;border:1px solid ${CORES.borda};border-top:1px solid ${CORES.linha};border-radius:0 0 16px 16px;font-family:${FAMILIA_FONTE};font-size:13px;line-height:1.5;color:${CORES.textoSecundario};">${escaparHtml(textoIdentidade(c.identidade))}${whats ? ` · Dúvidas? Fale com a Gabriela pelo WhatsApp: <a href="${escaparHtml(whats)}" style="${estiloLink()}">${escaparHtml(whats)}</a>` : ''}</td></tr>`,
    '</table>',
    '<!--[if mso]></td></tr></table><![endif]-->',
    '</td></tr>',
    '</table>',
    '</body>',
    '</html>',
  ].join('\n')

  const texto = `${c.blocos.map(blocoParaTexto).join('\n\n')}\n\n--\n${rodapeTexto(whats, c.identidade)}\n`

  return { assunto, html, texto }
}
