import type { Aluno } from './tipos.ts'

const perigos = /^[=+\-@\t\r]/
export function neutralizarCelula(valor: string | number | null | undefined): string {
  let texto = valor == null ? '' : String(valor)
  if (typeof valor !== 'number' && perigos.test(texto)) texto = `'${texto}`
  return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto
}

const data = (valor: string | null) =>
  valor
    ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(valor))
    : ''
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
      data(contrato?.pago_em ?? null),
      `${a.encontros.filter((e) => e.status === 'realizado').length} de ${contrato?.encontros_total ?? 0}`,
      a.status,
    ]
  })
  return (
    '\uFEFF' +
    [colunas, ...linhas].map((l) => l.map(neutralizarCelula).join(';')).join('\r\n') +
    '\r\n'
  )
}
