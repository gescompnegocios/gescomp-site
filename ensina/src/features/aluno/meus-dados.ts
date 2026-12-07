/**
 * "Baixar meus dados" (LGPD, acesso e portabilidade): monta, no navegador, um JSON com o que o próprio aluno
 * consegue ler pela RLS (perfil, contratações, encontros, materiais só com metadados e consentimentos).
 * Sem Edge Function. Cada consulta também filtra pelo id do aluno (a RLS é a barreira; isto é a segunda).
 * Fora do arquivo, por não serem legíveis pelo aluno: anotações internas da equipe, registro de e-mails e a
 * ficha do questionário inicial (ver `AVISO_DO_ARQUIVO`).
 */
import { formatarData } from '../../lib/datas.ts'

type Resposta = { data: unknown; error: unknown }
export interface ConsultaDoAluno extends PromiseLike<Resposta> {
  select(colunas: string): ConsultaDoAluno
  eq(coluna: string, valor: string): ConsultaDoAluno
  in(coluna: string, valores: string[]): ConsultaDoAluno
  order(coluna: string, opcoes: { ascending: boolean }): ConsultaDoAluno
}
export interface ClienteDoAluno {
  from(tabela: string): ConsultaDoAluno
}

export const MENSAGEM_DA_EXPORTACAO_FALHOU = 'Não foi possível reunir seus dados agora. Tente novamente em instantes.'
export const AVISO_DO_ARQUIVO =
  'Este arquivo traz os dados que você pode ver na plataforma. Anotações internas da equipe, o registro de e-mails enviados e as respostas do questionário inicial não estão aqui. Para recebê-los, faça um pedido em /privacidade/seus-direitos.'

const COLUNAS = {
  alunos:
    'nome,email,whatsapp,cpf,data_nascimento,cidade,uf,situacao,instituicao,crc,expectativa,ativo,aceite_privacidade_em,aceite_regras_em,criado_em',
  contratacoes:
    'id,tema_slug,tema_outro,encontros_total,valor,forma_pagamento,pago_em,observacao,status,prazo_agendamento,concluida_em,criado_em',
  encontros: 'id,contratacao_id,numero,inicio,fim,status,link_reuniao,remarcacoes,criado_em',
  // Só metadados: o caminho do arquivo no armazenamento e o conteúdo não entram.
  materiais: 'id,contratacao_id,encontro_id,titulo,nome_arquivo,mime,tamanho_bytes,criado_em',
  consentimentos: 'tipo,versao,acao,origem,criado_em',
} as const

export interface DadosExportados {
  gerado_em: string
  aviso: string
  perfil: Record<string, unknown>
  contratacoes: Record<string, unknown>[]
  encontros: Record<string, unknown>[]
  materiais: Record<string, unknown>[]
  consentimentos: Record<string, unknown>[]
}

const lista = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object') : []

async function ler(consulta: PromiseLike<Resposta>): Promise<unknown> {
  let r: Resposta
  try {
    r = await consulta
  } catch {
    throw new Error(MENSAGEM_DA_EXPORTACAO_FALHOU)
  }
  if (r.error) throw new Error(MENSAGEM_DA_EXPORTACAO_FALHOU)
  return r.data
}

export async function reunirMeusDados(
  cliente: ClienteDoAluno,
  alunoId: string,
  agora: Date = new Date(),
): Promise<DadosExportados> {
  const [alunos, contratacoes, encontros, consentimentos] = await Promise.all([
    ler(cliente.from('alunos').select(COLUNAS.alunos).eq('id', alunoId)),
    ler(cliente.from('contratacoes').select(COLUNAS.contratacoes).eq('aluno_id', alunoId).order('criado_em', { ascending: true })),
    ler(cliente.from('encontros').select(COLUNAS.encontros).eq('aluno_id', alunoId).order('inicio', { ascending: true })),
    ler(cliente.from('consentimentos').select(COLUNAS.consentimentos).eq('aluno_user_id', alunoId).order('criado_em', { ascending: true })),
  ])
  const perfil = lista(alunos)[0]
  if (!perfil) throw new Error(MENSAGEM_DA_EXPORTACAO_FALHOU)
  const minhasContratacoes = lista(contratacoes)
  const ids = minhasContratacoes.map((c) => c.id).filter((id): id is string => typeof id === 'string')
  const materiais = ids.length
    ? lista(await ler(cliente.from('materiais').select(COLUNAS.materiais).in('contratacao_id', ids).order('criado_em', { ascending: true })))
    : []
  return {
    gerado_em: agora.toISOString(),
    aviso: AVISO_DO_ARQUIVO,
    perfil,
    contratacoes: minhasContratacoes,
    encontros: lista(encontros),
    materiais,
    consentimentos: lista(consentimentos),
  }
}

/** Texto do arquivo (JSON legível, UTF-8). */
export const jsonDosMeusDados = (dados: DadosExportados): string => JSON.stringify(dados, null, 2)

/** meus-dados-gescomp-2026-12-07.json (data de Brasília). */
export function nomeDoArquivoDeDados(agora: Date = new Date()): string {
  const [d, m, a] = formatarData(agora).split('/')
  return `meus-dados-gescomp-${a}-${m}-${d}.json`
}

/** CPF 000.000.000-00 só se tiver 11 dígitos; senão devolve como está. */
export function formatarCpf(cpf: string): string {
  const n = cpf.replace(/\D/g, '')
  return n.length === 11 ? n.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : cpf
}

/** Data de nascimento (aaaa-mm-dd do banco) em dd/mm/aaaa, sem passar por fuso. */
export function formatarNascimento(valor: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}
