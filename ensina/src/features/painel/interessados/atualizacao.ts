/**
 * Atualização OTIMISTA das fichas com TanStack Query (sem React, para testar no Node):
 *  1. `onMutate`: confere a mudança, aplica na lista em cache na hora e guarda o valor anterior;
 *  2. `onError`: devolve SÓ os campos daquela ficha ao valor anterior (não desfaz outras mudanças);
 *  3. `onSuccess`: troca a ficha pela resposta do servidor;
 *  4. `onSettled`: quando é a última gravação pendente, recarrega a lista para ficar igual ao banco.
 */
import type { MutationOptions, QueryClient } from '@tanstack/react-query'
import type { ApiInteressados } from './api.ts'
import { podeMudarStatus } from './status.ts'
import type { Lead, MudancasDoLead } from './tipos.ts'

export const CHAVE_DOS_INTERESSADOS = ['painel', 'interessados'] as const
export const CHAVE_DA_ATUALIZACAO = ['painel', 'interessados', 'atualizar'] as const

export type PedidoDeAtualizacao = {
  id: string
  mudancas: MudancasDoLead
  /** Sem aviso na tela se falhar (usado ao marcar "visto" ao abrir a ficha). */
  silencioso?: boolean
}

type Anteriores = Partial<Record<keyof MudancasDoLead, Lead[keyof MudancasDoLead]>>
export type ContextoDaAtualizacao = { anteriores: Anteriores } | undefined

export class MudancaNaoPermitida extends Error {
  constructor(mensagem: string) {
    super(mensagem)
    this.name = 'MudancaNaoPermitida'
  }
}

/** Aplica as mudanças numa ficha da lista (devolve nova lista; a original não é alterada). */
export function aplicarMudancas(
  lista: readonly Lead[],
  id: string,
  mudancas: MudancasDoLead,
): Lead[] {
  return lista.map((l) => (l.id === id ? { ...l, ...mudancas } : l))
}

/** Os valores atuais dos campos que vão mudar, para poder desfazer. */
export function valoresAnteriores(lead: Lead, mudancas: MudancasDoLead): Anteriores {
  const saida: Anteriores = {}
  for (const campo of Object.keys(mudancas) as (keyof MudancasDoLead)[]) {
    saida[campo] = lead[campo]
  }
  return saida
}

export function criarOpcoesDeAtualizacao(
  cliente: QueryClient,
  obterApi: () => Promise<ApiInteressados>,
  aoFalhar?: (erro: Error, pedido: PedidoDeAtualizacao) => void,
): MutationOptions<Lead, Error, PedidoDeAtualizacao, ContextoDaAtualizacao> {
  return {
    mutationKey: CHAVE_DA_ATUALIZACAO,

    mutationFn: async ({ id, mudancas }) => (await obterApi()).atualizar(id, mudancas),

    onMutate: async ({ id, mudancas }) => {
      await cliente.cancelQueries({ queryKey: CHAVE_DOS_INTERESSADOS })
      const lista = cliente.getQueryData<Lead[]>(CHAVE_DOS_INTERESSADOS)
      const ficha = lista?.find((l) => l.id === id)
      if (!lista || !ficha) return undefined
      if (mudancas.status !== undefined && mudancas.status !== ficha.status) {
        if (!podeMudarStatus(ficha, mudancas.status)) {
          throw new MudancaNaoPermitida('Este status não pode ser alterado por aqui.')
        }
      }
      cliente.setQueryData<Lead[]>(CHAVE_DOS_INTERESSADOS, aplicarMudancas(lista, id, mudancas))
      return { anteriores: valoresAnteriores(ficha, mudancas) }
    },

    onError: (erro, pedido, contexto) => {
      if (contexto) {
        const lista = cliente.getQueryData<Lead[]>(CHAVE_DOS_INTERESSADOS)
        if (lista) {
          cliente.setQueryData<Lead[]>(
            CHAVE_DOS_INTERESSADOS,
            aplicarMudancas(lista, pedido.id, contexto.anteriores as MudancasDoLead),
          )
        }
      }
      aoFalhar?.(erro, pedido)
    },

    onSuccess: (ficha) => {
      const lista = cliente.getQueryData<Lead[]>(CHAVE_DOS_INTERESSADOS)
      if (lista) {
        cliente.setQueryData<Lead[]>(
          CHAVE_DOS_INTERESSADOS,
          lista.map((l) => (l.id === ficha.id ? ficha : l)),
        )
      }
    },

    onSettled: async () => {
      // Só a última gravação pendente recarrega, para não apagar uma mudança ainda em andamento.
      if (cliente.isMutating({ mutationKey: CHAVE_DA_ATUALIZACAO }) <= 1) {
        await cliente.invalidateQueries({ queryKey: CHAVE_DOS_INTERESSADOS })
      }
    },
  }
}
