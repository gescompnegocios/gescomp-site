// Confere o pacote gerado (`dist/`) antes de publicar: nada secreto e nada de demonstração.
// Uso: npm run build && node scripts/verificar-dist.mjs [pasta]. Mostra só o arquivo e o tipo, nunca o valor.
// A URL e a chave pública (anon/publishable) do Supabase aparecem de propósito: sozinhas não dão acesso
// a nada, porque o banco decide tudo por RLS e permissões.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const pasta = process.argv[2] ?? fileURLToPath(new URL('../dist', import.meta.url))
const PROIBIDOS = [
  ['chave secreta do Supabase', /sb_secret_[A-Za-z0-9_-]{10,}/],
  ['chave do Resend', /\bre_[A-Za-z0-9]{16,}/],
  ['menção a service_role', /service_role/],
  ['chave privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['token do GitHub', /\bgh[pousr]_[A-Za-z0-9]{30,}/],
  ['conta de demonstração', /@ensina\.test/],
  ['senha de demonstração', /SenhaDeTeste/],
]

async function arquivos(dir) {
  const saida = []
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const caminho = join(dir, item.name)
    if (item.isDirectory()) saida.push(...(await arquivos(caminho)))
    else saida.push(caminho)
  }
  return saida
}

const problemas = []
for (const arquivo of await arquivos(pasta)) {
  const nome = arquivo.slice(pasta.length + 1)
  if (nome.endsWith('.map')) problemas.push(`${nome}: mapa do código-fonte publicado`)
  if (!/\.(js|mjs|css|html|json|txt|xml|webmanifest)$|_headers$|_redirects$/.test(nome)) continue
  const texto = await readFile(arquivo, 'utf8')
  for (const [tipo, padrao] of PROIBIDOS) if (padrao.test(texto)) problemas.push(`${nome}: ${tipo}`)
  // Qualquer JWT no pacote precisa ser de papel anon.
  for (const jwt of texto.match(
    /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
  ) ?? []) {
    let papel = 'ilegível'
    try {
      papel =
        JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8')).role ?? 'sem papel'
    } catch {}
    if (papel !== 'anon') problemas.push(`${nome}: JWT com papel "${papel}"`)
  }
}

if (problemas.length) {
  console.error('Pacote REPROVADO:\n  ' + problemas.join('\n  '))
  process.exit(1)
}
console.log(`Pacote aprovado: ${pasta} sem segredos, contas de teste ou mapas de código.`)
