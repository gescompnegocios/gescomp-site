export type DadosConvite = {
  nome: string
  whatsapp: string
  email: string | null
  tema: string
  encontros: number
}
export type Convite =
  | { estado: 'valido'; dados: DadosConvite }
  | { estado: 'usado' | 'expirado' | 'invalido'; mensagem: string }
export type ResultadoCadastro =
  'concluido' | 'usado' | 'expirado' | 'invalido' | 'erro' | 'incerto' | 'email_existente'
type Invocar = (nome: string, corpo: unknown) => Promise<unknown>
export function criarApiCadastro(invocar: Invocar) {
  return {
    async validar(token: string): Promise<Convite> {
      const resposta = await invocar('convite-validar', { token })
      if (!resposta || typeof resposta !== 'object')
        throw new Error('Não foi possível conferir o link.')
      const r = resposta as Record<string, unknown>
      if (r.estado === 'valido' && r.dados && typeof r.dados === 'object') {
        const d = r.dados as Record<string, unknown>
        if (
          typeof d.nome === 'string' &&
          typeof d.whatsapp === 'string' &&
          (typeof d.email === 'string' || d.email === null) &&
          typeof d.tema === 'string' &&
          typeof d.encontros === 'number'
        )
          return {
            estado: 'valido',
            dados: {
              nome: d.nome,
              whatsapp: d.whatsapp,
              email: d.email,
              tema: d.tema,
              encontros: d.encontros,
            },
          }
      }
      if (
        (r.estado === 'usado' || r.estado === 'expirado' || r.estado === 'invalido') &&
        typeof r.mensagem === 'string'
      )
        return { estado: r.estado, mensagem: r.mensagem }
      throw new Error('Não foi possível conferir o link.')
    },
    async concluir(dados: unknown): Promise<{ estado: ResultadoCadastro; emailEnviado: boolean }> {
      const resposta = await invocar('cadastro-concluir', dados)
      const estado =
        resposta && typeof resposta === 'object'
          ? (resposta as Record<string, unknown>).estado
          : null
      if (
        estado === 'concluido' ||
        estado === 'usado' ||
        estado === 'expirado' ||
        estado === 'invalido' ||
        estado === 'erro' ||
        estado === 'incerto' ||
        estado === 'email_existente'
      )
        return { estado, emailEnviado: (resposta as Record<string, unknown>).emailEnviado === true }
      throw new Error('Não foi possível concluir o cadastro.')
    },
  }
}

export function mensagemCadastro(emailEnviado: boolean): string {
  return emailEnviado
    ? 'Cadastro concluído! Enviamos um e-mail com o passo a passo.'
    : 'Cadastro concluído!'
}
