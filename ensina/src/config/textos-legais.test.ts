import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { VERSOES_LEGAIS } from '../../../supabase/functions/_shared/versoes-legais.ts'
import { descreverCampo } from '../components/ui/campo-classes.ts'
import { VERSAO_COOKIES } from '../lib/consentimento-cookies.ts'
import {
  AVISO_TEXTO_LIVRE,
  comAvisoDeTextoLivre,
  ID_AVISO_DIFICULDADE,
} from './aviso-texto-livre.ts'
import { ROTAS } from './rotas.ts'
import { COOKIES, PRIVACIDADE, REGRAS } from './textos.ts'
import { rotuloDaVersao } from './versao-legal.ts'

const fonte = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8')

describe('versão visível = versão gravada (C6)', () => {
  for (const [tipo, doc] of [
    ['privacidade', PRIVACIDADE],
    ['regras', REGRAS],
    ['cookies', COOKIES],
  ] as const) {
    it(`${tipo}: a página mostra a versão e a data de VERSOES_LEGAIS`, () => {
      const { versao, atualizadoEm } = VERSOES_LEGAIS[tipo]
      assert.equal(doc.versao, versao)
      assert.equal(doc.atualizadoEm, atualizadoEm)
      assert.equal(rotuloDaVersao(doc), `Versão ${versao} · atualizada em ${atualizadoEm}`)
      assert.match(atualizadoEm, /^\d{2}\/\d{2}\/\d{4}$/)
    })
  }

  it('a escolha de cookies guardada no navegador usa a versão da política de cookies', () => {
    assert.equal(VERSAO_COOKIES, VERSOES_LEGAIS.cookies.versao)
  })

  it('PaginaLegal mostra a linha de versão vinda do documento', () => {
    assert.match(fonte('components/PaginaLegal.tsx'), /rotuloDaVersao\(documento\)/)
  })
})

describe('conteúdo dos textos', () => {
  for (const [nome, doc] of [
    ['privacidade', PRIVACIDADE],
    ['regras', REGRAS],
    ['cookies', COOKIES],
  ] as const) {
    it(`${nome}: sem marcas internas (comentários, sumário, legenda) e com referências`, () => {
      const json = JSON.stringify(doc)
      assert.doesNotMatch(json, /<!--|IMPLEMENTAÇÃO|clausula:/)
      assert.ok(doc.secoes.length >= 5)
      assert.ok((doc.referencias?.length ?? 0) > 0, 'as referências ficam no fim')
      assert.ok(!doc.secoes.some((s) => /sum[aá]rio/i.test(s.titulo)))
    })
  }

  it('os marcadores de pendência continuam no texto (a trava depende deles)', () => {
    assert.match(JSON.stringify(PRIVACIDADE), /\[A DEFINIR: razão social e CNPJ da GESCOMP Ensina\]/)
    assert.match(JSON.stringify(REGRAS), /\[CONFIRMAR/)
  })
})

describe('rota /cookies', () => {
  it('existe em ROTAS e está ligada ao roteador, ao SEO, à faixa e aos rodapés', () => {
    assert.equal(ROTAS.cookies, '/cookies')
    assert.match(fonte('app/router.tsx'), /path: ROTAS\.cookies/)
    assert.match(fonte('config/seo.ts'), /\[ROTAS\.cookies\]/)
    assert.match(fonte('app/layouts/LayoutPublico.tsx'), /ROTAS\.cookies/)
    assert.match(fonte('components/inicio/RodapeDaMentoria.tsx'), /ROTAS\.cookies/)
  })

  it('"Saiba mais" da faixa leva a /cookies, não à seção da privacidade', () => {
    const faixa = fonte('components/BannerCookies.tsx')
    assert.match(faixa, /to=\{ROTAS\.cookies\}/)
    assert.doesNotMatch(faixa, /secao-pixel-e-cookies/)
  })

  it('a página da rota mostra o documento COOKIES', () => {
    assert.match(fonte('app/paginas/publico/PaginaCookies.tsx'), /documento=\{COOKIES\}/)
  })
})

describe('aviso nos campos de texto livre (B5)', () => {
  it('usa o texto combinado', () => {
    assert.equal(
      AVISO_TEXTO_LIVRE,
      'Não escreva dados sensíveis (saúde, religião, etc.) nem dados de outras pessoas.',
    )
  })

  it('nos campos comuns, o aviso entra como ajuda e o campo o liga por aria-describedby', () => {
    assert.equal(comAvisoDeTextoLivre(), AVISO_TEXTO_LIVRE)
    assert.equal(comAvisoDeTextoLivre('Dica.'), `Dica. ${AVISO_TEXTO_LIVRE}`)
    assert.equal(descreverCampo('campo', comAvisoDeTextoLivre()), 'campo-ajuda')
    assert.equal(descreverCampo('campo', comAvisoDeTextoLivre(), 'erro'), 'campo-ajuda campo-erro')
  })

  it('o campo "dificuldade" do funil tem o aviso e o liga por aria-describedby', () => {
    const passos = fonte('features/funil/Passos.tsx')
    assert.equal(ID_AVISO_DIFICULDADE, 'aviso-dificuldade')
    assert.match(passos, /<p id=\{ID_AVISO_DIFICULDADE\}[^>]*>\s*\{AVISO_TEXTO_LIVRE\}/)
    assert.match(passos, /aria-describedby=\{`\$\{ID_AVISO_DIFICULDADE\} dica-dificuldade/)
  })

  for (const arquivo of [
    'features/funil/Passos.tsx', // "outro tema" e "dificuldade"
    'app/paginas/publico/PaginaCadastro.tsx', // "o que você espera"
    'app/paginas/aluno/PaginaAlunoAgendar.tsx', // "outro assunto" e "dúvida"
    'app/paginas/publico/PaginaSeusDireitos.tsx', // "conte mais"
  ]) {
    it(`${arquivo} usa o aviso nos campos de texto livre`, () => {
      assert.match(fonte(arquivo), /comAvisoDeTextoLivre\(|AVISO_TEXTO_LIVRE/)
    })
  }
})
