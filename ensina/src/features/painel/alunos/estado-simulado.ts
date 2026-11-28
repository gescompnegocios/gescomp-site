import { gerarAlunosSimulados } from './dados-simulados.ts'
import type { Aluno } from './tipos.ts'

import { CHAVE_DOS_ALUNOS_SIMULADOS } from './chave-simulada.ts'

export { CHAVE_DOS_ALUNOS_SIMULADOS }
export type ArmazenamentoDosAlunos = {
  getItem(chave: string): string | null
  setItem(chave: string, valor: string): void
  removeItem(chave: string): void
}

function armazenamentoDoNavegador(armazenamento?: ArmazenamentoDosAlunos) {
  if (armazenamento) return armazenamento
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

function lerLista(armazenamento?: ArmazenamentoDosAlunos): Aluno[] {
  try {
    const json = armazenamento?.getItem(CHAVE_DOS_ALUNOS_SIMULADOS)
    if (json) {
      const dados: unknown = JSON.parse(json)
      if (Array.isArray(dados)) return dados as Aluno[]
    }
  } catch {
    /* localStorage pode estar indisponível ou conter dados inválidos */
  }
  return gerarAlunosSimulados()
}

export function salvarAlunosSimulados(
  alunos: readonly Aluno[],
  armazenamento?: ArmazenamentoDosAlunos,
): void {
  try {
    armazenamentoDoNavegador(armazenamento)?.setItem(
      CHAVE_DOS_ALUNOS_SIMULADOS,
      JSON.stringify(alunos),
    )
  } catch {
    /* segue em memória */
  }
}

export function obterAlunosSimulados(armazenamento?: ArmazenamentoDosAlunos): Aluno[] {
  return structuredClone(lerLista(armazenamentoDoNavegador(armazenamento)))
}

/** Lê a ficha fictícia associada à conta de demonstração, sem consultar serviços reais. */
export function lerAlunoSimuladoPorEmail(
  email: string,
  armazenamento?: ArmazenamentoDosAlunos,
): Aluno | null {
  const normalizado = email.trim().toLocaleLowerCase('pt-BR')
  const aluno = lerLista(armazenamentoDoNavegador(armazenamento)).find(
    (a) => a.email.toLocaleLowerCase('pt-BR') === normalizado,
  )
  return aluno ? structuredClone(aluno) : null
}
