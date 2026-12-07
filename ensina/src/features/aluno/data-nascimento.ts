/**
 * Data de nascimento (T-069 / T-073): opcional, com base no consentimento. O aluno pode apagá-la quando quiser
 * (LGPD art. 8º, §5º), pela função `apagar_minha_data_nascimento`, que só mexe na própria ficha.
 */
export const TEXTO_FINALIDADE_NASCIMENTO =
  'Opcional. Usamos para conferir a idade mínima de 18 anos e para estatística interna de faixa etária do público. Você pode apagar quando quiser.'

export const MENSAGEM_DE_NASCIMENTO_APAGADO = 'Data de nascimento apagada.'
export const MENSAGEM_DE_NASCIMENTO_FALHOU = 'Não foi possível apagar a data de nascimento agora. Tente novamente.'

export interface ClienteDeNascimento {
  rpc(funcao: string): PromiseLike<{ data: unknown; error: unknown }>
}

/** Apaga a data de nascimento do aluno logado. Lança `Error` com a frase pronta se falhar. */
export async function apagarDataDeNascimento(cliente: ClienteDeNascimento): Promise<void> {
  let r: { data: unknown; error: unknown }
  try {
    r = await cliente.rpc('apagar_minha_data_nascimento')
  } catch {
    throw new Error(MENSAGEM_DE_NASCIMENTO_FALHOU)
  }
  if (r.error) throw new Error(MENSAGEM_DE_NASCIMENTO_FALHOU)
}
