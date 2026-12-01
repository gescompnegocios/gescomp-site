/**
 * Lê o corpo da requisição em partes e para assim que passar do limite, sem carregar tudo na memória.
 * Recusa corpo compactado (Content-Encoding), para não haver "bomba" de descompactação.
 * Devolve `null` quando o pedido deve ser recusado com 413.
 */
export async function lerCorpoLimitado(
  req: Request,
  limiteEmBytes: number,
): Promise<string | null> {
  const codificacao = req.headers.get('content-encoding')
  if (codificacao && codificacao.trim().toLowerCase() !== 'identity') return null
  const declarado = Number(req.headers.get('content-length') ?? '0')
  if (declarado > limiteEmBytes) return null
  if (!req.body) return ''
  const leitor = req.body.getReader()
  const decodificador = new TextDecoder()
  let tamanho = 0
  let texto = ''
  while (true) {
    const { done, value } = await leitor.read()
    if (done) break
    tamanho += value.byteLength
    if (tamanho > limiteEmBytes) {
      await leitor.cancel()
      return null
    }
    texto += decodificador.decode(value, { stream: true })
  }
  return texto + decodificador.decode()
}
