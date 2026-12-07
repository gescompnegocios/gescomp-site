/** Linha de versão mostrada em cada texto legal: "Versão X · atualizada em dd/mm/aaaa". */
export function rotuloDaVersao(documento: { versao: string; atualizadoEm: string }): string {
  return `Versão ${documento.versao} · atualizada em ${documento.atualizadoEm}`
}
