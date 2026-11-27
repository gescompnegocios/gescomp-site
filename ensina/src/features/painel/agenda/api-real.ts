/**
 * Implementação REAL de `ApiAgenda`, sobre o supabase-js, sob a RLS (`admin_all` em `configuracoes`,
 * `disponibilidade`, `bloqueios` e `encontros`).
 *
 * ATENÇÃO: este arquivo NUNCA foi executado contra um banco (nesta fase não há Supabase vivo). Só um
 * cliente falso exercitou o encadeamento das chamadas. A primeira execução de verdade é da T-034, que
 * também precisa conferir os nomes de colunas, a RLS e `horariosLivres` contra `horarios_livres()`.
 * Recebe o cliente por parâmetro (só com a parte que usa).
 */
import {
  ErroApiAgenda,
  MENSAGENS_DE_ERRO,
  mudancasPermitidas,
  type ApiAgenda,
  type CodigoDeErroAgenda,
} from './api.ts'
import { normalizarHora } from './disponibilidade.ts'
import {
  CONFIGURACOES_PADRAO,
  type Bloqueio,
  type Configuracoes,
  type EncontroOcupado,
  type FaixaDeDisponibilidade,
  type FormatoDoCatalogo,
} from './tipos.ts'

interface RespostaDoBanco {
  data: unknown
  error: { message: string; code?: string } | null
}

/** A parte do query builder do supabase-js que a agenda usa. */
export interface ConsultaDaAgenda extends PromiseLike<RespostaDoBanco> {
  select(colunas: string): ConsultaDaAgenda
  insert(linhas: object | object[]): ConsultaDaAgenda
  update(linha: object): ConsultaDaAgenda
  delete(): ConsultaDaAgenda
  eq(coluna: string, valor: string | number): ConsultaDaAgenda
  in(coluna: string, valores: readonly string[]): ConsultaDaAgenda
  gte(coluna: string, valor: string): ConsultaDaAgenda
  order(coluna: string, opcoes: { ascending: boolean }): ConsultaDaAgenda
  single(): PromiseLike<RespostaDoBanco>
}

export interface ClienteDaAgenda {
  from(tabela: string): ConsultaDaAgenda
}

export const COLUNAS_DAS_CONFIGURACOES =
  'whatsapp_mentorias,whatsapp_escritorio,zoom_link_padrao,convite_validade_dias,email_avisos,' +
  'aviso_novo_lead,aviso_novo_cadastro,duracao_minutos,intervalo_minutos,antecedencia_horas,' +
  'janela_dias,prazo_agendamento_dias,atualizado_em,video_apresentacao_url,video_convencimento_url,' +
  'empresa_nome,empresa_razao_social,empresa_cnpj'
export const COLUNAS_DA_DISPONIBILIDADE = 'id,dia_semana,hora_inicio,hora_fim'
export const COLUNAS_DOS_BLOQUEIOS = 'id,inicio,fim,motivo,criado_em'
export const COLUNAS_DOS_FORMATOS = 'encontros,nome,valor,destaque,ativo'

/** Os bloqueios que já terminaram há mais que isso não aparecem na lista. */
export const DIAS_DE_HISTORICO_DOS_BLOQUEIOS = 90

type Linha = Record<string, unknown>

const texto = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
const inteiro = (v: unknown, padrao: number): number =>
  typeof v === 'number' && Number.isInteger(v) ? v : padrao

export function lerConfiguracoes(bruto: unknown): Configuracoes | null {
  if (!bruto || typeof bruto !== 'object') return null
  const l = bruto as Linha
  const p = CONFIGURACOES_PADRAO
  return {
    whatsapp_mentorias: texto(l.whatsapp_mentorias),
    whatsapp_escritorio: texto(l.whatsapp_escritorio) ?? p.whatsapp_escritorio,
    zoom_link_padrao: texto(l.zoom_link_padrao),
    empresa_nome: typeof l.empresa_nome === 'string' ? l.empresa_nome : p.empresa_nome,
    empresa_razao_social: texto(l.empresa_razao_social),
    empresa_cnpj: texto(l.empresa_cnpj),
    video_apresentacao_url: texto(l.video_apresentacao_url),
    video_convencimento_url: texto(l.video_convencimento_url),
    convite_validade_dias: inteiro(l.convite_validade_dias, p.convite_validade_dias),
    email_avisos: texto(l.email_avisos) ?? p.email_avisos,
    aviso_novo_lead: typeof l.aviso_novo_lead === 'boolean' ? l.aviso_novo_lead : p.aviso_novo_lead,
    aviso_novo_cadastro:
      typeof l.aviso_novo_cadastro === 'boolean' ? l.aviso_novo_cadastro : p.aviso_novo_cadastro,
    duracao_minutos: inteiro(l.duracao_minutos, p.duracao_minutos),
    intervalo_minutos: inteiro(l.intervalo_minutos, p.intervalo_minutos),
    antecedencia_horas: inteiro(l.antecedencia_horas, p.antecedencia_horas),
    janela_dias: inteiro(l.janela_dias, p.janela_dias),
    prazo_agendamento_dias: inteiro(l.prazo_agendamento_dias, p.prazo_agendamento_dias),
    atualizado_em: texto(l.atualizado_em),
  }
}

