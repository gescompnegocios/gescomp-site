/**
 * `ApiAuth` SIMULADA: só para desenvolvimento, capturas de tela e testes. Não faz rede, não fala com o
 * Supabase e usa SOMENTE contas fictícias (domínio `.test`, que nunca existe na internet).
 *
 * Só é carregada quando `VITE_AUTH_SIMULADA=true` e o Supabase NÃO está configurado (ver `cliente.ts`);
 * em produção a variável fica ausente e este módulo nem entra no pacote do app.
 *
 * "Sessão" simulada: guarda apenas o e-mail fictício da conta no `sessionStorage`. Os dados de aluno
 * exclusivamente fictícios ficam no `localStorage` compartilhado com a demonstração do painel; nunca
 * grava token nem senha.
 */
import {
  ErroApiAuth,
  type ApiAuth,
  type EventoDeAuth,
  type PerfilDoUsuario,
  type UsuarioAuth,
} from './api.ts'
import { MENSAGENS } from './erros.ts'
import { SENHA_MINIMA } from './validacao.ts'
import {
  CHAVE_DOS_ALUNOS_SIMULADOS,
  lerAlunoSimuladoPorEmail,
} from '../painel/alunos/estado-simulado.ts'
import type { ArmazenamentoDosAlunos } from '../painel/alunos/estado-simulado.ts'

export const SENHA_DE_TESTE = 'SenhaDeTeste123'

export type ContaSimulada = {
  id: string
  email: string
  senha: string
  /** `null` = conta de login sem linha em `perfis` (simula o perfil indisponível). */
  perfil: { papel: 'admin' | 'aluno'; nome: string; ativo: boolean } | null
}

/** Contas fictícias. A mesma senha vale para todas e aparece na tela quando a simulação está ligada. */
export const CONTAS_SIMULADAS: readonly ContaSimulada[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'admin@ensina.test',
    senha: SENHA_DE_TESTE,
    perfil: { papel: 'admin', nome: 'Administradora de Teste', ativo: true },
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    email: 'aluna@ensina.test',
    senha: SENHA_DE_TESTE,
    perfil: { papel: 'aluno', nome: 'Aluna de Teste', ativo: true },
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    email: 'desativada@ensina.test',
    senha: SENHA_DE_TESTE,
    perfil: { papel: 'aluno', nome: 'Aluna Desativada de Teste', ativo: false },
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    email: 'semperfil@ensina.test',
    senha: SENHA_DE_TESTE,
    perfil: null,
  },
]

export type ArmazenamentoSimulado = {
  getItem(chave: string): string | null
  setItem(chave: string, valor: string): void
  removeItem(chave: string): void
}

export type OpcoesDaApiSimulada = {
  /** Demora artificial, para ver o estado "entrando". Padrão: 400 ms (use 0 nos testes). */
  atrasoMs?: number
  /** Onde lembrar quem "está logado" (só o e-mail fictício). Sem isso, a sessão some ao recarregar. */
  armazenamento?: ArmazenamentoSimulado
  /** Dados fictícios de alunos compartilhados entre o painel e a conta simulada. */
  armazenamentoDosAlunos?: ArmazenamentoDosAlunos
  /** Relógio injetável, para testar o bloqueio por tentativas. */
  agora?: () => number
}

const CHAVE = 'ensina:auth-simulada'
const TENTATIVAS_ANTES_DO_BLOQUEIO = 5
const BLOQUEIO_MS = 60_000

