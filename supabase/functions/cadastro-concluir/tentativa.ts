type Resultado = { estado: 'criado'; id: string } | { estado: 'email_existente' }
type Dependencias = { reservar(): Promise<string>; localizar(id: string): Promise<string | null>; criar(id: string): Promise<Resultado>; autenticar(id: string): Promise<boolean> }
export async function obterContaDaTentativa(deps: Dependencias): Promise<Resultado> {
  const tentativa = await deps.reservar()
  const recuperar = async (): Promise<Resultado | null> => {
    const id = await deps.localizar(tentativa)
    if (!id) return null
    return await deps.autenticar(id) ? { estado: 'criado', id } : { estado: 'email_existente' }
  }
  const existente = await recuperar()
  if (existente) return existente
  const criado = await deps.criar(tentativa)
  if (criado.estado === 'email_existente') return (await recuperar()) ?? criado
  return criado
}
