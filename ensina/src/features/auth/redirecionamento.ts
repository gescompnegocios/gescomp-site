/**
 * Para onde cada pessoa vai e como validar o parâmetro `voltar` (contra open redirect).
 * Funções puras, sem React: ficam em `npm test`.
 */
import { ROTAS } from '../../config/rotas.ts'
import type { Papel } from './api.ts'

const LIMITE_DO_VOLTAR = 2048
const BASE_FALSA = 'https://base.invalid'

/** Raiz da área de cada papel. */
export function raizDoPapel(papel: Papel): string {
  return papel === 'admin' ? ROTAS.painel.resumo : ROTAS.aluno.inicio
}

/** Tela inicial de cada papel: admin vai ao painel e aluno à própria área. */
export function rotaInicialDoPapel(papel: Papel): string {
  return raizDoPapel(papel)
}

function pertenceAArea(caminho: string, raiz: string): boolean {
  return caminho === raiz || caminho.startsWith(`${raiz}/`)
}

/** Esse caminho está dentro da área do papel? (/painel para admin, /aluno para aluno) */
export function caminhoDaArea(caminho: string, papel: Papel): boolean {
  return pertenceAArea(caminho, raizDoPapel(papel))
}

/**
 * Aceita o `voltar` só se for um caminho INTERNO de área protegida (/aluno... ou /painel...).
 * Recusa: URL absoluta (`https://`), `//host`, `javascript:`, barra invertida (crua ou codificada),
 * caracteres de controle e espaços, `..` que escapa da área. Devolve o caminho normalizado
 * (caminho + parâmetros, sem o fragmento) ou `null`.
 */
export function voltarSeguro(valor: string | null | undefined): string | null {
  if (typeof valor !== 'string' || valor === '' || valor.length > LIMITE_DO_VOLTAR) return null
  // Controle, espaço (inclui tab e quebra de linha: o navegador os descartaria e o `//` reapareceria).
  // eslint-disable-next-line no-control-regex
  if (/[\u0000- \u007f-\u009f\\]/.test(valor)) return null
  if (!valor.startsWith('/') || valor.startsWith('//')) return null

  // Decodifica uma vez para pegar `%5C` (barra invertida), `%2F%2F`, `%0A` etc. escondidos.
  let decodificado: string
  try {
    decodificado = decodeURIComponent(valor)
  } catch {
    return null
  }
  // eslint-disable-next-line no-control-regex
  if (/[\u0000- \u007f-\u009f\\]/.test(decodificado)) return null
  if (decodificado.startsWith('//')) return null

  let url: URL
  try {
    url = new URL(valor, BASE_FALSA)
  } catch {
    return null
  }
  if (url.origin !== BASE_FALSA) return null
  const caminho = url.pathname
  if (caminho.startsWith('//')) return null
  const dentro =
    pertenceAArea(caminho, ROTAS.aluno.inicio) || pertenceAArea(caminho, ROTAS.painel.resumo)
  if (!dentro) return null
  return `${caminho}${url.search}`
}

/**
 * Destino depois do login. Se `voltar` for seguro E pertencer à área do papel, vai para lá;
 * caso contrário, para a tela inicial do papel (um aluno nunca é levado a /painel).
 */
export function destinoDoLogin(papel: Papel, voltar: string | null | undefined): string {
  const seguro = voltarSeguro(voltar)
  if (seguro && caminhoDaArea(seguro.split('?')[0] ?? seguro, papel)) return seguro
  return rotaInicialDoPapel(papel)
}

/** Endereço da tela de login levando de volta à rota pedida (só se ela for segura). */
export function enderecoDeEntrar(caminhoPedido?: string): string {
  const seguro = voltarSeguro(caminhoPedido)
  return seguro ? `${ROTAS.entrar}?voltar=${encodeURIComponent(seguro)}` : ROTAS.entrar
}