export function criarApiSimulada(opcoes: OpcoesDaApiSimulada = {}): ApiAuth {
  const contas = new Map(CONTAS_SIMULADAS.map((c) => [c.email, { ...c }]))
  const agora = opcoes.agora ?? (() => Date.now())
  const armazenamento = opcoes.armazenamento
  const armazenamentoDosAlunos = opcoes.armazenamentoDosAlunos
  const ouvintes = new Set<(evento: EventoDeAuth, usuario: UsuarioAuth | null) => void>()
  let falhas = 0
  let bloqueadoAte = 0
  let linkPendente: string | null = null
  // Sem armazenamento, a sessão vive só nesta instância.
  let memoria: string | null = null

  const esperar = () =>
    opcoes.atrasoMs === 0
      ? Promise.resolve()
      : new Promise((ok) => setTimeout(ok, opcoes.atrasoMs ?? 400))

  const usuarioDe = (c: ContaSimulada): UsuarioAuth => ({ id: c.id, email: c.email })
  const emitir = (evento: EventoDeAuth, usuario: UsuarioAuth | null) => {
    for (const o of [...ouvintes]) o(evento, usuario)
  }
  const emailDaSessao = (): string | null => {
    try {
      return armazenamento?.getItem(CHAVE) ?? memoria
    } catch {
      return memoria
    }
  }
  const guardar = (email: string | null) => {
    memoria = email
    try {
      if (email) armazenamento?.setItem(CHAVE, email)
      else armazenamento?.removeItem(CHAVE)
    } catch {
      // armazenamento indisponível: segue só em memória
    }
  }
  const contaDaSessao = (): ContaSimulada | null => {
    const email = emailDaSessao()
    return email ? (contas.get(email) ?? null) : null
  }

  return {
    async obterUsuario() {
      await esperar()
      const conta = contaDaSessao()
      return conta ? usuarioDe(conta) : null
    },

    async entrar(email, senha) {
      await esperar()
      if (agora() < bloqueadoAte) {
        throw new ErroApiAuth('muitas_tentativas', MENSAGENS.muitas_tentativas)
      }
      const conta = contas.get(email.trim().toLowerCase())
      if (!conta || conta.senha !== senha) {
        falhas++
        if (falhas >= TENTATIVAS_ANTES_DO_BLOQUEIO) {
          bloqueadoAte = agora() + BLOQUEIO_MS
          falhas = 0
        }
        // Mesma resposta para e-mail inexistente e senha errada.
        throw new ErroApiAuth('credenciais', MENSAGENS.credenciais)
      }
      falhas = 0
      guardar(conta.email)
      const usuario = usuarioDe(conta)
      emitir('entrou', usuario)
      return usuario
    },

    async sair() {
      await esperar()
      guardar(null)
      emitir('saiu', null)
    },

    async recuperarSenha(email) {
      await esperar()
      // Resposta idêntica exista o e-mail ou não; só lembramos o pedido para a simulação do link.
      const conta = contas.get(email.trim().toLowerCase())
      linkPendente = conta ? conta.email : null
    },

    async abrirLinkDeRecuperacaoSimulado() {
      await esperar()
      const conta = linkPendente ? contas.get(linkPendente) : undefined
      if (!conta) return false
      guardar(conta.email)
      emitir('recuperacao', usuarioDe(conta))
      return true
    },

    async definirNovaSenha(novaSenha) {
      await esperar()
      const conta = contaDaSessao()
      if (!conta) throw new ErroApiAuth('sem_sessao', MENSAGENS.sem_sessao)
      if (Array.from(novaSenha).length < SENHA_MINIMA) {
        throw new ErroApiAuth('senha_fraca', MENSAGENS.senha_fraca)
      }
      if (novaSenha === conta.senha) {
        throw new ErroApiAuth('senha_igual', MENSAGENS.senha_igual)
      }
      conta.senha = novaSenha
      linkPendente = null // o link do e-mail só vale até a senha ser trocada (uso único)
      emitir('atualizou', usuarioDe(conta))
    },

    async trocarSenha(senhaAtual, novaSenha) {
      await esperar()
      const conta = contaDaSessao()
      if (!conta) throw new ErroApiAuth('sem_sessao', MENSAGENS.sem_sessao)
      if (conta.senha !== senhaAtual) {
        throw new ErroApiAuth('senha_atual_incorreta', MENSAGENS.senha_atual_incorreta)
      }
      if (Array.from(novaSenha).length < SENHA_MINIMA) {
        throw new ErroApiAuth('senha_fraca', MENSAGENS.senha_fraca)
      }
      if (novaSenha === conta.senha) {
        throw new ErroApiAuth('senha_igual', MENSAGENS.senha_igual)
      }
      conta.senha = novaSenha
      emitir('atualizou', usuarioDe(conta))
    },

    async carregarPerfil(usuario) {
      await esperar()
      const conta = [...contas.values()].find((c) => c.id === usuario.id)
      if (!conta?.perfil) {
        throw new ErroApiAuth('perfil_indisponivel', MENSAGENS.perfil_indisponivel)
      }
      let dadosDoAluno: { nome: string; ativo: boolean } | null = null
      if (conta.perfil.papel === 'aluno' && conta.email === 'aluna@ensina.test') {
        dadosDoAluno = lerAlunoSimuladoPorEmail(conta.email, armazenamentoDosAlunos)
        if (!dadosDoAluno)
          throw new ErroApiAuth('perfil_indisponivel', MENSAGENS.perfil_indisponivel)
      }
      const perfil: PerfilDoUsuario = {
        id: conta.id,
        papel: conta.perfil.papel,
        nome: dadosDoAluno?.nome ?? conta.perfil.nome,
        email: conta.email,
        ativo: dadosDoAluno?.ativo ?? conta.perfil.ativo,
      }
      return perfil
    },

    aoMudar(ouvinte) {
      ouvintes.add(ouvinte)
      const storage = (evento: StorageEvent) => {
        const conta = contaDaSessao()
        if (evento.key === CHAVE_DOS_ALUNOS_SIMULADOS && conta?.perfil?.papel === 'aluno') {
          emitir('aluno_alterado', usuarioDe(conta))
        }
      }
      if (typeof window !== 'undefined') window.addEventListener('storage', storage)
      return () => {
        ouvintes.delete(ouvinte)
        if (typeof window !== 'undefined') window.removeEventListener('storage', storage)
      }
    },
  }
}
