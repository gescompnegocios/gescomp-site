// Roda os testes SQL num Postgres descartável em memória (PGlite), após os stubs do Supabase e todas as migrações.
// Uso: GESCOMP_PGLITE=<pasta com @electric-sql/pglite instalado> node supabase/tests/rodar-sql-local.mjs [arquivo.sql ...]
// Sem arquivos, roda todos os .sql desta pasta (menos os stubs). Nada sai da máquina.
import { readFile, readdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const aqui = fileURLToPath(new URL('.', import.meta.url))
const pasta = process.env.GESCOMP_PGLITE
if (!pasta) {
  console.error('Defina GESCOMP_PGLITE com a pasta que tem @electric-sql/pglite instalado.')
  process.exit(2)
}
const require = createRequire(join(resolve(pasta), 'package.json'))
const { PGlite } = require('@electric-sql/pglite')
const { btree_gist } = require('@electric-sql/pglite/contrib/btree_gist')
const stubs = await readFile(join(aqui, '00_stubs_supabase.sql'), 'utf8')
const migracoes = join(aqui, '..', 'migrations')
const arquivosDeMigracao = (await readdir(migracoes)).filter((f) => f.endsWith('.sql')).sort()
const testes = process.argv.slice(2).length
  ? process.argv.slice(2)
  : (await readdir(aqui)).filter((f) => f.endsWith('.sql') && !f.startsWith('00_')).sort().map((f) => join(aqui, f))

let falhas = 0
for (const teste of testes) {
  const db = new PGlite({ extensions: { btree_gist } })
  try {
    await db.exec(stubs)
    for (const f of arquivosDeMigracao) await db.exec(await readFile(join(migracoes, f), 'utf8'))
    await db.exec(await readFile(teste, 'utf8'))
    console.log('OK    ', teste)
  } catch (e) {
    falhas++
    console.log('FALHA ', teste, '=>', e.message)
  } finally {
    await db.close()
  }
}
process.exit(falhas ? 1 : 0)
