/** Funções pequenas para ler e gravar as tags do <head> (SEO). Só mexem no DOM; nada de HTML cru. */

function obter(seletor: string): Element | null {
  return document.head.querySelector(seletor)
}

/** Grava (ou remove, se `conteudo` for null) uma <meta name="..."> ou <meta property="...">. */
export function definirMeta(
  tipo: 'name' | 'property',
  chave: string,
  conteudo: string | null,
): void {
  const seletor = `meta[${tipo}="${chave}"]`
  let el = obter(seletor)
  if (conteudo === null) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(tipo, chave)
    document.head.appendChild(el)
  }
  el.setAttribute('content', conteudo)
}

/** Grava (ou remove) o <link rel="canonical">. */
export function definirCanonical(url: string | null): void {
  let el = obter('link[rel="canonical"]')
  if (url === null) {
    el?.remove()
    return
  }
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', url)
}