/** Linha de `disponibilidade` -> faixa; o Postgres devolve `time` como "19:00:00". */
export function lerFaixa(bruto: unknown): FaixaDeDisponibilidade | null {
  if (!bruto || typeof bruto !== 'object') return null
  const l = bruto as Linha
  const id = texto(l.id)
  const inicio = texto(l.hora_inicio)
  const fim = texto(l.hora_fim)
  if (!id || !inicio || !fim || typeof l.dia_semana !== 'number') return null
  return {
    id,
    dia_semana: l.dia_semana,
    hora_inicio: normalizarHora(inicio),
    hora_fim: normalizarHora(fim),
  }
}

export function lerBloqueio(bruto: unknown): Bloqueio | null {
  if (!bruto || typeof bruto !== 'object') return null
  const l = bruto as Linha
  const id = texto(l.id)
  const inicio = texto(l.inicio)
  const fim = texto(l.fim)
  if (!id || !inicio || !fim) return null
  return { id, inicio, fim, motivo: texto(l.motivo), criado_em: texto(l.criado_em) ?? inicio }
}

/** Linha de `formatos`; `numeric` chega como número ou como texto ("150.00"), e vira centavos inteiros. */
export function lerFormato(bruto: unknown): FormatoDoCatalogo | null {
  if (!bruto || typeof bruto !== 'object') return null
  const l = bruto as Linha
  const nome = texto(l.nome)
  const valor = typeof l.valor === 'string' ? Number(l.valor) : l.valor
  if (!nome || typeof l.encontros !== 'number' || typeof valor !== 'number') return null
  if (!Number.isFinite(valor) || valor < 0) return null
  return {
    encontros: l.encontros,
    nome,
    valor_centavos: Math.round(valor * 100),
    destaque: l.destaque === true,
    ativo: l.ativo !== false,
  }
}

/** Traduz o erro do banco (nunca repassa a mensagem técnica à tela). */
export function traduzirErro(erro: { message: string; code?: string }): ErroApiAgenda {
  const codigo = erro.code ?? ''
  let tipo: CodigoDeErroAgenda = 'desconhecido'
  if (
    codigo === '42501' ||
    codigo.startsWith('PGRST3') ||
    /jwt|permission|policy/i.test(erro.message)
  ) {
    tipo = 'permissao'
  } else if (/fetch|network|failed to/i.test(erro.message)) {
    tipo = 'sem_conexao'
  } else if (codigo === '23514' || codigo === '22P02' || codigo === '22007' || codigo === '22008') {
    tipo = 'valor_recusado'
  } else if (codigo === 'PGRST116') {
    tipo = 'nao_encontrado'
  }
  return new ErroApiAgenda(tipo, MENSAGENS_DE_ERRO[tipo])
}

