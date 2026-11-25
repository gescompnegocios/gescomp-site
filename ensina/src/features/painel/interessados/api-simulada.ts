/**
 * API SIMULADA dos interessados: só para desenvolvimento, capturas de tela e testes. Não faz rede, não
 * grava nada e usa só fichas fictícias (`dados-simulados.ts`). As mudanças ficam em memória e somem ao
 * recarregar a página.
 *
 * Só é carregada com `VITE_PAINEL_SIMULADO=true` (ver `cliente.ts`); em produção a variável fica ausente
 * e este módulo nem entra no pacote do app.
 */
import {
  ErroApiInteressados,
  MENSAGENS_DE_ERRO,
  mudancasPermitidas,
  type ApiInteressados,
} from './api.ts'
import {
  linkDoWhatsAppDoConvite,
  type ConviteDoLead,
  type ConviteGerado,
  type PedidoDeConvite,
} from './convite.ts'
import { gerarLeadsSimulados } from './dados-simulados.ts'
import type { Lead, MudancasDoLead } from './tipos.ts'

/** Anotação com este texto faz o salvamento falhar, para ver a reversão do salvamento otimista. */
export const MARCA_DE_FALHA_SIMULADA = '[falhar]'

/** Endereço fictício dos links simulados (a tela de cadastro só existe na T-013). */
export const SITE_DA_SIMULACAO = 'https://ensina.exemplo.test'
const VALIDADE_DO_LINK_EM_DIAS = 7

export type OpcoesDaApiSimulada = {
  /** Demora artificial, para ver o estado "carregando" e o salvamento otimista. Padrão: 450 ms. */
  atrasoMs?: number
  /** Fichas iniciais (padrão: as fictícias de `dados-simulados.ts`). */
  leads?: Lead[]
  /** Faz o pedido de gravação falhar; padrão: anotações que contêm `[falhar]`. */
  deveFalhar?: (id: string, mudancas: MudancasDoLead) => boolean
  agora?: () => Date
}

const clonar = (l: Lead): Lead => ({ ...l, utm: { ...l.utm } })

/** 32 bytes aleatórios em base64url (43 caracteres), como o servidor. */
function sortearToken(): string {
  const bytes = new Uint8Array(32)
  globalThis.crypto.getRandomValues(bytes)
  let texto = ''
  for (const b of bytes) texto += String.fromCharCode(b)
  return btoa(texto).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function criarApiSimulada(opcoes: OpcoesDaApiSimulada = {}): ApiInteressados {
  const atraso = opcoes.atrasoMs ?? 450
  const agora = opcoes.agora ?? (() => new Date())
  const fichas = (opcoes.leads ?? gerarLeadsSimulados(agora())).map(clonar)
  const convites: (ConviteDoLead & { lead_id: string })[] = []
  const deveFalhar =
    opcoes.deveFalhar ??
    ((_id, m) =>
      typeof m.observacoes === 'string' && m.observacoes.includes(MARCA_DE_FALHA_SIMULADA))
  const esperar = () =>
    atraso > 0 ? new Promise((ok) => setTimeout(ok, atraso)) : Promise.resolve()
  const erroGeral = () => new ErroApiInteressados('desconhecido', MENSAGENS_DE_ERRO.desconhecido)

  function acharFicha(id: string): Lead {
    const ficha = fichas.find((l) => l.id === id)
    if (!ficha) {
      throw new ErroApiInteressados('recusado', 'Interessado não encontrado.')
    }
    return ficha
  }

  function cancelarAtivos(leadId: string): number {
    let total = 0
    for (const c of convites) {
      if (c.lead_id === leadId && c.status === 'ativo') {
        c.status = 'cancelado'
        total++
      }
    }
    return total
  }

  return {
    async listar() {
      await esperar()
      return fichas.map(clonar).sort((a, b) => Date.parse(b.criado_em) - Date.parse(a.criado_em))
    },

    async atualizar(id, mudancas) {
      await esperar()
      if (deveFalhar(id, mudancas)) throw erroGeral()
      const ficha = fichas.find((l) => l.id === id)
      if (!ficha) throw erroGeral()
      Object.assign(ficha, mudancasPermitidas(mudancas), { atualizado_em: agora().toISOString() })
      return clonar(ficha)
    },

    async conviteAtivo(leadId) {
      await esperar()
      const achado = convites.find((c) => c.lead_id === leadId && c.status === 'ativo')
      if (!achado) return null
      const { lead_id: _leadId, ...convite } = achado
      void _leadId
      return convite
    },

    async gerarConvite(pedido: PedidoDeConvite): Promise<ConviteGerado> {
      await esperar()
      if (pedido.observacao?.includes(MARCA_DE_FALHA_SIMULADA)) throw erroGeral()
      const ficha = acharFicha(pedido.lead_id)
      if (ficha.status === 'cadastrado') {
        throw new ErroApiInteressados(
          'recusado',
          'Este interessado já concluiu o cadastro. Para uma nova contratação, use a ficha do aluno.',
        )
      }
      const agoraMs = agora()
      const expira = new Date(agoraMs.getTime() + VALIDADE_DO_LINK_EM_DIAS * 86_400_000)
      cancelarAtivos(ficha.id)
      const id = `convite-simulado-${convites.length + 1}`
      convites.push({
        id,
        lead_id: ficha.id,
        status: 'ativo',
        expira_em: expira.toISOString(),
        criado_em: agoraMs.toISOString(),
        tema_slug: pedido.tema_id === 'outro' ? null : pedido.tema_id,
        tema_outro: pedido.tema_outro,
        encontros_total: pedido.encontros,
        valor_centavos: pedido.valor_centavos,
        forma_pagamento: pedido.forma_pagamento,
        pago_em: pedido.pago_em,
      })
      ficha.status = 'convite_enviado'
      ficha.atualizado_em = agoraMs.toISOString()
      const url = `${SITE_DA_SIMULACAO}/cadastro/${sortearToken()}`
      return {
        url,
        expira_em: expira.toISOString(),
        whatsapp_url: linkDoWhatsAppDoConvite(ficha, url),
        convite_id: id,
        lembrete: ficha.email ? 'agendado' : 'sem_email',
        avisos: [],
      }
    },

    async cancelarConvite(leadId) {
      await esperar()
      const ficha = acharFicha(leadId)
      const cancelados = cancelarAtivos(ficha.id)
      if (ficha.status === 'convite_enviado') ficha.status = 'em_conversa'
      ficha.atualizado_em = agora().toISOString()
      return { cancelados, avisos: [] }
    },
  }
}
