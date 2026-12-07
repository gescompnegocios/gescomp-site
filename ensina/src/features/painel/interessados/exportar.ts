/**
 * Exportação da planilha de interessados (LGPD): o registro da ação no servidor vem ANTES do arquivo.
 * Se o registro falhar, o erro (já em português) sobe e nada é gerado nem baixado.
 */
import type { ApiInteressados } from './api.ts'
import { baixarArquivoDeTexto } from './baixar.ts'
import { gerarCsv, nomeDoArquivoCsv } from './csv.ts'
import type { Lead } from './tipos.ts'

export async function exportarInteressados(
  api: Pick<ApiInteressados, 'registrarExportacao'>,
  leads: readonly Lead[],
  baixar: typeof baixarArquivoDeTexto = baixarArquivoDeTexto,
  agora: Date = new Date(),
): Promise<void> {
  if (leads.length === 0) return
  await api.registrarExportacao(leads.length)
  baixar(nomeDoArquivoCsv(agora), gerarCsv(leads), 'text/csv;charset=utf-8')
}
