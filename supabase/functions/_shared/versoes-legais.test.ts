import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { describe, it } from 'node:test'
import {
  COOKIES,
  DECLARACAO_MAIORIDADE,
  PRIVACIDADE,
  REGRAS,
} from '../../../ensina/src/config/textos.ts'
import { consentimentosAceitos, VERSOES_LEGAIS } from './versoes-legais.ts'

const sha = (doc: unknown) => createHash('sha256').update(JSON.stringify(doc), 'utf8').digest('hex')

describe('versões legais', () => {
  for (const [tipo, doc] of [
    ['privacidade', PRIVACIDADE],
    ['regras', REGRAS],
    ['cookies', COOKIES],
    ['maior_de_idade', DECLARACAO_MAIORIDADE],
  ] as const) {
    it(`${tipo}: o hash registrado é o do texto atual (mudou o texto? troque versão e sha256)`, () => {
      assert.equal(
        VERSOES_LEGAIS[tipo].sha256,
        sha(doc),
        `Texto de "${tipo}" mudou sem nova versão. Novo sha256: ${sha(doc)}`,
      )
      assert.match(VERSOES_LEGAIS[tipo].versao, /^[a-z0-9.-]{1,40}$/)
      assert.match(VERSOES_LEGAIS[tipo].atualizadoEm, /^\d{2}\/\d{2}\/\d{4}$/)
    })
  }

  for (const [tipo, doc] of [
    ['privacidade', PRIVACIDADE],
    ['regras', REGRAS],
    ['cookies', COOKIES],
  ] as const) {
    it(`${tipo}: a versão e a data mostradas na página são as gravadas`, () => {
      assert.equal(doc.versao, VERSOES_LEGAIS[tipo].versao)
      assert.equal(doc.atualizadoEm, VERSOES_LEGAIS[tipo].atualizadoEm)
    })
  }

  it('consentimentosAceitos devolve a versão vigente', () => {
    assert.deepEqual(consentimentosAceitos(['regras']), [
      { tipo: 'regras', versao: VERSOES_LEGAIS.regras.versao, texto_sha256: VERSOES_LEGAIS.regras.sha256 },
    ])
  })
})
