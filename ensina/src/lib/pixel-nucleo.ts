/**
 * Núcleo do Meta Pixel, sem acesso ao navegador (por isso dá para testar no Node).
 * O carregamento real do script fica em `pixel.ts`.
 *
 * REGRA DE PRIVACIDADE: nenhum dado pessoal vai ao Pixel. Por isso os parâmetros dos eventos
 * são tipos fechados (valores fixos). Não existe função que aceite texto livre, nome, e-mail
 * ou telefone, e o compilador barra qualquer tentativa.
 */

/** Eventos padrão da Meta usados pelo app. */
export type EventoPixel = 'PageView' | 'ViewContent' | 'Lead' | 'Contact' | 'CompleteRegistration'

/** Conteúdos que o ViewContent pode descrever (lista fechada, sem texto livre). */
export type ConteudoPixel = 'pagina-da-mentoria' | 'funil'

/** O único parâmetro enviado a algum evento. */
export type ParametrosDoEvento = { content_name: ConteudoPixel }

/** Forma da função `fbq` da Meta. */
export type Fbq = (...argumentos: unknown[]) => void

export type OpcoesDoPixel = {
  /** Valor de VITE_META_PIXEL_ID. Vazio ou inválido deixa o pixel desligado. */
  id: string | undefined
  /** Carrega o script da Meta e devolve a função fbq. Só é chamada com ID válido. */
  carregar: (id: string) => Fbq
}

export type Pixel = {
  /** Há um ID válido? Se não, tudo abaixo não faz nada. */
  ativo: boolean
  /** Visita a uma página pública. Devolve false se já foi contada (evita duplicar) ou se está desligado. */
  pageView: (caminho: string) => boolean
  /** Alguém viu um conteúdo (ex.: a página da mentoria). */
  viewContent: (conteudo: ConteudoPixel) => void
  /** O interessado enviou o questionário do funil (sem nenhum dado dele). */
  lead: () => void
  /** Clique para falar com a GESCOMP pelo WhatsApp. */
  contato: () => void
  /** Cadastro do aluno concluído. */
  cadastroConcluido: () => void
}

const ID_VALIDO = /^\d{5,20}$/

export function criarPixel({ id, carregar }: OpcoesDoPixel): Pixel {
  const idLimpo = (id ?? '').trim()
  const ativo = ID_VALIDO.test(idLimpo)
  let fbq: Fbq | null = null
  let ultimoCaminho: string | null = null

  /** Carrega o script na primeira necessidade. Sem ID válido, devolve null. */
  function garantir(): Fbq | null {
    if (!ativo) return null
    if (!fbq) {
      fbq = carregar(idLimpo)
      // Desliga a configuração automática da Meta (cliques em botões, leitura de campos de
      // formulário e correspondência avançada), que poderia enviar dados pessoais.
      fbq('set', 'autoConfig', false, idLimpo)
      fbq('init', idLimpo)
    }
    return fbq
  }

  function enviar(evento: EventoPixel, parametros?: ParametrosDoEvento): void {
    const f = garantir()
    if (!f) return
    if (parametros) f('track', evento, parametros)
    else f('track', evento)
  }

  return {
    ativo,
    pageView(caminho) {
      if (!ativo || caminho === ultimoCaminho) return false
      ultimoCaminho = caminho
      enviar('PageView')
      return true
    },
    viewContent: (conteudo) => enviar('ViewContent', { content_name: conteudo }),
    lead: () => enviar('Lead'),
    contato: () => enviar('Contact'),
    cadastroConcluido: () => enviar('CompleteRegistration'),
  }
}
