/**
 * Aviso à Gabriela de um novo pedido do titular (T-071). Minimização: só tipo, protocolo, data e prazo;
 * nunca nome, e-mail ou descrição da pessoa (quem quer ver abre o painel, que exige login de administrador).
 */
import { dataCurta } from '../_shared/datas.ts'
import { enviarEmail } from '../_shared/resend.ts'
import type { DependenciasResend } from '../_shared/resend.ts'
import { renderizarEmail } from '../_shared/emails/layout.ts'
import type { EmailRenderizado } from '../_shared/emails/layout.ts'
import type { TipoDePedido } from './manipulador.ts'

export const ROTULO_DO_TIPO: Record<TipoDePedido, string> = {
  confirmacao_acesso: 'Confirmação e acesso aos dados',
  correcao: 'Correção de dados',
  exclusao: 'Exclusão de dados',
  portabilidade: 'Portabilidade',
  compartilhamento: 'Informação sobre compartilhamento',
  revogacao_consentimento: 'Revogação de consentimento',
  outro: 'Outro pedido',
}

export interface DadosDoAviso {
  tipo: TipoDePedido
  protocolo: string
  /** Datas ISO (timestamptz) devolvidas pelo banco. */
  criadoEm: string
  prazoEm: string
  /** Endereço do site, sem barra no fim. */
  site: string
}

export function emailNovoPedidoTitular(d: DadosDoAviso): EmailRenderizado {
  const url = `${d.site}/painel/pedidos-titular`
  return renderizarEmail({
    assunto: `Novo pedido de privacidade — protocolo ${d.protocolo}`,
    preheader: `${ROTULO_DO_TIPO[d.tipo]} · prazo ${dataCurta(d.prazoEm)}`,
    blocos: [
      { tipo: 'paragrafo', trechos: ['Chegou um pedido de titular de dados (LGPD).'] },
      {
        tipo: 'lista',
        itens: [
          [`Tipo: ${ROTULO_DO_TIPO[d.tipo]}`],
          [`Protocolo: ${d.protocolo}`],
          [`Recebido em: ${dataCurta(d.criadoEm)}`],
          [`Prazo para responder: ${dataCurta(d.prazoEm)}`],
        ],
      },
      { tipo: 'botoes', botoes: [{ rotulo: 'Abrir pedidos no painel', url }] },
    ],
  })
}

export interface DependenciasDoAviso {
  resend: DependenciasResend
  /** E-mail de avisos da Gabriela (`configuracoes.email_avisos`, o mesmo do funil). Vazio: não envia. */
  destinatario(): Promise<string | null>
}

/** Nunca lança: falha no aviso (rede, log, configuração) não pode atrapalhar o pedido já gravado. */
export async function avisarNovoPedido(deps: DependenciasDoAviso, dados: DadosDoAviso): Promise<void> {
  try {
    const para = await deps.destinatario()
    if (!para) return
    const email = emailNovoPedidoTitular(dados)
    await enviarEmail(
      { ...deps.resend, tempoLimiteMs: deps.resend.tempoLimiteMs ?? 5000 },
      // ref_id fica vazio de propósito: o protocolo já está no assunto e nada aponta para a pessoa.
      { tipo: 'novo_pedido_titular', para, assunto: email.assunto, html: email.html, texto: email.texto, refTabela: 'pedidos_titular' },
    )
  } catch {
    // sem detalhes: o erro pode conter dado do banco
  }
}
