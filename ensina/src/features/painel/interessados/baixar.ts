/** Baixa um texto como arquivo pelo navegador (usado na planilha CSV). */
export function baixarArquivoDeTexto(nome: string, conteudo: string, tipo: string): void {
  const blob = new Blob([conteudo], { type: tipo })
  const url = URL.createObjectURL(blob)
  const ancora = document.createElement('a')
  ancora.href = url
  ancora.download = nome
  ancora.rel = 'noopener'
  document.body.append(ancora)
  ancora.click()
  ancora.remove()
  // Dá tempo ao navegador de iniciar o download antes de liberar o endereço.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
