/**
 * Quem pode pedir qual e-mail à função `notificar` (arquitetura.md, tabela de Edge Functions).
 *
 * - Admin (Gabriela e o suporte): pode tudo.
 * - Aluno: só `encontro_confirmado`, de um encontro PRÓPRIO, criado por ele mesmo
 *   (`criado_por = 'aluno'`) há menos de 10 minutos. Isso cobre o agendamento feito na área do
 *   aluno e impede o uso da função para enviar e-mails a outras pessoas ou fora de hora.
 */
import type { UsuarioAutenticado } from '../_shared/auth.ts'

export const TIPOS_DE_NOTIFICACAO = [
  'encontro_confirmado',
  'encontro_remarcado',
  'material_disponivel',
  'nova_contratacao',
] as const

export type TipoDeNotificacao = (typeof TIPOS_DE_NOTIFICACAO)[number]

export const JANELA_DO_ALUNO_MS = 10 * 60 * 1000
/** Tolerância para relógios de servidores diferentes (criado_em levemente "no futuro"). */
const TOLERANCIA_RELOGIO_MS = 60 * 1000

export function ehTipoValido(valor: unknown): valor is TipoDeNotificacao {
  return typeof valor === 'string' && (TIPOS_DE_NOTIFICACAO as readonly string[]).includes(valor)
}

export interface EncontroParaPermissao {
  aluno_id: string
  criado_por: string
  criado_em: string
}

export type ResultadoPermissao = { ok: true } | { ok: false; status: 403; mensagem: string }

const SEM_PERMISSAO: ResultadoPermissao = {
  ok: false,
  status: 403,
  mensagem: 'Você não tem permissão para esta ação.',
}

/** Alguns tipos dispensam consultar o encontro: só o admin chega neles. */
export function alunoPodeTentar(tipo: TipoDeNotificacao): boolean {
  return tipo === 'encontro_confirmado'
}

export function verificarPermissao(entrada: {
  usuario: UsuarioAutenticado
  tipo: TipoDeNotificacao
  encontro: EncontroParaPermissao | null
  agora: Date
}): ResultadoPermissao {
  const { usuario, tipo, encontro, agora } = entrada
  if (usuario.papel === 'admin') return { ok: true }
  if (usuario.papel !== 'aluno' || !alunoPodeTentar(tipo)) return SEM_PERMISSAO
  // Daqui em diante: aluno pedindo "encontro_confirmado".
  if (!encontro || encontro.aluno_id !== usuario.id || encontro.criado_por !== 'aluno')
    return SEM_PERMISSAO
  const criadoEm = new Date(encontro.criado_em).getTime()
  if (Number.isNaN(criadoEm)) return SEM_PERMISSAO
  const idade = agora.getTime() - criadoEm
  if (idade < -TOLERANCIA_RELOGIO_MS) return SEM_PERMISSAO
  if (idade >= JANELA_DO_ALUNO_MS) {
    return { ok: false, status: 403, mensagem: 'O prazo para enviar esta confirmação terminou.' }
  }
  return { ok: true }
}
