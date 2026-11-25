/**
 * API SIMULADA do funil: só para desenvolvimento e testes. Não faz rede, não grava nada e não usa
 * dado real. Aplica a mesma regra de qualificação e pontuação de `config/funil.ts`, devolve um código
 * `GE-XXXX` sorteado na hora e recusa o 6º envio da mesma sessão, para a tela poder ser exercitada
 * inteira sem Supabase.
 *
 * Só é carregada quando `VITE_FUNIL_SIMULADO=true` (ver `cliente.ts`); em produção a variável fica
 * ausente e este módulo nem entra no pacote do app. O número do WhatsApp aqui é FICTÍCIO.
 */
import { estaQualificado, montarMensagemWhatsApp, tituloDoTema } from '../../config/funil.ts'
import { ErroApiFunil, type ApiFunil, type PedidoDoFunil } from './api.ts'

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const WHATSAPP_FICTICIO = '5500000000000'
const LIMITE_POR_SESSAO = 5

export function sortearCodigoSimulado(sortear: () => number = Math.random): string {
  let letras = ''
  for (let i = 0; i < 4; i++) letras += ALFABETO.charAt(Math.floor(sortear() * ALFABETO.length))
  return `GE-${letras}`
}

export type OpcoesDaApiSimulada = {
  /** Demora artificial, para ver o estado "enviando". Padrão: 500 ms. */
  atrasoMs?: number
  sortear?: () => number
}

export function criarApiSimulada(opcoes: OpcoesDaApiSimulada = {}): ApiFunil {
  let envios = 0
  const codigosPorWhatsapp = new Map<string, string>()
  return {
    async enviar(pedido: PedidoDoFunil) {
      await new Promise((ok) => setTimeout(ok, opcoes.atrasoMs ?? 500))
      if (pedido.site_empresa.trim() !== '') {
        return {
          qualificado: false,
          codigo: sortearCodigoSimulado(opcoes.sortear),
          whatsapp_url: null,
        }
      }
      if (envios >= LIMITE_POR_SESSAO) {
        throw new ErroApiFunil(
          'Recebemos muitos envios deste aparelho em pouco tempo. Aguarde um pouco e tente de novo.',
          429,
        )
      }
      envios += 1
      // Mesmo WhatsApp: mantém o código (a ficha é atualizada, não duplicada).
      const codigo =
        codigosPorWhatsapp.get(pedido.whatsapp) ?? sortearCodigoSimulado(opcoes.sortear)
      codigosPorWhatsapp.set(pedido.whatsapp, codigo)
      const qualificado = estaQualificado(pedido)
      if (!qualificado) return { qualificado, codigo, whatsapp_url: null }
      const mensagem = montarMensagemWhatsApp({
        nome: pedido.nome,
        codigo,
        tema: tituloDoTema(pedido),
        perfilId: pedido.perfil,
      })
      return {
        qualificado,
        codigo,
        whatsapp_url: `https://wa.me/${WHATSAPP_FICTICIO}?text=${encodeURIComponent(mensagem)}`,
      }
    },
  }
}
