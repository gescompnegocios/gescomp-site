import type { PerfilDoUsuario, UsuarioAuth } from './api.ts'

/**
 * Situação da sessão no app.
 *  - carregando: ainda não sabemos (restaurando a sessão ou lendo o perfil). Nada protegido aparece.
 *  - sem-sessao: ninguém logado. `motivo` diferencia a visita comum de quem acabou de sair.
 *  - perfil-indisponivel: há sessão, mas o perfil não pôde ser lido (rede ou falta de perfil).
 *  - autenticado: sessão e perfil prontos.
 */
export type EstadoDaSessao =
  | { tipo: 'carregando' }
  | { tipo: 'sem-sessao'; motivo: 'inicial' | 'saiu' | 'expirou' }
  | { tipo: 'perfil-indisponivel'; usuario: UsuarioAuth; recuperacaoConfirmada?: boolean }
  | { tipo: 'autenticado'; usuario: UsuarioAuth; perfil: PerfilDoUsuario; recuperacaoConfirmada?: boolean }

export const ESTADO_INICIAL: EstadoDaSessao = { tipo: 'carregando' }
