import type { Aluno } from './tipos.ts'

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
