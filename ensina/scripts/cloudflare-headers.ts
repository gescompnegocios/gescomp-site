const marker = '{{SUPABASE_ORIGIN}}'

export function gerarCabecalhos(template: string, supabaseUrl = ''): string {
  if (template.split(marker).length !== 2) throw new Error('Origem ausente no modelo de CSP.')
  const value = supabaseUrl.trim()
  if (!value) return template.replace(' ' + marker, '')
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('VITE_SUPABASE_URL deve indicar somente a origem do banco.')
  }
  const local = ['localhost', '127.0.0.1'].includes(url.hostname)
  if (
    (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    /[;*?#\s]/.test(value)
  ) {
    throw new Error('VITE_SUPABASE_URL deve indicar somente a origem do banco.')
  }
  return template.replace(marker, url.origin)
}
