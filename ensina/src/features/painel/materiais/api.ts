import type { SupabaseClient } from '@supabase/supabase-js'

export const TAMANHO_MAXIMO_MATERIAL = 20 * 1024 * 1024
export const TIPOS_DE_MATERIAL = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
  'application/zip',
])

export function validarMaterial(file: File, titulo: string): string | null {
  if (!titulo.trim()) return 'Informe um título para o material.'
  if (titulo.trim().length > 160) return 'O título deve ter até 160 caracteres.'
  if (file.size === 0) return 'O arquivo está vazio.'
  if (file.size > TAMANHO_MAXIMO_MATERIAL) return 'O arquivo deve ter no máximo 20 MB.'
  if (!TIPOS_DE_MATERIAL.has(file.type))
    return 'Tipo não permitido. Envie PDF, DOCX, XLSX, PPTX, PNG, JPG ou ZIP.'
  return null
}

function nomeSeguro(nome: string) {
  return (
    nome
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w.-]+/g, '_')
      .slice(-120) || 'material'
  )
}

function enviarComProgresso(
  url: string,
  file: File,
  progresso: (percentual: number | null) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const pedido = new XMLHttpRequest()
    let percentual = 0
    pedido.open('PUT', url)
    pedido.setRequestHeader('Content-Type', file.type)
    pedido.setRequestHeader('x-upsert', 'false')
    pedido.setRequestHeader('cache-control', 'max-age=3600')
    pedido.upload.onprogress = (evento) => {
      percentual = evento.lengthComputable ? Math.round((evento.loaded / evento.total) * 100) : 0
      progresso(evento.lengthComputable ? percentual : null)
    }
    pedido.onerror = () =>
      reject(new Error('Não foi possível enviar o arquivo. Confira sua conexão e tente novamente.'))
    pedido.onload = () => {
      if (pedido.status < 200 || pedido.status >= 300) {
        reject(new Error('Não foi possível enviar o arquivo. Confira o acesso e tente novamente.'))
        return
      }
      if (percentual < 100) progresso(100)
      resolve()
    }
    pedido.send(file)
  })
}
export async function enviarMaterial(
  cliente: SupabaseClient,
  entrada: {
    contratacaoId: string
    encontroId: string | null
    titulo: string
    arquivo: File
    avisarAluno: boolean
  },
  progresso: (percentual: number | null) => void = () => {},
) {
  const erro = validarMaterial(entrada.arquivo, entrada.titulo)
  if (erro) throw new Error(erro)
  const caminho = `contratacoes/${entrada.contratacaoId}/${crypto.randomUUID()}-${nomeSeguro(entrada.arquivo.name)}`
  progresso(null)
  const url = await cliente.storage.from('materiais').createSignedUploadUrl(caminho)
  if (url.error || !url.data?.signedUrl)
    throw new Error('Não foi possível preparar o envio. Confira o acesso e tente novamente.')
  await enviarComProgresso(url.data.signedUrl, entrada.arquivo, progresso)
  const registro = await cliente
    .from('materiais')
    .insert({
      contratacao_id: entrada.contratacaoId,
      encontro_id: entrada.encontroId,
      titulo: entrada.titulo.trim(),
      arquivo_path: caminho,
      nome_arquivo: entrada.arquivo.name,
      mime: entrada.arquivo.type,
      tamanho_bytes: entrada.arquivo.size,
    })
    .select('id')
    .single()
  let registroId = registro.data?.id
  const codigo = registro.error?.code ?? ''
  const rejeitado =
    registro.status >= 400 &&
    registro.status < 500 &&
    /^(22|23|42)[0-9A-Z]{3}$/.test(codigo) &&
    codigo !== '23505'
  if (!registroId && rejeitado) {
    const limpeza = await cliente.storage.from('materiais').remove([caminho])
    throw new Error(
      limpeza.error
        ? 'Não foi possível registrar o material e o arquivo temporário permaneceu no Storage para limpeza.'
        : 'Não foi possível registrar o material. O arquivo temporário foi removido.',
    )
  }
  if (!registroId) {
    // A gravação pode ter sido concluída apesar de a resposta não chegar.
    const confirmado = await cliente
      .from('materiais')
      .select('id')
      .eq('arquivo_path', caminho)
      .maybeSingle()
    registroId = confirmado.data?.id
    if (confirmado.error || !registroId)
      throw new Error(
        'Não foi possível confirmar o envio. O arquivo foi preservado. Confira a ficha antes de tentar novamente.',
      )
  }
  if (!entrada.avisarAluno) return { emailEnviado: null as boolean | null }
  const aviso = await cliente.functions.invoke('notificar', {
    body: { tipo: 'material_disponivel', id: registroId },
  })
  if (aviso.error) return { emailEnviado: false }
  const resultado = aviso.data as { ok?: boolean } | null
  return { emailEnviado: resultado?.ok === true }
}

export async function baixarMaterial(
  cliente: SupabaseClient,
  caminho: string,
  nomeArquivo: string,
) {
  const resultado = await cliente.storage.from('materiais').createSignedUrl(caminho, 60 * 60, {
    download: nomeArquivo,
  })
  if (resultado.error || !resultado.data?.signedUrl)
    throw new Error('Não foi possível preparar o download. Tente novamente.')
  return resultado.data.signedUrl
}

export async function excluirMaterial(cliente: SupabaseClient, id: string, caminho: string) {
  const arquivo = await cliente.storage.from('materiais').remove([caminho])
  if (arquivo.error)
    throw new Error(
      'O arquivo não pôde ser apagado; o material continua listado para você tentar novamente.',
    )
  const removido = await cliente.from('materiais').delete().eq('id', id).select('id')
  if (removido.error || !removido.data?.length)
    throw new Error(
      'O arquivo foi apagado, mas o registro ainda aparece. Atualize a lista e tente novamente.',
    )
}
