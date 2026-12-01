import { progressoDaContratacao } from './operacoes.ts'
import type { Aluno } from './tipos.ts'

const perigos = /^[=+\-@\t\r]/
export function neutralizarCelula(valor: string | number | null | undefined): string {
  let texto = valor == null ? '' : String(valor)
  if (typeof valor !== 'number' && perigos.test(texto)) texto = `'${texto}`
  return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
}

const dataDePagamento = (valor: string | null) => valor?.split('-').reverse().join('/') ?? ''
export function gerarCsv(alunos: readonly Aluno[]): string {
  const colunas = [
    'Nome',
    'WhatsApp',
    'E-mail',
    'Cidade',
    'UF',
    'Tema',
    'Formato',
    'Valor',
    'Pago em',
    'Encontros',
    'Status',
  ]
  const linhas = alunos.map((a) => {
    const contrato = a.contratacoes[0]
    return [
      a.nome,
      a.whatsapp,
      a.email,
      a.cidade,
      a.uf,
      a.tema,
      a.formato,
      contrato?.valor ?? '',
      dataDePagamento(contrato?.pago_em ?? null),
      progressoDaContratacao(contrato, a.encontros),
      a.status,
    ]
  })
  return (
    '\uFEFF' +
    [colunas, ...linhas].map((l) => l.map(neutralizarCelula).join(';')).join('\r\n') +
    '\r\n'
  )
}
