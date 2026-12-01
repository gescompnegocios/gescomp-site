/** Contrato de mídia do servidor local, compartilhado pelo seletor e pelo upload. */
export const LIMITE_VIDEO_VSL = 12 * 1024 * 1024
export const ACEITE_VIDEO_VSL = '.mp4,.webm,video/mp4,video/webm'
export type TipoDoVideoDaVsl = 'video/mp4' | 'video/webm'

export function tipoDoVideoDaVsl(nome: string): TipoDoVideoDaVsl | null {
  if (/\.mp4$/i.test(nome)) return 'video/mp4'
  if (/\.webm$/i.test(nome)) return 'video/webm'
  return null
}

export type ArquivoVsl = { valido: true; tipo: TipoDoVideoDaVsl } | { valido: false; erro: string }

/** Validação de conforto na interface. O servidor confere novamente e valida os bytes. */
export function conferirArquivoDaVsl(arquivo: Pick<File, 'name' | 'size' | 'type'>): ArquivoVsl {
  const tipo = tipoDoVideoDaVsl(arquivo.name)
  if (
    !tipo ||
    (arquivo.type && arquivo.type !== tipo && arquivo.type !== 'application/octet-stream')
  )
    return { valido: false, erro: 'Escolha um arquivo MP4 ou WebM.' }
  if (arquivo.size <= 0) return { valido: false, erro: 'O arquivo está vazio.' }
  if (arquivo.size > LIMITE_VIDEO_VSL)
    return { valido: false, erro: 'O vídeo ultrapassa o limite de 12 MB desta prévia.' }
  return { valido: true, tipo }
}
