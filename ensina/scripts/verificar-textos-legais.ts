/**
 * TRAVA DE PUBLICAÇÃO dos textos legais (T-057): `npm run verificar:textos-legais` (dentro de `ensina/`).
 *
 * Varre os textos legais publicáveis e FALHA (código 1) se sobrar qualquer marcador de pendência entre
 * colchetes (A DEFINIR, CONFIRMAR ou PREENCHER) ou seção "aDefinir", listando arquivo e contagem.
 * Sai com 0 só quando não restar nenhum.
 *
 * OBRIGATÓRIO antes de QUALQUER deploy. De propósito NÃO está ligado ao `npm test` nem ao `build`:
 * enquanto as minutas tiverem pendências, ele falha e é isso que se quer na hora de publicar.
 * Quem for publicar roda este script; se falhar, os textos ainda dependem da GESCOMP ou do advogado.
 *
 * Arquivos varridos: `src/config/textos*.ts`, `src/config/metadados-legais.ts` e
 * `src/features/titular/conteudo.ts`. Para varrer outros arquivos: `node scripts/verificar-textos-legais.ts <arquivo>...`.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const MARCADOR = /\[(?:A DEFINIR|CONFIRMAR|PREENCHER)[^\]]*\]/g
const SECAO_A_DEFINIR = /^\s*aDefinir\s*:/gm

export type Achado = { arquivo: string; marcadores: number }

/** Quantos marcadores de pendência há no texto. */
export function contarMarcadores(texto: string): number {
  return (texto.match(MARCADOR)?.length ?? 0) + (texto.match(SECAO_A_DEFINIR)?.length ?? 0)
}

/** Lê os arquivos e devolve só os que têm marcador. Arquivo ilegível quebra a trava (não passa em silêncio). */
export function varrerArquivos(arquivos: readonly string[]): Achado[] {
  return arquivos
    .map((arquivo) => ({ arquivo, marcadores: contarMarcadores(readFileSync(arquivo, 'utf8')) }))
    .filter((a) => a.marcadores > 0)
}

export function arquivosPublicaveis(raizDoApp: string): string[] {
  const config = join(raizDoApp, 'src', 'config')
  const textos = readdirSync(config)
    .filter((n) => /^textos.*\.ts$/.test(n) && !n.endsWith('.test.ts'))
    .map((n) => join(config, n))
  return [
    ...textos,
    join(config, 'metadados-legais.ts'),
    join(raizDoApp, 'src', 'features', 'titular', 'conteudo.ts'),
  ]
}

export function relatorio(achados: readonly Achado[], raiz: string): string {
  const total = achados.reduce((soma, a) => soma + a.marcadores, 0)
  if (total === 0) return 'Textos legais sem pendências: pode publicar (quanto a este item).'
  const linhas = achados.map((a) => `  ${relative(raiz, a.arquivo).replaceAll('\\', '/')}: ${a.marcadores}`)
  return [
    `PUBLICAÇÃO BLOQUEADA: ${total} marcador(es) de pendência nos textos legais.`,
    ...linhas,
    'Resolva cada [A DEFINIR], [CONFIRMAR] e [PREENCHER] com a decisão da GESCOMP ou do advogado antes de publicar.',
  ].join('\n')
}

if (process.argv[1] && basename(process.argv[1]) === basename(fileURLToPath(import.meta.url))) {
  const raizDoApp = fileURLToPath(new URL('..', import.meta.url))
  const argumentos = process.argv.slice(2)
  const achados = varrerArquivos(argumentos.length > 0 ? argumentos : arquivosPublicaveis(raizDoApp))
  console.log(relatorio(achados, argumentos.length > 0 ? process.cwd() : raizDoApp))
  if (achados.length > 0) process.exitCode = 1
}
