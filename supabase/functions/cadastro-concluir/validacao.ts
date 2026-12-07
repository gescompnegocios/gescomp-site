import {
  ehMenorDe18,
  hojeEmSaoPaulo,
  MSG_DECLARACAO_OBRIGATORIA,
  MSG_MENOR_DE_IDADE,
} from '../_shared/maioridade.ts'
import { formatoDeTokenValido } from '../_shared/token-convite.ts'
import { emailValido, limparLinha, limparBloco } from '../_shared/texto.ts'
import { normalizarWhatsApp } from '../funil-enviar/validacao.ts'

export type DadosCadastro = {
  token: string
  nome: string
  whatsapp: string
  email: string
  senha: string
  aceite_regras: true
  aceite_privacidade: true
  declaracao_maioridade: true
  cpf: string
  data_nascimento: string
  situacao: string
  instituicao: string
  crc: string
  expectativa: string
}
/** `agora` só muda em testes: a idade é conferida na data de hoje em America/Sao_Paulo. */
export function validarDados(
  bruto: unknown,
  agora: Date = new Date(),
): { ok: false; erro?: string } | { ok: true; dados: DadosCadastro } {
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return { ok: false }
  const v = bruto as Record<string, unknown>
  if (
    !formatoDeTokenValido(v.token) ||
    typeof v.nome !== 'string' ||
    typeof v.whatsapp !== 'string' ||
    typeof v.email !== 'string' ||
    typeof v.senha !== 'string'
  )
    return { ok: false }
  const nome = limparLinha(v.nome),
    email = v.email.trim().toLowerCase(),
    whatsapp = normalizarWhatsApp(v.whatsapp)
  if (
    !nome ||
    nome.length > 120 ||
    !whatsapp ||
    !emailValido(email) ||
    email.length > 254 ||
    Array.from(v.senha).length < 8 ||
    new TextEncoder().encode(v.senha).length > 72 ||
    v.aceite_regras !== true ||
    v.aceite_privacidade !== true
  )
    return { ok: false }
  if (v.declaracao_maioridade !== true) return { ok: false, erro: MSG_DECLARACAO_OBRIGATORIA }
  const opcionais = [
    'cpf',
    'data_nascimento',
    'situacao',
    'instituicao',
    'crc',
    'expectativa',
  ] as const
  for (const chave of opcionais)
    if (v[chave] !== undefined && typeof v[chave] !== 'string') return { ok: false }
  const texto = (chave: (typeof opcionais)[number]) =>
    typeof v[chave] === 'string' ? (v[chave] as string).trim() : ''
  const cpf = texto('cpf').replace(/\D/g, ''),
    data_nascimento = texto('data_nascimento'),
    situacao = texto('situacao'),
    instituicao = limparLinha(texto('instituicao')),
    crc = limparLinha(texto('crc')),
    expectativa = limparBloco(texto('expectativa'))
  if (
    (cpf && cpf.length !== 11) ||
    (data_nascimento &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(data_nascimento) ||
        !Number.isFinite(Date.parse(data_nascimento)) ||
        new Date(data_nascimento).toISOString().slice(0, 10) !== data_nascimento)) ||
    (situacao && !['estudante', 'recem_formado', 'atuando', 'outro'].includes(situacao)) ||
    instituicao.length > 160 ||
    crc.length > 80 ||
    expectativa.length > 2000
  )
    return { ok: false }
  if (data_nascimento && ehMenorDe18(data_nascimento, hojeEmSaoPaulo(agora))) {
    return { ok: false, erro: MSG_MENOR_DE_IDADE }
  }
  return {
    ok: true,
    dados: {
      token: v.token,
      nome,
      whatsapp,
      email,
      senha: v.senha,
      aceite_regras: true,
      aceite_privacidade: true,
      declaracao_maioridade: true,
      cpf,
      data_nascimento,
      situacao,
      instituicao,
      crc,
      expectativa,
    },
  }
}
