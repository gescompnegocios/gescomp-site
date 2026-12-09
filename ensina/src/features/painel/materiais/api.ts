import type { SupabaseClient } from '@supabase/supabase-js'

export const TAMANHO_MAXIMO_MATERIAL = 20 * 1024 * 1024
export const PRAZO_DO_LINK_S = 120
export const TIPOS_DE_MATERIAL = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
])

/** Extensões aceitas por tipo MIME: o `type` do navegador vem da extensão e pode ser forjado. */
const EXTENSOES_DO_MATERIAL: Record<string, readonly string[]> = {
  'application/pdf': ['pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['xlsx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['pptx'],
  'image/png': ['png'],
  'image/jpeg': ['jpg', 'jpeg'],
}
const ASSINATURA_PDF = [0x25, 0x50, 0x44, 0x46, 0x2d]
const ASSINATURA_ZIP = [0x50, 0x4b, 0x03, 0x04] // DOCX, XLSX e PPTX são ZIP por dentro
const ASSINATURAS_DO_MATERIAL: Record<string, readonly number[]> = {
  'application/pdf': ASSINATURA_PDF,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ASSINATURA_ZIP,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ASSINATURA_ZIP,
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ASSINATURA_ZIP,
  'image/png': [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  'image/jpeg': [0xff, 0xd8, 0xff],
}

export function validarMaterial(file: File, titulo: string): string | null {
  if (!titulo.trim()) return 'Informe um título para o material.'
  if (titulo.trim().length > 160) return 'O título deve ter até 160 caracteres.'
  if (file.size === 0) return 'O arquivo está vazio.'
  if (file.size > TAMANHO_MAXIMO_MATERIAL) return 'O arquivo deve ter no máximo 20 MB.'
  if (!TIPOS_DE_MATERIAL.has(file.type))
    return 'Tipo não permitido. Envie PDF, DOCX, XLSX, PPTX, PNG ou JPG.'
  const extensao = /\.([^.\\/]+)$/.exec(file.name)?.[1]?.toLowerCase() ?? ''
  if (!EXTENSOES_DO_MATERIAL[file.type]?.includes(extensao))
    return 'A extensão do arquivo não corresponde ao tipo. Envie PDF, DOCX, XLSX, PPTX, PNG ou JPG.'
  return null
}

/** Confere os primeiros bytes do arquivo com o tipo declarado (o Storage confere o MIME e o tamanho). */
export async function conferirConteudoDoMaterial(
  file: Pick<File, 'type' | 'size' | 'slice'>,
): Promise<boolean> {
  const esperado = ASSINATURAS_DO_MATERIAL[file.type]
  if (!esperado) return false
  const inicio = new Uint8Array(await file.slice(0, esperado.length).arrayBuffer())
  if (!esperado.every((byte, i) => inicio[i] === byte)) return false
  return esperado !== ASSINATURA_ZIP || (await zipDoOfficeSeguro(file))
}

// Limites contra "bomba de compactação" nos arquivos do Office (ZIP por dentro).
export const LIMITES_DO_ZIP = { descompactado: 100 * 1024 * 1024, entradas: 1000, taxa: 100 }

/**
 * Lê só o índice (diretório central) do ZIP, sem descompactar nada, e recusa arquivos que
 * se expandiriam demais, com entradas demais, caminhos que saem da pasta ou formato ZIP64.
 */
export async function zipDoOfficeSeguro(file: Pick<File, 'size' | 'slice'>): Promise<boolean> {
  const fimLido = Math.min(file.size, 22 + 0xffff)
  const fim = new DataView(await file.slice(file.size - fimLido).arrayBuffer())
  let eocd = -1
  for (let i = fim.byteLength - 22; i >= 0; i--)
    if (fim.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  if (eocd < 0) return false
  const entradas = fim.getUint16(eocd + 10, true)
  const tamanhoDoIndice = fim.getUint32(eocd + 12, true)
  const inicioDoIndice = fim.getUint32(eocd + 16, true)
  if (entradas === 0 || entradas > LIMITES_DO_ZIP.entradas) return false
  if (inicioDoIndice === 0xffffffff || inicioDoIndice + tamanhoDoIndice > file.size) return false
  const indice = new DataView(
    await file.slice(inicioDoIndice, inicioDoIndice + tamanhoDoIndice).arrayBuffer(),
  )
  const nomes = new TextDecoder()
  let pos = 0
  let total = 0
  let compactado = 0
  let temTipos = false
  for (let n = 0; n < entradas; n++) {
    if (pos + 46 > indice.byteLength || indice.getUint32(pos, true) !== 0x02014b50) return false
    const tamCompactado = indice.getUint32(pos + 20, true)
    const tamReal = indice.getUint32(pos + 24, true)
    const tamNome = indice.getUint16(pos + 28, true)
    const tamExtra = indice.getUint16(pos + 30, true)
    const tamComentario = indice.getUint16(pos + 32, true)
    if (tamCompactado === 0xffffffff || tamReal === 0xffffffff) return false
    if (pos + 46 + tamNome > indice.byteLength) return false
    const nome = nomes.decode(new Uint8Array(indice.buffer, pos + 46, tamNome))
    if (nome.startsWith('/') || nome.includes('\\') || nome.split('/').includes('..')) return false
    if (nome === '[Content_Types].xml') temTipos = true
    total += tamReal
    compactado += tamCompactado
    if (total > LIMITES_DO_ZIP.descompactado) return false
    pos += 46 + tamNome + tamExtra + tamComentario
  }
  return temTipos && total <= Math.max(compactado, 1) * LIMITES_DO_ZIP.taxa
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
    // Sem prazo, uma conexão travada deixaria o botão "Enviando" para sempre.
    pedido.timeout = 10 * 60 * 1000
    const falhaDeRede = () =>
      reject(new Error('Não foi possível enviar o arquivo. Confira sua conexão e tente novamente.'))
    pedido.onerror = falhaDeRede
    pedido.ontimeout = falhaDeRede
    pedido.onabort = falhaDeRede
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
  if (!(await conferirConteudoDoMaterial(entrada.arquivo)))
    throw new Error('O conteúdo do arquivo não corresponde ao tipo informado. Confira o arquivo.')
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
  try {
    const aviso = await cliente.functions.invoke('notificar', {
      body: { tipo: 'material_disponivel', id: registroId },
    })
    return { emailEnviado: !aviso.error && aviso.data?.ok === true }
  } catch {
    // O material já está salvo, mesmo que a resposta do aviso não chegue.
    return { emailEnviado: false }
  }
}

export async function baixarMaterial(
  cliente: SupabaseClient,
  caminho: string,
  nomeArquivo: string,
) {
  // O link é aberto na hora; prazo curto limita o estrago se ele vazar (histórico, e-mail, captura).
  const resultado = await cliente.storage
    .from('materiais')
    .createSignedUrl(caminho, PRAZO_DO_LINK_S, {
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
