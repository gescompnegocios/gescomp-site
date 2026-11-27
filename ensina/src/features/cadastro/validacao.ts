import { campoEmail, campoNovaSenha } from '../auth/validacao.ts'
import { digitosDoWhatsApp } from '../funil/validacao.ts'

export type DadosBasicosCadastro = {
  nome: string
  whatsapp: string
  email: string
  senha: string
  confirmacao: string
  aceiteRegras: boolean
  aceitePrivacidade: boolean
}

export function validarCadastro(dados: DadosBasicosCadastro): Record<string, string> {
  const erros: Record<string, string> = {}
  if (!dados.nome.trim() || dados.nome.trim().length > 120) erros.nome = 'Informe seu nome.'
  if (!digitosDoWhatsApp(dados.whatsapp)) erros.whatsapp = 'Informe um WhatsApp válido com DDD.'
  const email = campoEmail.safeParse(dados.email)
  if (!email.success) erros.email = email.error.issues[0]?.message ?? 'Informe um e-mail válido.'
  const senha = campoNovaSenha.safeParse(dados.senha)
  if (!senha.success) erros.senha = senha.error.issues[0]?.message ?? 'Informe uma senha válida.'
  if (!dados.confirmacao || dados.confirmacao !== dados.senha)
    erros.confirmacao = 'As senhas não são iguais.'
  if (!dados.aceiteRegras) erros.aceiteRegras = 'Aceite as regras para continuar.'
  if (!dados.aceitePrivacidade)
    erros.aceitePrivacidade = 'Aceite a política de privacidade para continuar.'
  return erros
}
