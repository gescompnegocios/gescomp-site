import type { Aluno, Contratacao, Encontro } from './tipos.ts'

export function filtrarAlunos(
  alunos: readonly Aluno[],
  busca: string,
  status: 'todos' | 'ativo' | 'inativo',
) {
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  return alunos.filter((aluno) => {
    const statusOk = status === 'todos' || aluno.status === status
    const texto = [aluno.nome, aluno.email, aluno.whatsapp, aluno.cidade, aluno.tema]
      .join(' ')
      .toLocaleLowerCase('pt-BR')
    return statusOk && (!termo || texto.includes(termo))
  })
}

export function podeAgendar(aluno: Pick<Aluno, 'ativo'>): boolean {
  return aluno.ativo
}

export function progressoDaContratacao(
  contrato: Contratacao | undefined,
  encontros: readonly Encontro[],
): string {
  if (!contrato) return '0 de 0'
  const realizados = encontros.filter(
    (e) => e.contratacao_id === contrato.id && e.status === 'realizado',
  ).length
  return `${realizados} de ${contrato.encontros_total}`
}
