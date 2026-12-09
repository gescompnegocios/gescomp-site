import type { DocumentoLegal } from '../../config/textos.ts'
export function documentoValido(valor: unknown): valor is DocumentoLegal {
  if (!valor || typeof valor !== 'object') return false
  const d = valor as Record<string, unknown>
  const texto = (s: unknown): s is string => typeof s === 'string' && s.trim() !== ''
  const lista = (x: unknown): x is string[] =>
    Array.isArray(x) && x.every((v) => typeof v === 'string')
  const ids = new Set<string>()
  return (
    (d.situacao !== 'final' || !JSON.stringify(d).includes('[A DEFINIR]')) &&
    texto(d.titulo) &&
    texto(d.descricao) &&
    (d.situacao === 'minuta' || d.situacao === 'final') &&
    typeof d.avisoDeMinuta === 'string' &&
    (d.situacao !== 'minuta' || texto(d.avisoDeMinuta)) &&
    texto(d.atualizadoEm) &&
    lista(d.introducao) &&
    d.introducao.some(texto) &&
    Array.isArray(d.secoes) &&
    d.secoes.length > 0 &&
    d.secoes.every((v: unknown) => {
      if (!v || typeof v !== 'object') return false
      const s = v as Record<string, unknown>
      if (!texto(s.id) || ids.has(s.id)) return false
      ids.add(s.id)
      return (
        texto(s.titulo) &&
        ['paragrafos', 'itens', 'depois'].every((k) => s[k] === undefined || lista(s[k])) &&
        (s.aDefinir === undefined || typeof s.aDefinir === 'string') &&
        (d.situacao !== 'final' || !texto(s.aDefinir)) &&
        (texto(s.aDefinir) ||
          [s.paragrafos, s.itens, s.depois].some((v) => lista(v) && v.some(texto)))
      )
    })
  )
}
