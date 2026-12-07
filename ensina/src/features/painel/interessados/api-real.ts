/**
 * Implementação REAL de `ApiInteressados`, sobre o supabase-js, sob a RLS (`admin_all` em `leads`).
 *
 * ATENÇÃO: este arquivo NUNCA foi executado contra um banco (nesta fase não há Supabase vivo). Só um
 * cliente falso exercitou o encadeamento das chamadas. A primeira execução de verdade é da T-034, que
 * também precisa conferir `visto_em` e a RLS. Recebe o cliente por parâmetro (só com a parte que usa).
 */
import {
  ErroApiInteressados,
  MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA,
  MENSAGENS_DE_ERRO,
  MOTIVOS_DA_EXCLUSAO,
  mudancasPermitidas,
  type ApiInteressados,
} from './api.ts'
import {
  lerConviteDoLead,
  lerConviteGerado,
  lerResultadoDoCancelamento,
  mensagemDoErroDaFuncao,
} from './convite.ts'
import { STATUS_DOS_LEADS, type Lead, type StatusDoLead } from './tipos.ts'

interface RespostaDoBanco {
  data: unknown
  error: { message: string; code?: string } | null
}

/** A parte do query builder do supabase-js que o painel usa. */
export interface ConsultaDeLeads extends PromiseLike<RespostaDoBanco> {
  select(colunas: string): ConsultaDeLeads
  update(linha: object): ConsultaDeLeads
  eq(coluna: string, valor: string): ConsultaDeLeads
  order(coluna: string, opcoes: { ascending: boolean }): ConsultaDeLeads
  limit(quantidade: number): ConsultaDeLeads
  single(): PromiseLike<RespostaDoBanco>
}

/** A parte de `supabase.functions` que o painel usa (a sessão do admin segue no cabeçalho sozinha). */
export interface FuncoesDoCliente {
  invoke(nome: string, opcoes: { body: object }): PromiseLike<{ data: unknown; error: unknown }>
}

export interface ClienteDeLeads {
  from(tabela: string): ConsultaDeLeads
  rpc(funcao: string, args: object): PromiseLike<RespostaDoBanco>
  functions: FuncoesDoCliente
}

/** Só as colunas de `convites` que a ficha mostra: nunca `token_hash`, `observacao` nem `criado_por`. */
export const COLUNAS_DOS_CONVITES =
  'id,status,expira_em,criado_em,tema_slug,tema_outro,encontros_total,valor,forma_pagamento,pago_em'

/** Sem `ip_hash` nem `aceite_privacidade_em`: o painel não precisa deles. */
export const COLUNAS_DOS_LEADS =
  'id,codigo,nome,whatsapp,email,cidade,uf,perfil,crc_situacao,tema_slug,tema_outro,dificuldade,' +
  'quando,investimento,qualificado,pontuacao,status,utm,observacoes,visto_em,criado_em,atualizado_em'

/** O PostgREST devolve no máximo 1000 linhas por pedido; é bem mais do que a Gabriela atende. */
export const LIMITE_DE_FICHAS = 1000

type Linha = Record<string, unknown>

const texto = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

function utmDe(v: unknown): Record<string, string> {
  const saida: Record<string, string> = {}
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const [k, valor] of Object.entries(v)) if (typeof valor === 'string') saida[k] = valor
  }
  return saida
}

/** Converte uma linha do banco em `Lead`; linha sem id, código ou nome é descartada (null). */
export function lerLead(bruto: unknown): Lead | null {
  if (!bruto || typeof bruto !== 'object') return null
  const l = bruto as Linha
  const id = texto(l.id)
  const codigo = texto(l.codigo)
  const nome = texto(l.nome)
  const criado = texto(l.criado_em)
  if (!id || !codigo || !nome || !criado) return null
  const status: StatusDoLead = STATUS_DOS_LEADS.includes(l.status as StatusDoLead)
    ? (l.status as StatusDoLead)
    : 'novo'
  return {
    id,
    codigo,
    nome,
    whatsapp: texto(l.whatsapp) ?? '',
    email: texto(l.email),
    cidade: texto(l.cidade),
    uf: texto(l.uf),
    perfil: texto(l.perfil),
    crc_situacao: texto(l.crc_situacao),
    tema_slug: texto(l.tema_slug),
    tema_outro: texto(l.tema_outro),
    dificuldade: texto(l.dificuldade),
    quando: texto(l.quando),
    investimento: texto(l.investimento),
    qualificado: l.qualificado === true,
    pontuacao: typeof l.pontuacao === 'number' ? l.pontuacao : 0,
    status,
    utm: utmDe(l.utm),
    observacoes: texto(l.observacoes),
    visto_em: texto(l.visto_em),
    criado_em: criado,
    atualizado_em: texto(l.atualizado_em) ?? criado,
  }
}

/** Traduz o erro do banco (nunca repassa a mensagem técnica à tela). */
export function traduzirErro(erro: { message: string; code?: string }): ErroApiInteressados {
  const codigo = erro.code ?? ''
  if (
    codigo === '42501' ||
    codigo.startsWith('PGRST3') ||
    /jwt|permission|policy/i.test(erro.message)
  ) {
    return new ErroApiInteressados('permissao', MENSAGENS_DE_ERRO.permissao)
  }
  if (/fetch|network|failed to/i.test(erro.message)) {
    return new ErroApiInteressados('sem_conexao', MENSAGENS_DE_ERRO.sem_conexao)
  }
  return new ErroApiInteressados('desconhecido', MENSAGENS_DE_ERRO.desconhecido)
}

