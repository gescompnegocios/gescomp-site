/**
 * Testes do parâmetro `voltar` (open redirect) e dos destinos por papel. Rodam no Node: `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  caminhoDaArea,
  destinoDoLogin,
  enderecoDeEntrar,
  rotaInicialDoPapel,
  voltarSeguro,
} from './redirecionamento.ts'

describe('voltarSeguro: aceita só caminho interno de área protegida', () => {
  it('aceita /aluno, /painel e subcaminhos, com parâmetros', () => {
    assert.equal(voltarSeguro('/aluno'), '/aluno')
    assert.equal(voltarSeguro('/aluno/agendar'), '/aluno/agendar')
    assert.equal(voltarSeguro('/painel'), '/painel')
    assert.equal(voltarSeguro('/painel/alunos/abc-123'), '/painel/alunos/abc-123')
    assert.equal(voltarSeguro('/painel/agenda?dia=2026-11-25'), '/painel/agenda?dia=2026-11-25')
  })

  it('descarta o fragmento (#...)', () => {
    assert.equal(voltarSeguro('/aluno/materiais#topo'), '/aluno/materiais')
  })

  const recusados: [string, string | null | undefined][] = [
    ['vazio', ''],
    ['null', null],
    ['undefined', undefined],
    ['// protocolo relativo', '//evil.com'],
    ['//evil.com/aluno', '//evil.com/aluno'],
    ['///evil.com', '///evil.com'],
    ['URL absoluta https', 'https://evil.com'],
    ['URL absoluta http', 'http://evil.com/aluno'],
    ['javascript:', 'javascript:alert(1)'],
    ['JavaScript: maiúsculo', 'JaVaScRiPt:alert(1)'],
    ['data:', 'data:text/html,<script>alert(1)</script>'],
    ['sem barra inicial', 'aluno'],
    ['barra invertida no começo', '/\\evil.com'],
    ['barra invertida dupla', '\\\\evil.com'],
    ['barra invertida no meio', '/aluno\\..\\evil.com'],
    ['barra invertida codificada', '/%5Cevil.com'],
    ['barra invertida codificada minúscula', '/%5cevil.com'],
    ['// codificado', '/%2F%2Fevil.com'],
    ['tab escondendo //', '/\t/evil.com'],
    ['quebra de linha escondendo //', '/\n/evil.com'],
    ['retorno de carro', '/\r/evil.com'],
    ['espaço', '/aluno /x'],
    ['nulo', '/aluno\u0000'],
    ['quebra de linha codificada', '/aluno%0d%0aLocation:%20https://evil.com'],
    ['fora das áreas protegidas', '/regras'],
    ['raiz do site', '/'],
    ['entrar (evita laço)', '/entrar'],
    ['prefixo parecido', '/alunoevil'],
    ['prefixo parecido painel', '/painelx/y'],
    ['.. que sai da área', '/aluno/../regras'],
    ['.. que sobe para fora', '/aluno/../../evil.com'],
    ['percent inválido', '/aluno/%E0%A4%A'],
    ['muito longo', `/aluno/${'a'.repeat(3000)}`],
  ]
  for (const [nome, valor] of recusados) {
    it(`recusa: ${nome}`, () => {
      assert.equal(voltarSeguro(valor), null)
    })
  }

  it('resolve .. que continua dentro de uma área', () => {
    assert.equal(voltarSeguro('/aluno/x/../agendar'), '/aluno/agendar')
  })
})

describe('destinoDoLogin', () => {
  it('sem voltar: admin vai ao painel e aluno à área do aluno', () => {
    assert.equal(destinoDoLogin('admin', null), '/painel')
    assert.equal(destinoDoLogin('aluno', undefined), '/aluno')
    assert.equal(rotaInicialDoPapel('admin'), '/painel')
    assert.equal(rotaInicialDoPapel('aluno'), '/aluno')
  })

  it('com voltar seguro da própria área, vai para lá', () => {
    assert.equal(destinoDoLogin('aluno', '/aluno/materiais'), '/aluno/materiais')
    assert.equal(destinoDoLogin('admin', '/painel/agenda?dia=1'), '/painel/agenda?dia=1')
  })

  it('voltar de outra área é ignorado (aluno nunca é levado ao painel)', () => {
    assert.equal(destinoDoLogin('aluno', '/painel/alunos'), '/aluno')
    assert.equal(destinoDoLogin('admin', '/aluno/perfil'), '/painel')
  })

  it('voltar perigoso é ignorado', () => {
    for (const v of ['//evil.com', 'https://evil.com', 'javascript:alert(1)', '/\\evil.com']) {
      assert.equal(destinoDoLogin('aluno', v), '/aluno')
      assert.equal(destinoDoLogin('admin', v), '/painel')
    }
  })
})

describe('enderecoDeEntrar', () => {
  it('leva a rota pedida, codificada', () => {
    assert.equal(enderecoDeEntrar('/painel/agenda'), '/entrar?voltar=%2Fpainel%2Fagenda')
    assert.equal(
      enderecoDeEntrar('/painel/agenda?dia=2026-11-25'),
      '/entrar?voltar=%2Fpainel%2Fagenda%3Fdia%3D2026-11-25',
    )
  })

  it('sem rota segura, vai só a /entrar', () => {
    assert.equal(enderecoDeEntrar(), '/entrar')
    assert.equal(enderecoDeEntrar('//evil.com'), '/entrar')
    assert.equal(enderecoDeEntrar('/regras'), '/entrar')
  })

  it('o que sai de enderecoDeEntrar volta intacto por voltarSeguro', () => {
    const url = new URL(enderecoDeEntrar('/painel/alunos/9?x=1'), 'https://app.test')
    assert.equal(voltarSeguro(url.searchParams.get('voltar')), '/painel/alunos/9?x=1')
  })
})

describe('caminhoDaArea', () => {
  it('confere o prefixo da área do papel', () => {
    assert.equal(caminhoDaArea('/aluno', 'aluno'), true)
    assert.equal(caminhoDaArea('/aluno/agendar', 'aluno'), true)
    assert.equal(caminhoDaArea('/alunoX', 'aluno'), false)
    assert.equal(caminhoDaArea('/painel', 'aluno'), false)
    assert.equal(caminhoDaArea('/painel/agenda', 'admin'), true)
    assert.equal(caminhoDaArea('/aluno', 'admin'), false)
  })
})
