import {
  ErroApiAlunos,
  MOTIVOS_DA_EXCLUSAO_DE_ALUNO,
  MOTIVOS_DA_EXCLUSAO_DE_INATIVO,
  MOTIVOS_DO_REEMBOLSO,
  type ApiAlunos,
} from './api.ts'
import { MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA } from '../interessados/api.ts'
import { progressoDaContratacao } from './operacoes.ts'
import type { Aluno, AlunoInativo, DadosEditaveis, NovaContratacao } from './tipos.ts'

type Resposta = { data: unknown; error: { message: string; code?: string } | null }
type Query = PromiseLike<Resposta> & {
  select(c: string): Query
  update(v: object): Query
  insert(v: object): Query
  upsert(v: object): Query
  eq(c: string, v: string): Query
  order(c: string, o: { ascending: boolean }): Query
  single(): PromiseLike<Resposta>
  maybeSingle(): PromiseLike<Resposta>
}
export interface ClienteAlunos {
  from(t: string): Query
  rpc(funcao: string, args: object): PromiseLike<Resposta>
  functions: {
    invoke(nome: string, o: { body: object }): Promise<{ data: unknown; error: unknown }>
  }
}
type Linha = Record<string, unknown>
const s = (v: unknown) => (typeof v === 'string' && v !== '' ? v : null)
const arr = (v: unknown): Linha[] =>
  Array.isArray(v) ? (v.filter((x) => !!x && typeof x === 'object') as Linha[]) : []
const obj = (v: unknown): Linha => (v && typeof v === 'object' ? (v as Linha) : {})

function normalizar(l: Linha): Aluno | null {
  const id = s(l.id),
    nome = s(l.nome),
    email = s(l.email),
    whatsapp = s(l.whatsapp)
  if (!id || !nome || !email || !whatsapp) return null
  const contratos = arr(l.contratacoes).map((c) => ({
    id: s(c.id) ?? '',
    tema_slug: s(c.tema_slug),
    tema_outro: s(c.tema_outro),
    encontros_total: Number(c.encontros_total) || 0,
    valor: Number(c.valor) || 0,
    forma_pagamento: s(c.forma_pagamento) ?? '',
    pago_em: s(c.pago_em),
    status: s(c.status) ?? '',
    criado_em: s(c.criado_em) ?? '',
  }))
  contratos.sort(
    (a, b) =>
      (Date.parse(b.criado_em) || 0) - (Date.parse(a.criado_em) || 0) || a.id.localeCompare(b.id),
  )
  const encontros = arr(l.contratacoes).flatMap((c) =>
    arr(c.encontros).map((e) => ({
      id: s(e.id) ?? '',
      contratacao_id: s(e.contratacao_id) ?? s(c.id) ?? '',
      numero: Number(e.numero) || 1,
      inicio: s(e.inicio) ?? '',
      fim: s(e.fim) ?? '',
      status: s(e.status) ?? '',
      link_reuniao: s(e.link_reuniao),
    })),
  )
  const materiais = arr(l.contratacoes).flatMap((c) =>
    arr(c.materiais).map((m) => ({
      id: s(m.id) ?? '',
      contratacao_id: s(m.contratacao_id) ?? s(c.id) ?? '',
      encontro_id: s(m.encontro_id),
      titulo: s(m.titulo) ?? '',
      arquivo_path: s(m.arquivo_path) ?? '',
      nome_arquivo: s(m.nome_arquivo) ?? '',
      mime: s(m.mime),
      tamanho_bytes: typeof m.tamanho_bytes === 'number' ? m.tamanho_bytes : null,
      criado_em: s(m.criado_em) ?? '',
    })),
  )
  const lead = obj(l.lead),
    primeiro = contratos[0]
  const ativo = l.ativo === true
  const nota = Array.isArray(l.alunos_notas) ? obj(l.alunos_notas[0]) : obj(l.alunos_notas)
  const tema =
    s(primeiro?.tema_outro) ??
    s(primeiro?.tema_slug) ??
    s(lead.tema_outro) ??
    s(lead.tema_slug) ??
    '—'
  return {
    id,
    nome,
    email,
    whatsapp,
    cidade: s(l.cidade),
    uf: s(l.uf),
    data_nascimento: s(l.data_nascimento),
    tema,
    formato: primeiro
      ? `${primeiro.encontros_total} ${primeiro.encontros_total === 1 ? 'encontro' : 'encontros'}`
      : 'Sem contratação',
    progresso: progressoDaContratacao(primeiro, encontros),
    proximo_encontro:
      encontros
        .filter((e) => e.status === 'agendado')
        .sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))[0]?.inicio ?? null,
    status: ativo ? 'ativo' : 'inativo',
    ativo,
    criado_em: s(l.criado_em) ?? '',
    respostas: Object.entries(lead).reduce<Record<string, string | null>>(
      (saida, [chave, valor]) => {
        if (chave !== 'id' && (typeof valor === 'string' || valor === null)) saida[chave] = valor
        return saida
      },
      {},
    ),
    contratacoes: contratos,
    encontros,
    materiais,
    nota: s(nota?.texto) ?? '',
  }
}

