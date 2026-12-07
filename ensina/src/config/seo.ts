/**
 * SEO e medição por rota, em um só lugar.
 * - Rotas públicas: título, descrição, canonical e Open Graph próprios.
 * - Rotas privadas (e as que carregam token): noindex e sem Pixel.
 * - Qualquer outro caminho (404): noindex.
 * Ao criar uma rota pública nova, acrescente-a em PUBLICAS.
 */
import type { ConteudoPixel } from '@/lib/pixel-nucleo'
import { NOME_DO_APP, SITE_URL } from './ambiente'
import { ROTAS } from './rotas'
import { METADADOS_COOKIES, METADADOS_PRIVACIDADE, METADADOS_REGRAS } from './metadados-legais'

export const DESCRICAO_PADRAO =
  'Mentoria contábil individual, ao vivo pelo Zoom, para quem terminou Ciências Contábeis e quer segurança para atender os primeiros clientes.'

export type SeoDaRota = {
  /** Título completo da aba. Se faltar, a própria página define o título. */
  titulo?: string
  descricao: string
  indexar: boolean
  /** Endereço canônico (só em páginas indexáveis). */
  canonical: string | null
  /** O Pixel registra a visita a esta rota? */
  rastrear: boolean
  /** Conteúdo para o evento ViewContent, se a rota o dispara. */
  viewContent?: ConteudoPixel
}

type RotaPublica = {
  titulo: string
  descricao: string
  /** Páginas que o Pixel pode contar. Só inclua rotas SEM dado pessoal ou token na URL. */
  rastrear: boolean
  indexar?: boolean
  viewContent?: ConteudoPixel
}

const PUBLICAS: Record<string, RotaPublica> = {
  [ROTAS.inicio]: {
    titulo: `${NOME_DO_APP} · Mentoria contábil individual`,
    descricao: DESCRICAO_PADRAO,
    rastrear: true,
    viewContent: 'pagina-da-mentoria',
  },
  [ROTAS.funil]: {
    titulo: `Quero minha mentoria · ${NOME_DO_APP}`,
    descricao:
      'Responda a algumas perguntas e converse com a GESCOMP sobre a mentoria contábil individual, ao vivo pelo Zoom.',
    rastrear: true,
  },
  [ROTAS.regras]: {
    titulo: `${METADADOS_REGRAS.titulo} · ${NOME_DO_APP}`,
    descricao: METADADOS_REGRAS.descricao,
    rastrear: true,
  },
  [ROTAS.privacidade]: {
    titulo: `${METADADOS_PRIVACIDADE.titulo} · ${NOME_DO_APP}`,
    descricao: METADADOS_PRIVACIDADE.descricao,
    rastrear: true,
  },
  [ROTAS.cookies]: {
    titulo: `${METADADOS_COOKIES.titulo} · ${NOME_DO_APP}`,
    descricao: METADADOS_COOKIES.descricao,
    rastrear: true,
  },
  // Formulário de direitos do titular (LGPD): pode ser achado, mas o Pixel não conta a visita.
  [ROTAS.seusDireitos]: {
    titulo: `Seus direitos sobre seus dados · ${NOME_DO_APP}`,
    descricao:
      'Veja seus direitos sobre dados pessoais (LGPD, art. 18) e faça seu pedido à GESCOMP. Respondemos em até 15 dias.',
    rastrear: false,
  },
  // Página de agradecimento do funil: conta no Pixel, mas não deve aparecer nas buscas.
  [ROTAS.funilObrigado]: {
    titulo: `Obrigado · ${NOME_DO_APP}`,
    descricao: DESCRICAO_PADRAO,
    rastrear: true,
    indexar: false,
  },
}

/**
 * Prefixos que NUNCA são indexados nem rastreados pelo Pixel (cobrem os subcaminhos).
 * /cadastro/:token e /redefinir-senha levam token na URL: o Pixel não pode ver esse endereço.
 */
const PRIVADAS = [
  ROTAS.aluno.inicio,
  ROTAS.painel.resumo,
  '/cadastro',
  ROTAS.entrar,
  ROTAS.esqueciSenha,
  ROTAS.redefinirSenha,
] as const

function normalizar(caminho: string): string {
  return caminho.length > 1 ? caminho.replace(/\/+$/, '') : caminho
}

function ehPrivada(caminho: string): boolean {
  return PRIVADAS.some((p) => caminho === p || caminho.startsWith(`${p}/`))
}

export function seoDaRota(caminhoBruto: string): SeoDaRota {
  const caminho = normalizar(caminhoBruto)
  if (ehPrivada(caminho)) {
    return { descricao: DESCRICAO_PADRAO, indexar: false, canonical: null, rastrear: false }
  }
  const rota = PUBLICAS[caminho]
  if (!rota) {
    return { descricao: DESCRICAO_PADRAO, indexar: false, canonical: null, rastrear: false }
  }
  const indexar = rota.indexar !== false
  return {
    titulo: rota.titulo,
    descricao: rota.descricao,
    indexar,
    canonical: indexar ? `${SITE_URL}${caminho === '/' ? '/' : caminho}` : null,
    rastrear: rota.rastrear,
    viewContent: rota.viewContent,
  }
}
