/**
 * API SIMULADA da agenda: só para desenvolvimento, capturas de tela e testes. Não faz rede, não grava
 * nada e usa só dados fictícios (`dados-simulados.ts`). As mudanças ficam em memória e somem ao
 * recarregar a página.
 *
 * Só é carregada com `VITE_PAINEL_SIMULADO=true` (ver `cliente.ts`); em produção a variável fica ausente
 * e este módulo nem entra no pacote do app.
 */
import { lerBloqueios, salvarBloqueios } from './bloqueios-simulados.ts'
import { ErroApiAgenda, MENSAGENS_DE_ERRO, mudancasPermitidas, type ApiAgenda } from './api.ts'
import { gerarDadosSimulados, type DadosSimulados } from './dados-simulados.ts'
import type { MudancasDaSemana } from './disponibilidade.ts'
import type { Bloqueio, FaixaDeDisponibilidade } from './tipos.ts'

/** Motivo de bloqueio com este texto faz a criação falhar, para ver a mensagem de erro. */
export const MARCA_DE_FALHA_SIMULADA = '[falhar]'

export type OpcoesDaApiSimulada = {
  /** Demora artificial, para ver o estado "carregando". Padrão: 450 ms. */
  armazenamento?: Pick<Storage, 'getItem' | 'setItem'>
  atrasoMs?: number
  agora?: () => Date
  dados?: DadosSimulados
  /** Começa sem faixas nem bloqueios (para ver os estados vazios). */
  vazio?: boolean
  /** Toda leitura falha (para ver o estado de erro). */
  falharAoCarregar?: boolean
}

export function criarApiSimulada(opcoes: OpcoesDaApiSimulada = {}): ApiAgenda {
  const atraso = opcoes.atrasoMs ?? 450
  const agora = opcoes.agora ?? (() => new Date())
  const base = opcoes.dados ?? gerarDadosSimulados(agora())
  let config = { ...base.configuracoes }
  let faixas: FaixaDeDisponibilidade[] = opcoes.vazio ? [] : base.faixas.map((f) => ({ ...f }))
  let bloqueios: Bloqueio[] = opcoes.vazio ? [] : base.bloqueios.map((b) => ({ ...b }))
  let formatos = base.formatos.map((f) => ({ ...f }))
  const encontros = opcoes.vazio ? [] : base.encontros.map((e) => ({ ...e }))
  let sequencia = 100

  const esperar = () =>
    atraso > 0 ? new Promise((ok) => setTimeout(ok, atraso)) : Promise.resolve()
  const falha = () => new ErroApiAgenda('desconhecido', MENSAGENS_DE_ERRO.desconhecido)
  async function ler(): Promise<void> {
    await esperar()
    if (opcoes.falharAoCarregar) throw falha()
  }

  return {
    async lerConfiguracoes() {
      await ler()
      return { ...config }
    },

    async salvarConfiguracoes(mudancas) {
      await esperar()
      config = { ...config, ...mudancasPermitidas(mudancas), atualizado_em: agora().toISOString() }
      return { ...config }
    },

    async listarDisponibilidade() {
      await ler()
      return faixas.map((f) => ({ ...f }))
    },

    async salvarDisponibilidade(mudancas: MudancasDaSemana) {
      await esperar()
      faixas = faixas.filter((f) => !mudancas.remover.includes(f.id))
      for (const alterada of mudancas.atualizar) {
        faixas = faixas.map((f) => (f.id === alterada.id ? { ...alterada } : f))
      }
      for (const nova of mudancas.criar) faixas.push({ ...nova, id: `sim-faixa-${++sequencia}` })
      return faixas.map((f) => ({ ...f }))
    },

    async listarFormatos() {
      await ler()
      return formatos.map((f) => ({ ...f }))
    },

    async salvarFormatos(mudancas) {
      await esperar()
      for (const m of mudancas) {
        if (!formatos.some((f) => f.encontros === m.encontros)) {
          throw new ErroApiAgenda('nao_encontrado', MENSAGENS_DE_ERRO.nao_encontrado)
        }
      }
      formatos = formatos.map((f) => {
        const m = mudancas.find((x) => x.encontros === f.encontros)
        return m ? { ...f, valor_centavos: m.valor_centavos } : { ...f }
      })
      return formatos.map((f) => ({ ...f }))
    },

    async listarBloqueios() {
      await ler()
      if (opcoes.armazenamento && !opcoes.vazio)
        bloqueios = lerBloqueios(opcoes.armazenamento, base.bloqueios)
      return bloqueios.map((b) => ({ ...b }))
    },

    async criarBloqueio(novo) {
      await esperar()
      if (novo.motivo?.includes(MARCA_DE_FALHA_SIMULADA)) throw falha()
      const criado: Bloqueio = {
        ...novo,
        id: `sim-bloqueio-${Date.now()}-${++sequencia}`,
        criado_em: agora().toISOString(),
      }
      if (opcoes.armazenamento && !opcoes.vazio)
        bloqueios = lerBloqueios(opcoes.armazenamento, base.bloqueios)
      bloqueios = [...bloqueios, criado]
      if (opcoes.armazenamento && !opcoes.vazio) salvarBloqueios(bloqueios, opcoes.armazenamento)
      return { ...criado }
    },

    async removerBloqueio(id) {
      await esperar()
      if (opcoes.armazenamento && !opcoes.vazio)
        bloqueios = lerBloqueios(opcoes.armazenamento, base.bloqueios)
      if (!bloqueios.some((b) => b.id === id)) {
        throw new ErroApiAgenda('nao_encontrado', MENSAGENS_DE_ERRO.nao_encontrado)
      }
      bloqueios = bloqueios.filter((b) => b.id !== id)
      if (opcoes.armazenamento && !opcoes.vazio) salvarBloqueios(bloqueios, opcoes.armazenamento)
    },

    async listarEncontrosOcupados() {
      await ler()
      return encontros.map((e) => ({ ...e }))
    },
  }
}
