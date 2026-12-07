import { campoEmail, campoNovaSenha } from '../auth/validacao.ts'
import { ehMenorDe18, MSG_DECLARACAO_OBRIGATORIA, MSG_MENOR_DE_IDADE } from '../../lib/maioridade.ts'
import { digitosDoWhatsApp } from '../funil/validacao.ts'

export type DadosBasicosCadastro = {
  nome: string
  whatsapp: string
  email: string
  senha: string
  confirmacao: string
  aceiteRegras: boolean
  aceitePrivacidade: boolean
  declaracaoMaioridade: boolean
  /** aaaa-mm-dd, opcional. */
  data_nascimento?: string
}

/** `hoje` (aaaa-mm-dd) só muda em testes; o padrão é a data de hoje em America/Sao_Paulo. */
export function validarCadastro(
  dados: DadosBasicosCadastro,
  hoje?: string,
): Record<string, string> {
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
  if (!dados.declaracaoMaioridade) erros.declaracaoMaioridade = MSG_DECLARACAO_OBRIGATORIA
  if (dados.data_nascimento && ehMenorDe18(dados.data_nascimento, hoje))
    erros.data_nascimento = MSG_MENOR_DE_IDADE
  return erros
}
