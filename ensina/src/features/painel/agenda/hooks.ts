import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useAvisos } from '@/components/ui/toast-contexto'
import { CHAVE_FORMATOS_PUBLICOS } from '@/features/catalogo/formatos'
import { CHAVE_DO_WHATSAPP_PUBLICO } from '../../contato/whatsapp-publico'
import { MENSAGENS_DE_ERRO } from './api'
import { obterApiAgenda } from './cliente'
import type { MudancasDaSemana } from './disponibilidade'
import type {
  Bloqueio,
  Configuracoes,
  FaixaDeDisponibilidade,
  FormatoDoCatalogo,
  MudancaDeFormato,
  MudancasDasConfiguracoes,
  NovoBloqueio,
} from './tipos'

export const CHAVES_DA_AGENDA = {
  configuracoes: ['painel', 'agenda', 'configuracoes'],
  disponibilidade: ['painel', 'agenda', 'disponibilidade'],
  bloqueios: ['painel', 'agenda', 'bloqueios'],
  formatos: ['painel', 'agenda', 'formatos'],
  encontros: ['painel', 'agenda', 'encontros-ocupados'],
} as const

/** Mensagem pronta para a tela (nunca o texto técnico de um erro desconhecido). */
export function mensagemDeErro(erro: unknown): string {
  return erro instanceof Error && erro.name === 'ErroApiAgenda'
    ? erro.message
    : MENSAGENS_DE_ERRO.desconhecido
}

export const useConfiguracoes = () =>
  useQuery({
    queryKey: CHAVES_DA_AGENDA.configuracoes,
    queryFn: async () => (await obterApiAgenda()).lerConfiguracoes(),
  })

export const useDisponibilidade = () =>
  useQuery({
    queryKey: CHAVES_DA_AGENDA.disponibilidade,
    queryFn: async () => (await obterApiAgenda()).listarDisponibilidade(),
  })

export const useBloqueios = () =>
  useQuery({
    queryKey: CHAVES_DA_AGENDA.bloqueios,
    queryFn: async () => (await obterApiAgenda()).listarBloqueios(),
  })

export const useFormatos = () =>
  useQuery({
    queryKey: CHAVES_DA_AGENDA.formatos,
    queryFn: async () => (await obterApiAgenda()).listarFormatos(),
  })

export const useEncontrosOcupados = () =>
  useQuery({
    queryKey: CHAVES_DA_AGENDA.encontros,
    queryFn: async () => (await obterApiAgenda()).listarEncontrosOcupados(),
  })

/** Hora atual, renovada a cada minuto (para separar bloqueios passados e calcular a prévia). */
export function useAgora(): Date {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setAgora(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  return agora
}

/** Grava configurações e mostra o resultado (sucesso ou erro) em um aviso. */
export function useSalvarConfiguracoes(mensagemDeSucesso: string) {
  const cliente = useQueryClient()
  const { mostrar } = useAvisos()
  return useMutation({
    mutationFn: async (mudancas: MudancasDasConfiguracoes) =>
      (await obterApiAgenda()).salvarConfiguracoes(mudancas),
    onSuccess: (config: Configuracoes) => {
      cliente.setQueryData(CHAVES_DA_AGENDA.configuracoes, config)
      // Os botões do app leem o número daqui: precisam pegar o novo valor.
      void cliente.invalidateQueries({ queryKey: CHAVE_DO_WHATSAPP_PUBLICO })
      mostrar({ titulo: mensagemDeSucesso, tipo: 'sucesso' })
    },
    onError: (erro) =>
      mostrar({ titulo: 'Não foi possível salvar', descricao: mensagemDeErro(erro), tipo: 'erro' }),
  })
}

export function useSalvarFormatos() {
  const cliente = useQueryClient()
  const { mostrar } = useAvisos()
  return useMutation({
    mutationFn: async (mudancas: readonly MudancaDeFormato[]) =>
      (await obterApiAgenda()).salvarFormatos(mudancas),
    onSuccess: (formatos: FormatoDoCatalogo[]) => {
      cliente.setQueryData(CHAVES_DA_AGENDA.formatos, formatos)
      mostrar({ titulo: 'Valores salvos', tipo: 'sucesso' })
    },
    onError: (erro) => {
      void cliente.invalidateQueries({ queryKey: CHAVES_DA_AGENDA.formatos })
      mostrar({
        titulo: 'Não foi possível salvar os valores',
        descricao: mensagemDeErro(erro),
        tipo: 'erro',
      })
    },
    onSettled: () => {
      void cliente.invalidateQueries({ queryKey: CHAVE_FORMATOS_PUBLICOS })
    },
  })
}

export function useSalvarDisponibilidade() {
  const cliente = useQueryClient()
  const { mostrar } = useAvisos()
  return useMutation({
    mutationFn: async (mudancas: MudancasDaSemana) =>
      (await obterApiAgenda()).salvarDisponibilidade(mudancas),
    onSuccess: (faixas: FaixaDeDisponibilidade[]) => {
      cliente.setQueryData(CHAVES_DA_AGENDA.disponibilidade, faixas)
      mostrar({ titulo: 'Horários salvos', tipo: 'sucesso' })
    },
    onError: (erro) => {
      // A gravação pode ter feito parte do trabalho: relê a semana para mostrar o que ficou.
      void cliente.invalidateQueries({ queryKey: CHAVES_DA_AGENDA.disponibilidade })
      mostrar({
        titulo: 'Não foi possível salvar os horários',
        descricao: `${mensagemDeErro(erro)} O que você escreveu continua na tela.`,
        tipo: 'erro',
      })
    },
  })
}

export function useCriarBloqueio() {
  const cliente = useQueryClient()
  const { mostrar } = useAvisos()
  return useMutation({
    mutationFn: async (novo: NovoBloqueio) => (await obterApiAgenda()).criarBloqueio(novo),
    onSuccess: (criado: Bloqueio) => {
      cliente.setQueryData<Bloqueio[]>(CHAVES_DA_AGENDA.bloqueios, (atual) => [
        ...(atual ?? []),
        criado,
      ])
      mostrar({ titulo: 'Bloqueio adicionado', tipo: 'sucesso' })
    },
    onError: (erro) =>
      mostrar({
        titulo: 'Não foi possível bloquear o período',
        descricao: mensagemDeErro(erro),
        tipo: 'erro',
      }),
  })
}

export function useRemoverBloqueio() {
  const cliente = useQueryClient()
  const { mostrar } = useAvisos()
  return useMutation({
    mutationFn: async (id: string) => (await obterApiAgenda()).removerBloqueio(id),
    onSuccess: (_resultado, id) => {
      cliente.setQueryData<Bloqueio[]>(CHAVES_DA_AGENDA.bloqueios, (atual) =>
        (atual ?? []).filter((b) => b.id !== id),
      )
      mostrar({ titulo: 'Bloqueio removido', tipo: 'sucesso' })
    },
    onError: (erro) => {
      void cliente.invalidateQueries({ queryKey: CHAVES_DA_AGENDA.bloqueios })
      mostrar({
        titulo: 'Não foi possível remover o bloqueio',
        descricao: mensagemDeErro(erro),
        tipo: 'erro',
      })
    },
  })
}
