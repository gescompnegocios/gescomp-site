import { readFile, readdir, stat } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [, , diretorio = fileURLToPath(new URL('./dist', import.meta.url))] = process.argv
const pasta = resolve(diretorio)
const nomeSimulado = /(?:^|\/)(?:(?:api|estado|encontros|bloqueios|modo)-simulad[oa]|simulado)-[^/]+\.js$/i
const contaFicticia = /@ensina\.test\b|SenhaDeTeste123/
const credencialPrivada = /\bsb_secret_[A-Za-z0-9_-]{15,}|\bre_[A-Za-z0-9]{20,}\b/

try {
  if (!(await stat(join(pasta, 'index.html'))).isFile()) throw new Error('index.html é obrigatório.')
  const arquivos = (await readdir(join(pasta, 'assets'), { recursive: true, withFileTypes: true }))
    .filter((item) => item.isFile() && /\.(?:js|js\.map)$/i.test(item.name))
  if (!arquivos.some((item) => item.name.endsWith('.js'))) throw new Error('Nenhum JavaScript de build encontrado.')

  for (const item of arquivos) {
    const arquivo = join(item.parentPath, item.name)
    const nome = relative(pasta, arquivo).replaceAll('\\', '/')
    const codigo = await readFile(arquivo, 'utf8')
    if (nomeSimulado.test(nome) || contaFicticia.test(codigo)) {
      console.error('Demonstração incluída no build:', nome)
      process.exitCode = 1
    }
    if (credencialPrivada.test(codigo)) {
      console.error('Possível credencial privada no build:', nome)
      process.exitCode = 1
    }
  }
  if (!process.exitCode) console.log('Build sem os indicadores verificados de demonstração ou credenciais privadas.')
} catch (erro) {
  console.error('Não foi possível verificar o build:', erro.message)
  process.exitCode = 1
}
