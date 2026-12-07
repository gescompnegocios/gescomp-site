/**
 * Exportação da planilha de alunos (LGPD): o registro da ação no servidor vem ANTES do arquivo.
 * Se o registro falhar, o erro (já em português) sobe e nada é gerado nem baixado. Mesmo padrão dos interessados.
 */
import { formatarData } from '../../../lib/datas.ts'
import { baixarArquivoDeTexto } from '../interessados/baixar.ts'
import type { ApiAlunos } from './api.ts'
import { gerarCsv } from './csv.ts'
import type { Aluno } from './tipos.ts'

/** alunos-2026-12-07.csv (data de Brasília). */
export function nomeDoArquivoCsvDeAlunos(agora: Date = new Date()): string {
  const [d, m, a] = formatarData(agora).split('/')
  return `alunos-${a}-${m}-${d}.csv`
}

export async function exportarAlunos(
  api: Pick<ApiAlunos, 'registrarExportacao'>,
  alunos: readonly Aluno[],
  baixar: typeof baixarArquivoDeTexto = baixarArquivoDeTexto,
  agora: Date = new Date(),
): Promise<void> {
  if (alunos.length === 0) return
  await api.registrarExportacao(alunos.length)
  baixar(nomeDoArquivoCsvDeAlunos(agora), gerarCsv(alunos), 'text/csv;charset=utf-8')
}
