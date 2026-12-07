import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  arquivosPublicaveis,
  contarMarcadores,
  varrerArquivos,
} from '../../scripts/verificar-textos-legais.ts'

const SCRIPT = fileURLToPath(new URL('../../scripts/verificar-textos-legais.ts', import.meta.url))
const RAIZ_DO_APP = fileURLToPath(new URL('../..', import.meta.url))

function rodar(arquivos: string[]) {
  return spawnSync(process.execPath, [SCRIPT, ...arquivos], { encoding: 'utf8' })
}

describe('trava dos textos legais', () => {
  it('conta os três marcadores (com e sem explicação) e a seção "aDefinir"', () => {
    const texto = "a [A DEFINIR: x] b [CONFIRMAR] c [PREENCHER: y]\n  aDefinir: 'z',\n"
    assert.equal(contarMarcadores(texto), 4)
  })

  it('texto sem marcador conta zero (colchetes comuns e links não contam)', () => {
    assert.equal(contarMarcadores('veja [a política](/privacidade) e [1] depois; a definir com calma'), 0)
  })

  describe('como programa', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'trava-textos-'))
    const comMarcador = join(pasta, 'com.ts')
    const semMarcador = join(pasta, 'sem.ts')
    writeFileSync(comMarcador, "export const T = 'Foro: [A DEFINIR: cidade] e [CONFIRMAR: advogado]'\n")
    writeFileSync(semMarcador, "export const T = 'Foro: Aracaju/SE'\n")

    it('com marcador: sai com código 1 e lista arquivo e contagem', () => {
      const r = rodar([comMarcador])
      assert.equal(r.status, 1)
      assert.match(r.stdout, /BLOQUEADA: 2 marcador/)
      assert.match(r.stdout, /com\.ts: 2/)
    })

    it('sem marcador: sai com código 0', () => {
      const r = rodar([semMarcador])
      assert.equal(r.status, 0, r.stdout + r.stderr)
      assert.match(r.stdout, /sem pendências/)
    })

    it('um arquivo com e outro sem: ainda falha, listando só o que tem', () => {
      const r = rodar([semMarcador, comMarcador])
      assert.equal(r.status, 1)
      assert.doesNotMatch(r.stdout, /sem\.ts/)
    })

    after(() => rmSync(pasta, { recursive: true, force: true }))
  })

  it('a lista padrão cobre os três textos legais, os metadados e o canal do titular', () => {
    const nomes = arquivosPublicaveis(RAIZ_DO_APP).map((a) => a.replaceAll('\\', '/'))
    for (const esperado of [
      'src/config/textos.ts',
      'src/config/textos-privacidade.ts',
      'src/config/textos-regras.ts',
      'src/config/textos-cookies.ts',
      'src/config/metadados-legais.ts',
      'src/features/titular/conteudo.ts',
    ]) {
      assert.ok(nomes.some((n) => n.endsWith(esperado)), `faltou ${esperado}`)
    }
    // Todos os arquivos da lista existem e são legíveis (a trava não passa em silêncio).
    assert.doesNotThrow(() => varrerArquivos(arquivosPublicaveis(RAIZ_DO_APP)))
  })
})