/**
 * Lê o erro de `functions.invoke`: em respostas 4xx/5xx o supabase-js entrega um erro com `context`
 * (a `Response`). Devolve o status e o corpo JSON (ou null). Nada disto chega à tela sem tradução.
 */
async function lerErroDaFuncao(erro: unknown): Promise<{ status: number; corpo: unknown } | null> {
  const contexto = erro && typeof erro === 'object' ? (erro as { context?: unknown }).context : null
  if (!contexto || typeof contexto !== 'object') return null
  const { status, json } = contexto as { status?: unknown; json?: unknown }
  if (typeof status !== 'number') return null
  let corpo: unknown = null
  if (typeof json === 'function') {
    try {
      corpo = await (json as () => Promise<unknown>).call(contexto)
    } catch {
      corpo = null
    }
  }
  return { status, corpo }
}

export function criarApiReal(cliente: ClienteDeLeads): ApiInteressados {
  /** Chama a função `convite-gerar` e devolve o corpo da resposta (erros já traduzidos). */
  async function chamarConvite(body: object): Promise<unknown> {
    let resposta: { data: unknown; error: unknown }
    try {
      resposta = await cliente.functions.invoke('convite-gerar', { body })
    } catch {
      throw new ErroApiInteressados('sem_conexao', MENSAGENS_DE_ERRO.sem_conexao)
    }
    if (resposta.error) {
      const lido = await lerErroDaFuncao(resposta.error)
      // Sem resposta HTTP (rede caiu, função fora do ar): "sem conexão".
      if (!lido) throw new ErroApiInteressados('sem_conexao', MENSAGENS_DE_ERRO.sem_conexao)
      const { tipo, mensagem } = mensagemDoErroDaFuncao(lido.status, lido.corpo)
      throw new ErroApiInteressados(tipo, mensagem ?? MENSAGENS_DE_ERRO[tipo])
    }
    return resposta.data
  }

  async function executar(operacao: () => PromiseLike<RespostaDoBanco>): Promise<unknown> {
    let resposta: RespostaDoBanco
    try {
      resposta = await operacao()
    } catch {
      throw new ErroApiInteressados('sem_conexao', MENSAGENS_DE_ERRO.sem_conexao)
    }
    if (resposta.error) throw traduzirErro(resposta.error)
    return resposta.data
  }

  return {
    async listar() {
      const dados = await executar(() =>
        cliente
          .from('leads')
          .select(COLUNAS_DOS_LEADS)
          .order('criado_em', { ascending: false })
          .limit(LIMITE_DE_FICHAS),
      )
      if (!Array.isArray(dados)) return []
      return dados.map(lerLead).filter((l): l is Lead => l !== null)
    },

    async atualizar(id, mudancas) {
      const dados = await executar(() =>
        cliente
          .from('leads')
          .update(mudancasPermitidas(mudancas))
          .eq('id', id)
          .select(COLUNAS_DOS_LEADS)
          .single(),
      )
      const lead = lerLead(dados)
      if (!lead) throw new ErroApiInteressados('desconhecido', MENSAGENS_DE_ERRO.desconhecido)
      return lead
    },

    async conviteAtivo(leadId) {
      const dados = await executar(() =>
        cliente
          .from('convites')
          .select(COLUNAS_DOS_CONVITES)
          .eq('lead_id', leadId)
          .eq('status', 'ativo')
          .order('criado_em', { ascending: false })
          .limit(1),
      )
      if (!Array.isArray(dados)) return null
      return lerConviteDoLead(dados[0])
    },

    async gerarConvite(pedido) {
      // `acao` e `lead_id` viajam sempre; o resto o servidor valida de novo.
      const dados = await chamarConvite({ ...pedido, acao: 'gerar' })
      const gerado = lerConviteGerado(dados)
      if (!gerado) throw new ErroApiInteressados('desconhecido', MENSAGENS_DE_ERRO.desconhecido)
      return gerado
    },

    async cancelarConvite(leadId) {
      const dados = await chamarConvite({ acao: 'cancelar', lead_id: leadId })
      const resultado = lerResultadoDoCancelamento(dados)
      if (!resultado) throw new ErroApiInteressados('desconhecido', MENSAGENS_DE_ERRO.desconhecido)
      return resultado
    },

    async excluirDefinitivamente(leadId) {
      const resposta = await executar(() => cliente.rpc('excluir_lead', { p_lead_id: leadId })).catch(
        (erro: unknown) => {
          if (erro instanceof ErroApiInteressados && erro.codigo === 'permissao')
            throw new ErroApiInteressados('permissao', 'Sem permissão para excluir. Saia e entre de novo no painel.')
          throw erro
        },
      )
      if (resposta === 'excluido') return
      const motivo = typeof resposta === 'string' ? MOTIVOS_DA_EXCLUSAO[resposta] : undefined
      throw new ErroApiInteressados('recusado', motivo ?? MENSAGENS_DE_ERRO.desconhecido)
    },

    async registrarExportacao(quantidade) {
      // Qualquer falha (rede, permissão, servidor) vira a mesma frase: sem registro, não há exportação.
      await executar(() =>
        cliente.rpc('registrar_acao_admin', {
          p_acao: 'exportar_csv_leads',
          p_alvo: null,
          p_detalhes: { linhas: quantidade },
        }),
      ).catch((erro: unknown) => {
        const codigo = erro instanceof ErroApiInteressados ? erro.codigo : 'desconhecido'
        throw new ErroApiInteressados(codigo, MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA)
      })
    },
  }
}
