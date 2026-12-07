import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useAvisos } from '@/components/ui/toast-contexto'
import { MENSAGENS_DE_ERRO } from './api'
import { CHAVE_DOS_INTERESSADOS, criarOpcoesDeAtualizacao } from './atualizacao'
import { obterApiInteressados } from './cliente'
import type { PedidoDeConvite } from './convite'

/** Lista de todas as fichas (atualiza ao voltar para a aba, para trazer quem acabou de responder). */
export function useInteressados() {
  return useQuery({
    queryKey: CHAVE_DOS_INTERESSADOS,
    queryFn: async () => (await obterApiInteressados()).listar(),
    refetchOnWindowFocus: true,
  })
}

/** Mensagem pronta para mostrar quando uma gravação falha (nunca o texto técnico). */
export function mensagemDeErro(erro: Error): string {
  if (erro.name === 'ErroApiInteressados' || erro.name === 'MudancaNaoPermitida')
    return erro.message
  return MENSAGENS_DE_ERRO.desconhecido
}

/**
 * Grava mudanças de uma ficha com atualização otimista: a tela muda na hora e volta ao valor anterior,
 * com um aviso, se o servidor recusar.
 */
export function useAtualizarInteressado() {
  const cliente = useQueryClient()
  const { mostrar } = useAvisos()
  const opcoes = useMemo(
    () =>
      criarOpcoesDeAtualizacao(cliente, obterApiInteressados, (erro, pedido) => {
        if (pedido.silencioso) return
        mostrar({
          titulo: 'Não foi possível salvar',
          descricao: `${mensagemDeErro(erro)} A alteração foi desfeita.`,
          tipo: 'erro',
        })
      }),
    [cliente, mostrar],
  )
  return useMutation(opcoes)
}

export const chaveDoConvite = (leadId: string) =>
  ['painel', 'interessados', 'convite', leadId] as const

/** O link de cadastro ativo de uma ficha (sem token). */
export function useConviteAtivo(leadId: string) {
  return useQuery({
    queryKey: chaveDoConvite(leadId),
    queryFn: async () => (await obterApiInteressados()).conviteAtivo(leadId),
  })
}

/** Gera o link: depois, a ficha (que passa a "convite enviado") e o convite ativo são lidos de novo. */
export function useGerarConvite() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async (pedido: PedidoDeConvite) =>
      (await obterApiInteressados()).gerarConvite(pedido),
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVE_DOS_INTERESSADOS }),
  })
}

/** Exclusão definitiva (LGPD): a ficha some da lista; erro e recusa chegam com frase pronta em português. */
export function useExcluirInteressado() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async (leadId: string) => (await obterApiInteressados()).excluirDefinitivamente(leadId),
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVE_DOS_INTERESSADOS }),
  })
}

/** Cancela o link ativo: a ficha volta para "em conversa". */
export function useCancelarConvite() {
  const cliente = useQueryClient()
  return useMutation({
    mutationFn: async (leadId: string) => (await obterApiInteressados()).cancelarConvite(leadId),
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVE_DOS_INTERESSADOS }),
  })
}
