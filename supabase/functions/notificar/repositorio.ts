/**
 * Leitura dos dados de que o `notificar` precisa e gravação do `emails_log`.
 * Recebe o cliente do Supabase (service_role) por parâmetro, só com a parte que usa,
 * para rodar nos testes com um cliente falso.
 */
import type { LinhaLog } from '../_shared/resend.ts'

interface RespostaDoBanco {
  data: unknown
  error: { message: string } | null
}

export interface ConsultaLike extends PromiseLike<RespostaDoBanco> {
  select(colunas: string): ConsultaLike
  eq(coluna: string, valor: string | number): ConsultaLike
  limit(quantidade: number): ConsultaLike
  maybeSingle(): PromiseLike<RespostaDoBanco>
  insert(linha: object): PromiseLike<{ error: { message: string } | null }>
}

export interface ClienteLike {
  from(tabela: string): ConsultaLike
}

export interface EncontroDados {
  id: string
  aluno_id: string
  contratacao_id: string
  numero: number
  inicio: string
  fim: string
  status: string
  link_reuniao: string | null
  remarcacoes: number
  inicio_anterior: string | null
  criado_por: string
  criado_em: string
}

export interface ContratacaoDados {
  id: string
  aluno_id: string
  encontros_total: number
  tema: string | null
  formato: string
}

export interface AlunoDados {
  id: string
  nome: string
  email: string
}

export interface MaterialDados {
  id: string
  titulo: string
  contratacao_id: string
}

export interface ConfigDados {
  /** Só dígitos, com DDI. Já resolvido: mentorias, ou o do escritório se faltar. */
  whatsapp: string
  zoom_link_padrao: string | null
  email_avisos: string
}

export interface Repositorio {
  buscarEncontro(id: string): Promise<EncontroDados | null>
  buscarContratacao(id: string): Promise<ContratacaoDados | null>
  buscarAluno(id: string): Promise<AlunoDados | null>
  buscarMaterial(id: string): Promise<MaterialDados | null>
  buscarConfig(): Promise<ConfigDados | null>
  /** Já existe um envio com sucesso deste tipo para este registro? */
  jaEnviado(tipo: string, refId: string): Promise<boolean>
  registrarLog(linha: LinhaLog): Promise<void>
}

type Linha = Record<string, unknown>

function texto(v: unknown): string | null {
  return typeof v === 'string' && v !== '' ? v : null
}

