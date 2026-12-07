import { ErroApiAlunos, type ApiAlunos } from './api.ts'
import { gerarAlunosSimulados } from './dados-simulados.ts'
import {
  obterAlunosSimulados,
  salvarAlunosSimulados,
  type ArmazenamentoDosAlunos,
} from './estado-simulado.ts'
import type { DadosEditaveis, NovaContratacao } from './tipos.ts'

export type OpcoesDaApiAlunosSimulada = {
  atrasoMs?: number
  armazenamento?: ArmazenamentoDosAlunos
  agora?: () => Date
}

export function criarApiSimulada(opcoes: OpcoesDaApiAlunosSimulada = {}): ApiAlunos {
  let memoria: string | null = null
  const armazenamento = opcoes.armazenamento ?? {
    getItem: () => memoria,
    setItem: (_chave: string, valor: string) => {
      memoria = valor
    },
    removeItem: () => {
      memoria = null
    },
  }
  const atrasoMs = opcoes.atrasoMs ?? 350
  const agora = opcoes.agora ?? (() => new Date())
  const esperar = () =>
    atrasoMs > 0 ? new Promise<void>((resolve) => setTimeout(resolve, atrasoMs)) : Promise.resolve()
  const ler = () => obterAlunosSimulados(armazenamento)
  const gravar = (alunos: ReturnType<typeof gerarAlunosSimulados>) =>
    salvarAlunosSimulados(alunos, armazenamento)
  if (!armazenamento.getItem('ensina:painel-alunos:simulados')) gravar(gerarAlunosSimulados())

  const achar = (alunos: ReturnType<typeof gerarAlunosSimulados>, id: string) => {
    const aluno = alunos.find((a) => a.id === id)
    if (!aluno) throw new ErroApiAlunos('Aluno não encontrado.')
    return aluno
  }
  return {
    async listar() {
      await esperar()
      return ler()
    },
    async listarInativos() {
      // Demonstração: ninguém passa de 90 dias sem acesso nas fichas fictícias.
      await esperar()
      return []
    },
    async excluirInativo(id) {
      await esperar()
      achar(ler(), id)
      return 'excluido'
    },
    async buscar(id) {
      await esperar()
      return ler().find((a) => a.id === id) ?? null
    },
    async atualizar(id, dados: DadosEditaveis) {
      await esperar()
      const alunos = ler()
      Object.assign(achar(alunos, id), dados)
      gravar(alunos)
    },
    async salvarNota(id, texto) {
      await esperar()
      const alunos = ler()
      achar(alunos, id).nota = texto
      gravar(alunos)
    },
    async adicionarContratacao(id, dados: NovaContratacao, avisarAluno = false) {
      await esperar()
      const alunos = ler()
      const aluno = achar(alunos, id)
      aluno.contratacoes.unshift({
        ...dados,
        id: `sim-contrato-${agora().getTime()}`,
        status: 'aguardando_agendamento',
        criado_em: agora().toISOString(),
      })
      aluno.tema = dados.tema_outro
        ? `Outro assunto · ${dados.tema_outro}`
        : (dados.tema_slug ?? 'Novo tema')
      aluno.formato = `${dados.encontros_total} ${dados.encontros_total === 1 ? 'encontro' : 'encontros'}`
      aluno.progresso = `0 de ${dados.encontros_total}`
      gravar(alunos)
      return { emailEnviado: avisarAluno ? true : null }
    },
    async definirAcesso(id, ativo) {
      await esperar()
      const alunos = ler()
      const aluno = achar(alunos, id)
      aluno.ativo = ativo
      aluno.status = ativo ? 'ativo' : 'inativo'
      gravar(alunos)
    },
    async reenviarBoasVindas(id) {
      await esperar()
      achar(ler(), id)
    },
    async atualizarEncontro(id, status) {
      await esperar()
      const alunos = ler()
      for (const aluno of alunos) {
        const encontro = aluno.encontros.find((e) => e.id === id)
        if (encontro) {
          encontro.status = status
          gravar(alunos)
          return
        }
      }
      throw new ErroApiAlunos('Encontro não encontrado.')
    },
    async excluirLocal(id) {
      await esperar()
      const alunos = ler()
      achar(alunos, id)
      gravar(alunos.filter((a) => a.id !== id))
    },
    async concluirExclusao(id) {
      // Demonstração: confere que a ficha existe e não muda nada.
      await esperar()
      achar(ler(), id)
    },
    async marcarReembolso(id) {
      // Demonstração: confere que a ficha existe e não muda nada.
      await esperar()
      achar(ler(), id)
    },
    async registrarExportacao() {
      // Demonstração: nada é gravado no servidor.
    },
  }
}
