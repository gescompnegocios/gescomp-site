import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, it } from 'node:test'
import { lerCadastroDeTema, temasIniciaisDoCatalogo } from '../../config/catalogo-de-temas.ts'
import { criarCatalogoDeTemasLocal } from '../../../scripts/temas-locais.mjs'

const exemplo = {
  titulo: 'Conciliação para serviços',
  descricao: 'Roteiro de conferência.',
  tipo: 'complementar',
}

describe('Catálogo local da agenda', () => {
  it('parte dos doze assuntos atuais em ordem, com descrições do encarte', () => {
    const temas = temasIniciaisDoCatalogo()
    assert.equal(temas.length, 12)
    assert.equal(temas.filter((tema) => tema.tipo === 'modulo').length, 6)
    assert.equal(temas.filter((tema) => tema.tipo === 'complementar').length, 6)
    assert.ok(temas.every((tema) => tema.ativo && tema.descricao.length > 0))
    assert.equal(temas[0]?.slug, 'abertura-legalizacao')
    assert.equal(temas.at(-1)?.titulo, 'IRPF na prática')
  })

  it('valida título, descrição e categoria sem limitar a escrita em português', () => {
    assert.deepEqual(
      lerCadastroDeTema({ ...exemplo, titulo: '   Créditos   fiscais  ' })?.titulo,
      'Créditos fiscais',
    )
    assert.equal(lerCadastroDeTema({ ...exemplo, titulo: '..' }), null)
    assert.equal(lerCadastroDeTema({ ...exemplo, descricao: 'x'.repeat(281) }), null)
    assert.equal(lerCadastroDeTema({ ...exemplo, tipo: 'outro' }), null)
  })

  it('não reutiliza o slug de um registro antigo e bloqueia duplicidade de nome', () => {
    const db = new DatabaseSync(':memory:')
    try {
      const catalogo = criarCatalogoDeTemasLocal(db)
      const novo = catalogo.criar(exemplo).tema
      assert.equal(novo?.slug, 'conciliacao-para-servicos')
      assert.ok(novo?.ativo)
      assert.deepEqual(catalogo.criar({ ...exemplo, titulo: '  conciliacao PARA servicos  ' }), {
        erro: 'duplicado',
      })
      assert.deepEqual(catalogo.editar(novo!.slug, { ...exemplo, titulo: 'Simples Nacional' }), {
        erro: 'duplicado',
      })
      const renomeado = catalogo.editar(novo!.slug, {
        ...exemplo,
        titulo: 'Conciliação e revisão',
      }).tema
      assert.equal(renomeado?.slug, novo?.slug)
      assert.equal(catalogo.criar(exemplo).tema?.slug, 'conciliacao-para-servicos-2')
      assert.equal(catalogo.criar({ ...exemplo, titulo: 'Entrar' }).tema?.slug, 'entrar-2')
    } finally {
      db.close()
    }
  })

  it('desativa sem apagar, mantém mudanças após nova conexão e permite reativar', () => {
    const arquivo = join(mkdtempSync(join(tmpdir(), 'gescomp-temas-qa-')), 'isolado.sqlite')
    const escrita = new DatabaseSync(arquivo)
    const catalogo = criarCatalogoDeTemasLocal(escrita)
    const tema = catalogo.criar(exemplo).tema
    const original = catalogo.ativo('simples-nacional')
    assert.ok(original)
    catalogo.definirAtivo(tema!.slug, false)
    catalogo.editar(original!.slug, { ...original, titulo: 'Simples Nacional · prática' })
    catalogo.definirAtivo(original!.slug, false)
    escrita.close()
    const leitura = new DatabaseSync(arquivo)
    try {
      const restaurado = criarCatalogoDeTemasLocal(leitura)
      assert.equal(restaurado.ativo(tema!.slug), null)
      assert.equal(restaurado.ativo(original!.slug), null)
      assert.equal(
        restaurado.listar().find((t: { slug: string }) => t.slug === original!.slug)?.titulo,
        'Simples Nacional · prática',
      )
      assert.equal(
        restaurado.listar().find((t: { slug: string }) => t.slug === tema!.slug)?.titulo,
        tema!.titulo,
      )
      assert.equal(restaurado.ativos().length, 11)
      assert.equal(restaurado.listar().length, 13)
      assert.equal(restaurado.definirAtivo(tema!.slug, true).tema?.ordem, tema!.ordem)
      assert.equal(restaurado.ativos().at(-1)?.slug, tema!.slug)
    } finally {
      leitura.close()
    }
  })
})