function numero(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

function ultimoInicioAnterior(historico: unknown): string | null {
  if (!Array.isArray(historico)) return null
  for (let i = historico.length - 1; i >= 0; i--) {
    const item: unknown = historico[i]
    if (item && typeof item === 'object' && 'inicio_anterior' in item) {
      const valor = texto(item.inicio_anterior)
      if (valor) return valor
    }
  }
  return null
}

export function criarRepositorio(cliente: ClienteLike): Repositorio {
  async function uma(
    tabela: string,
    colunas: string,
    coluna: string,
    valor: string | number,
  ): Promise<Linha | null> {
    const { data, error } = await cliente
      .from(tabela)
      .select(colunas)
      .eq(coluna, valor)
      .maybeSingle()
    if (error) throw new Error(`Consulta a ${tabela} falhou.`)
    return data && typeof data === 'object' ? (data as Linha) : null
  }

  return {
    async buscarEncontro(id) {
      const l = await uma(
        'encontros',
        'id,aluno_id,contratacao_id,numero,inicio,fim,status,link_reuniao,remarcacoes,historico,criado_por,criado_em',
        'id',
        id,
      )
      if (!l) return null
      const encontro = {
        id: texto(l.id),
        aluno_id: texto(l.aluno_id),
        contratacao_id: texto(l.contratacao_id),
        numero: numero(l.numero),
        inicio: texto(l.inicio),
        fim: texto(l.fim),
        status: texto(l.status),
        remarcacoes: numero(l.remarcacoes) ?? 0,
        criado_por: texto(l.criado_por),
        criado_em: texto(l.criado_em),
      }
      if (
        !encontro.id ||
        !encontro.aluno_id ||
        !encontro.contratacao_id ||
        encontro.numero === null ||
        !encontro.inicio ||
        !encontro.fim ||
        !encontro.status ||
        !encontro.criado_por ||
        !encontro.criado_em
      ) {
        throw new Error('Encontro com dados incompletos.')
      }
      return {
        id: encontro.id,
        aluno_id: encontro.aluno_id,
        contratacao_id: encontro.contratacao_id,
        numero: encontro.numero,
        inicio: encontro.inicio,
        fim: encontro.fim,
        status: encontro.status,
        link_reuniao: texto(l.link_reuniao),
        remarcacoes: encontro.remarcacoes,
        inicio_anterior: ultimoInicioAnterior(l.historico),
        criado_por: encontro.criado_por,
        criado_em: encontro.criado_em,
      }
    },

    async buscarContratacao(id) {
      const l = await uma(
        'contratacoes',
        'id,aluno_id,encontros_total,tema_outro,temas(titulo)',
        'id',
        id,
      )
      if (!l) return null
      const total = numero(l.encontros_total)
      const alunoId = texto(l.aluno_id)
      const contratacaoId = texto(l.id)
      if (total === null || !alunoId || !contratacaoId)
        throw new Error('Contratação com dados incompletos.')
      // Relação "muitos para um": o Supabase devolve um objeto (ou, em alguns casos, uma lista).
      const rel = Array.isArray(l.temas) ? l.temas[0] : l.temas
      const titulo = rel && typeof rel === 'object' && 'titulo' in rel ? texto(rel.titulo) : null
      const formato = await uma('formatos', 'nome', 'encontros', total)
      return {
        id: contratacaoId,
        aluno_id: alunoId,
        encontros_total: total,
        tema: titulo ?? texto(l.tema_outro),
        formato: texto(formato?.nome) ?? (total === 1 ? '1 encontro' : `${total} encontros`),
      }
    },

    async buscarAluno(id) {
      const l = await uma('alunos', 'id,nome,email', 'id', id)
      const alunoId = l ? texto(l.id) : null
      const nome = l ? texto(l.nome) : null
      const email = l ? texto(l.email) : null
      return alunoId && nome && email ? { id: alunoId, nome, email } : null
    },

    async buscarMaterial(id) {
      const l = await uma('materiais', 'id,titulo,contratacao_id', 'id', id)
      const materialId = l ? texto(l.id) : null
      const titulo = l ? texto(l.titulo) : null
      const contratacaoId = l ? texto(l.contratacao_id) : null
      return materialId && titulo && contratacaoId
        ? { id: materialId, titulo, contratacao_id: contratacaoId }
        : null
    },

    async buscarConfig() {
      const l = await uma(
        'configuracoes',
        'whatsapp_mentorias,whatsapp_escritorio,zoom_link_padrao,email_avisos',
        'id',
        1,
      )
      if (!l) return null
      const whatsapp = texto(l.whatsapp_mentorias) ?? texto(l.whatsapp_escritorio)
      const email = texto(l.email_avisos)
      return whatsapp && email
        ? { whatsapp, zoom_link_padrao: texto(l.zoom_link_padrao), email_avisos: email }
        : null
    },

    async jaEnviado(tipo, refId) {
      const { data, error } = await cliente
        .from('emails_log')
        .select('id')
        .eq('tipo', tipo)
        .eq('ref_id', refId)
        .eq('status', 'enviado')
        .limit(1)
      if (error) throw new Error('Consulta a emails_log falhou.')
      return Array.isArray(data) && data.length > 0
    },

    async registrarLog(linha) {
      const { error } = await cliente.from('emails_log').insert(linha)
      if (error) throw new Error('Não foi possível gravar em emails_log.')
    },
  }
}