export function criarApiReal(cliente: ClienteAlunos): ApiAlunos {
  async function executar(op: () => PromiseLike<Resposta>): Promise<unknown> {
    let r: Resposta
    try {
      r = await op()
    } catch {
      throw new ErroApiAlunos('Sem conexão com o servidor. Tente novamente.')
    }
    if (r.error) {
      const msg =
        r.error.code === '42501' || /permission|policy|jwt/i.test(r.error.message)
          ? 'Sem permissão. Saia e entre de novo no painel.'
          : 'Não foi possível concluir agora. Tente novamente.'
      throw new ErroApiAlunos(msg)
    }
    return r.data
  }
  async function listar(): Promise<Aluno[]> {
    const dados = await executar(() =>
      cliente
        .from('alunos')
        .select(
          'id,nome,email,whatsapp,cidade,uf,data_nascimento,ativo,criado_em,lead:leads(tema_slug,tema_outro,dificuldade,perfil,crc_situacao),contratacoes(id,tema_slug,tema_outro,encontros_total,valor,forma_pagamento,pago_em,status,criado_em,encontros(id,contratacao_id,numero,inicio,fim,status,link_reuniao),materiais(id,contratacao_id,encontro_id,titulo,arquivo_path,nome_arquivo,mime,tamanho_bytes,criado_em)),alunos_notas(texto)',
        )
        .order('nome', { ascending: true }),
    )
    return arr(dados)
      .map(normalizar)
      .filter((a): a is Aluno => !!a)
  }
  return {
    listar,
    async listarInativos() {
      const dados = await executar(() => cliente.rpc('alunos_inativos', {}))
      return arr(dados).flatMap((l): AlunoInativo[] => {
        const id = s(l.aluno_id),
          nome = s(l.nome)
        return id && nome
          ? [{ id, nome, ultima_atividade: s(l.ultima_atividade) ?? '', dias_sem_atividade: Number(l.dias_sem_atividade) || 0 }]
          : []
      })
    },
    async excluirInativo(id) {
      const resposta = await executar(() => cliente.rpc('excluir_aluno_inativo', { p_aluno: id }))
      if (resposta === 'excluido' || resposta === 'anonimizado') return resposta
      const motivo = typeof resposta === 'string' ? MOTIVOS_DA_EXCLUSAO_DE_INATIVO[resposta] : undefined
      throw new ErroApiAlunos(motivo ?? 'Não foi possível concluir agora. Tente novamente.')
    },
    async buscar(id) {
      return (await listar()).find((a) => a.id === id) ?? null
    },
    async atualizar(id, dados: DadosEditaveis) {
      await executar(() => cliente.from('alunos').update(dados).eq('id', id).select('id'))
    },
    async salvarNota(id, texto) {
      await executar(() =>
        cliente
          .from('alunos_notas')
          .upsert({ aluno_id: id, texto })
          .eq('aluno_id', id)
          .select('aluno_id'),
      )
    },
    async adicionarContratacao(id, dados: NovaContratacao, avisarAluno = false) {
      const registros = await executar(() =>
        cliente
          .from('contratacoes')
          .insert({ aluno_id: id, ...dados, status: 'aguardando_agendamento' })
          .select('id'),
      )
      if (!avisarAluno) return { emailEnviado: null }
      const contratoId = Array.isArray(registros) ? registros[0]?.id : undefined
      if (typeof contratoId !== 'string' || !contratoId) return { emailEnviado: false }
      try {
        const aviso = await cliente.functions.invoke('notificar', {
          body: { tipo: 'nova_contratacao', id: contratoId },
        })
        const resultado = aviso.data as { ok?: boolean } | null
        return { emailEnviado: !aviso.error && resultado?.ok === true }
      } catch {
        return { emailEnviado: false }
      }
    },
    async definirAcesso(id, ativo) {
      await executar(() => cliente.from('alunos').update({ ativo }).eq('id', id).select('id'))
    },
    async reenviarBoasVindas(id) {
      let r: { data: unknown; error: unknown }
      try {
        r = await cliente.functions.invoke('aluno-boas-vindas', {
          body: { aluno_id: id, tentativa_id: crypto.randomUUID() },
        })
      } catch {
        throw new ErroApiAlunos('Sem conexão com o servidor.')
      }
      if (
        r.error ||
        typeof r.data !== 'object' ||
        r.data === null ||
        !('ok' in r.data) ||
        r.data.ok !== true
      )
        throw new ErroApiAlunos('Não foi possível confirmar o envio de boas-vindas.')
    },
    async atualizarEncontro(id, status) {
      await executar(() => cliente.from('encontros').update({ status }).eq('id', id).select('id'))
    },
    async excluirLocal() {
      throw new ErroApiAlunos('Exclusão habilitada somente para fichas simuladas.')
    },
    async concluirExclusao(id, modo) {
      const resposta = await executar(() =>
        cliente.rpc('concluir_exclusao_aluno', { p_pedido: id, p_modo: modo }),
      )
      if (resposta === (modo === 'excluir' ? 'excluido' : 'anonimizado')) return
      const motivo = typeof resposta === 'string' ? MOTIVOS_DA_EXCLUSAO_DE_ALUNO[resposta] : undefined
      throw new ErroApiAlunos(motivo ?? 'Não foi possível concluir agora. Tente novamente.')
    },
    async marcarReembolso(id, data) {
      const resposta = await executar(() => cliente.rpc('marcar_reembolso_exclusao', { p_pedido: id, p_data: data }))
      if (resposta === 'ok') return
      const motivo = typeof resposta === 'string' ? MOTIVOS_DO_REEMBOLSO[resposta] : undefined
      throw new ErroApiAlunos(motivo ?? 'Não foi possível marcar agora. Tente novamente.')
    },
    async registrarExportacao(quantidade) {
      // Qualquer falha (rede, permissão, servidor) vira a mesma frase: sem registro, não há exportação.
      await executar(() =>
        cliente.rpc('registrar_acao_admin', {
          p_acao: 'exportar_csv_alunos',
          p_alvo: null,
          p_detalhes: { linhas: quantidade },
        }),
      ).catch(() => {
        throw new ErroApiAlunos(MENSAGEM_DA_EXPORTACAO_NAO_REGISTRADA)
      })
    },
  }
}
