import { readFile } from 'node:fs/promises'

const site = 'https://gescompnegocios.com.br'
const ensina = 'https://ensina.gescompnegocios.com.br'
const scriptPrincipal = /<script\b[^>]*\ssrc=["'](\/assets\/[^"']+\.js)["']/
const [, , indiceDoBuild, ...extras] = process.argv
if (extras.length) throw new Error('Uso: node ensina/verificar-publicacao.mjs [dist/index.html]')
const assetEsperado = indiceDoBuild
  ? (await readFile(indiceDoBuild, 'utf8')).match(scriptPrincipal)?.[1]
  : undefined
if (indiceDoBuild && !assetEsperado) throw new Error('O índice informado não contém o script do build.')

const rotasPrivadas = [
  '/entrar',
  '/esqueci-a-senha',
  '/redefinir-senha',
  '/cadastro',
  '/cadastro/verificacao-de-publicacao',
  '/aluno',
  '/aluno/agendar',
  '/painel',
  '/painel/agenda',
  '/quero-minha-mentoria/obrigado',
]

async function verificar(url, avaliar) {
  try {
    const resposta = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8_000) })
    if (!resposta.ok) return { url, passou: false, status: resposta.status }
    const falhas = await avaliar(resposta)
    return { url, passou: falhas.length === 0, status: resposta.status, falhas }
  } catch (erro) {
    return { url, passou: false, erro: erro.cause?.code ?? erro.name }
  }
}

async function verificarEntrada(resposta) {
  const pagina = await resposta.text()
  const falhas = []
  if (!/<a\b[^>]*\shref=["']https:\/\/ensina\.gescompnegocios\.com\.br\/["']/i.test(pagina)) {
    falhas.push('Link do GESCOMP Ensina ausente')
  }
  if (!/<a\b[^>]*\shref=["']#servicos["']/i.test(pagina) || !/\sid=["']servicos["']/i.test(pagina)) {
    falhas.push('Link para os serviços contábeis ausente ou sem destino')
  }
  return falhas
}

function verificarEnsina(privada) {
  return async (resposta) => {
    const falhas = []
    const tipo = resposta.headers.get('content-type') ?? ''
    const html = await resposta.text()
    const asset = html.match(scriptPrincipal)?.[1]
    if (!tipo.startsWith('text/html') || !/<title>[^<]*GESCOMP Ensina/.test(html) ||
        !asset) {
      falhas.push('HTML do build do Ensina ausente')
    } else if (assetEsperado && asset !== assetEsperado) {
      falhas.push('Versão publicada diferente do build informado')
    }
    const csp = resposta.headers.get('content-security-policy') ?? ''
    if (!/(?:^|;)\s*frame-ancestors\s+'none'\s*(?:;|$)/i.test(csp)) {
      falhas.push("CSP sem frame-ancestors 'none'")
    }
    const robots = resposta.headers.get('x-robots-tag') ?? ''
    if (privada && (!/\bnoindex\b/i.test(robots) || !/\bnofollow\b/i.test(robots))) {
      falhas.push('X-Robots-Tag sem noindex e nofollow')
    }
    if (!privada && /\bnoindex\b/i.test(robots)) {
      falhas.push('Rota pública com noindex')
    }
    return falhas
  }
}

const resultado = await Promise.all([
  verificar(site + '/', verificarEntrada),
  ...['/', '/regras', '/privacidade', '/privacidade/institucional'].map((rota) => verificar(ensina + rota, verificarEnsina(false))),
  ...rotasPrivadas.map((rota) => verificar(ensina + rota, verificarEnsina(true))),
])
console.log(JSON.stringify({ assetEsperado: assetEsperado ?? null, resultado }, null, 2))
if (resultado.some((item) => !item.passou)) process.exitCode = 1