export function criarApiReal(
  cliente: ClienteDaAgenda,
  agora: () => Date = () => new Date(),
): ApiAgenda {
  async function executar(operacao: () => PromiseLike<RespostaDoBanco>): Promise<unknown> {
    let resposta: RespostaDoBanco
    try {
      resposta = await operacao()
    } catch {
      throw new ErroApiAgenda('sem_conexao', MENSAGENS_DE_ERRO.sem_conexao)
    }
    if (resposta.error) throw traduzirErro(resposta.error)
    return resposta.data
  }

  const listaDe = <T>(dados: unknown, ler: (b: unknown) => T | null): T[] =>
    Array.isArray(dados) ? dados.map(ler).filter((x): x is T => x !== null) : []

  async function listarFaixas(): Promise<FaixaDeDisponibilidade[]> {
    const dados = await executar(() =>
      cliente
        .from('disponibilidade')
        .select(COLUNAS_DA_DISPONIBILIDADE)
        .order('dia_semana', { ascending: true })
        .order('hora_inicio', { ascending: true }),
    )
    return listaDe(dados, lerFaixa)
  }

  async function listarFormatos(): Promise<FormatoDoCatalogo[]> {
    const dados = await executar(() =>
      cliente.from('formatos').select(COLUNAS_DOS_FORMATOS).order('ordem', { ascending: true }),
    )
    return listaDe(dados, lerFormato)
  }

  return {
    async lerConfiguracoes() {
      const dados = await executar(() =>
        cliente.from('configuracoes').select(COLUNAS_DAS_CONFIGURACOES).eq('id', 1).single(),
      )
      const config = lerConfiguracoes(dados)
      if (!config) throw new ErroApiAgenda('desconhecido', MENSAGENS_DE_ERRO.desconhecido)
      return config
    },

    async salvarConfiguracoes(mudancas) {
      const dados = await executar(() =>
        cliente
          .from('configuracoes')
          .update(mudancasPermitidas(mudancas))
          .eq('id', 1)
          .select(COLUNAS_DAS_CONFIGURACOES)
          .single(),
      )
      const config = lerConfiguracoes(dados)
      if (!config) throw new ErroApiAgenda('desconhecido', MENSAGENS_DE_ERRO.desconhecido)
      return config
    },

    listarDisponibilidade: listarFaixas,

    async salvarDisponibilidade(mudancas) {
      // Primeiro o que cria, depois o que altera e por último o que remove: se algo falhar no meio,
      // a Gabriela nunca fica sem horários; ao tentar de novo, o resultado converge para o rascunho.
      if (mudancas.criar.length > 0) {
        await executar(() => cliente.from('disponibilidade').insert(mudancas.criar))
      }
      for (const faixa of mudancas.atualizar) {
        await executar(() =>
          cliente
            .from('disponibilidade')
            .update({
              dia_semana: faixa.dia_semana,
              hora_inicio: faixa.hora_inicio,
              hora_fim: faixa.hora_fim,
            })
            .eq('id', faixa.id),
        )
      }
      if (mudancas.remover.length > 0) {
        await executar(() => cliente.from('disponibilidade').delete().in('id', mudancas.remover))
      }
      return listarFaixas()
    },

    listarFormatos,

    async salvarFormatos(mudancas) {
      for (const mudanca of mudancas) {
        const dados = await executar(() =>
          cliente
            .from('formatos')
            .update({ valor: mudanca.valor_centavos / 100 })
            .eq('encontros', mudanca.encontros)
            .select('encontros'),
        )
        // Nenhuma linha alterada: o formato não existe mais, ou a RLS não deixou.
        if (!Array.isArray(dados) || dados.length === 0) {
          throw new ErroApiAgenda('nao_encontrado', MENSAGENS_DE_ERRO.nao_encontrado)
        }
      }
      return listarFormatos()
    },

    async listarBloqueios() {
      const desde = new Date(
        agora().getTime() - DIAS_DE_HISTORICO_DOS_BLOQUEIOS * 24 * 3_600_000,
      ).toISOString()
      const dados = await executar(() =>
        cliente
          .from('bloqueios')
          .select(COLUNAS_DOS_BLOQUEIOS)
          .gte('fim', desde)
          .order('inicio', { ascending: true }),
      )
      return listaDe(dados, lerBloqueio)
    },

    async criarBloqueio(bloqueio) {
      const dados = await executar(() =>
        cliente
          .from('bloqueios')
          .insert({ inicio: bloqueio.inicio, fim: bloqueio.fim, motivo: bloqueio.motivo })
          .select(COLUNAS_DOS_BLOQUEIOS)
          .single(),
      )
      const criado = lerBloqueio(dados)
      if (!criado) throw new ErroApiAgenda('desconhecido', MENSAGENS_DE_ERRO.desconhecido)
      return criado
    },

    async removerBloqueio(id) {
      const dados = await executar(() =>
        cliente.from('bloqueios').delete().eq('id', id).select('id'),
      )
      // Sem linha apagada: já foi removido por outra aba, ou a RLS não deixou.
      if (!Array.isArray(dados) || dados.length === 0) {
        throw new ErroApiAgenda('nao_encontrado', MENSAGENS_DE_ERRO.nao_encontrado)
      }
    },

    async listarEncontrosOcupados() {
      const desde = new Date(agora().getTime() - 24 * 3_600_000).toISOString()
      const dados = await executar(() =>
        cliente
          .from('encontros')
          .select('inicio,fim,status')
          .in('status', ['agendado', 'realizado'])
          .gte('fim', desde),
      )
      return listaDe<EncontroOcupado>(dados, (b) => {
        if (!b || typeof b !== 'object') return null
        const l = b as Linha
        const inicio = texto(l.inicio)
        const fim = texto(l.fim)
        return inicio && fim ? { inicio, fim, status: texto(l.status) ?? undefined } : null
      })
    },
  }
}
