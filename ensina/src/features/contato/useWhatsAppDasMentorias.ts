import { useQuery } from '@tanstack/react-query'
import { buscarConfiguracaoPublica } from './fonte'
import {
  CHAVE_DO_WHATSAPP_PUBLICO,
  lerWhatsAppPublico,
  linkDoWhatsAppDasMentorias,
} from './whatsapp-publico'

/**
 * Número do WhatsApp das mentorias e função que monta o link com um texto. Use em TODO botão do app que
 * leve à Gabriela, em vez de escrever um número no código. Sem número (banco fora do ar), `link()`
 * devolve null e o botão deve ficar escondido.
 */
export function useConfiguracaoPublica() {
  return useQuery({
    queryKey: CHAVE_DO_WHATSAPP_PUBLICO,
    queryFn: buscarConfiguracaoPublica,
    staleTime: 5 * 60_000,
  })
}

export function useWhatsAppDasMentorias() {
  const consulta = useConfiguracaoPublica()
  const numero = lerWhatsAppPublico(consulta.data)
  return {
    numero,
    carregando: consulta.isPending,
    link: (texto?: string) => linkDoWhatsAppDasMentorias(numero, texto),
  }
}
