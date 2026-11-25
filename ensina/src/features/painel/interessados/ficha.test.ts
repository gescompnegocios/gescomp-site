import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { fabricarLead } from './apoio-de-teste.ts'
import {
  linkDoWhatsApp,
  mensagemDoWhatsApp,
  origemDoLead,
  perguntaDaDificuldade,
  respostasDoFunil,
  temaDoLead,
} from './ficha.ts'

describe('link do WhatsApp', () => {
  it('monta wa.me com o número com 55 e a mensagem curta codificada', () => {
    const lead = fabricarLead({ nome: 'Maria Fernanda Souza', codigo: 'GE-4F7K' })
    const link = linkDoWhatsApp(lead)
    assert.ok(link)
    const url = new URL(link)
    assert.equal(url.origin + url.pathname, 'https://wa.me/5579900000012')
    assert.equal(url.searchParams.get('text'), mensagemDoWhatsApp(lead))
  })
  it('a mensagem tem o primeiro nome, o código e o tema, e é curta', () => {
    const m = mensagemDoWhatsApp(
      fabricarLead({ nome: 'Maria Fernanda Souza', tema_slug: 'mei-na-pratica' }),
    )
    assert.match(m, /^Olá, Maria! Aqui é a Gabriela, da GESCOMP Ensina\./)
    assert.match(m, /código GE-4F7K/)
    assert.match(m, /sobre MEI na prática\.$/)
    assert.ok(m.length < 220)
  })
  it('"Outro assunto" usa o texto livre', () => {
    const m = mensagemDoWhatsApp(
      fabricarLead({ tema_slug: null, tema_outro: 'Planejamento tributário' }),
    )
    assert.match(m, /sobre Planejamento tributário\.$/)
  })
  it('acentos, & e # na mensagem não quebram a URL', () => {
    const lead = fabricarLead({ nome: 'José & Cia #1', tema_slug: null, tema_outro: 'A&B #2' })
    const url = new URL(linkDoWhatsApp(lead) as string)
    assert.equal(url.searchParams.get('text'), mensagemDoWhatsApp(lead))
    assert.equal([...url.searchParams.keys()].length, 1)
  })
  it('número com ou sem 55 e número inválido', () => {
    assert.match(
      linkDoWhatsApp(fabricarLead({ whatsapp: '79900000012' })) ?? '',
      /^https:\/\/wa\.me\/5579900000012\?text=/,
    )
    assert.equal(linkDoWhatsApp(fabricarLead({ whatsapp: '123' })), null)
    assert.equal(linkDoWhatsApp(fabricarLead({ whatsapp: '' })), null)
  })
})

describe('respostas legíveis da ficha', () => {
  it('mostra a pergunta em texto, não a chave do campo', () => {
    const r = respostasDoFunil(fabricarLead())
    assert.deepEqual(
      r.map((x) => x.pergunta),
      [
        'Qual destas opções descreve você hoje?',
        'Você tem CRC ativo?',
        'Qual tema você quer aprender ou aprofundar?',
        'Quando você gostaria de fazer a mentoria?',
        'A mentoria é individual e tem investimento a partir de R$ 150 (1 encontro de 1h30). Isso cabe no seu momento?',
      ],
    )
    for (const x of r) assert.doesNotMatch(x.pergunta, /^[a-z_]+$/)
    assert.equal(r[2]?.resposta, 'MEI na prática')
    assert.match(perguntaDaDificuldade(), /maior dificuldade/)
  })
  it('traduz id antigo para o rótulo e mantém o rótulo gravado', () => {
    const r = respostasDoFunil(
      fabricarLead({
        perfil: 'recem_formado',
        quando: 'Nas próximas semanas',
        investimento: 'entender',
      }),
    )
    assert.equal(r[0]?.resposta, 'Recém-formado(a)')
    assert.equal(r[3]?.resposta, 'Nas próximas semanas')
    assert.equal(r[4]?.resposta, 'Gostaria de entender melhor as opções')
  })
  it('resposta ausente aparece como "Não respondida"', () => {
    const r = respostasDoFunil(fabricarLead({ crc_situacao: null }))
    assert.equal(r[1]?.resposta, 'Não respondida')
    assert.equal(r[1]?.vazia, true)
  })
  it('tema: catálogo, texto livre e vazio', () => {
    assert.equal(
      temaDoLead(fabricarLead({ tema_slug: 'notas-fiscais' })),
      'Emissão de notas fiscais',
    )
    assert.equal(
      temaDoLead(fabricarLead({ tema_slug: null, tema_outro: 'IRPF de espólio' })),
      'Outro assunto: IRPF de espólio',
    )
    assert.equal(temaDoLead(fabricarLead({ tema_slug: null, tema_outro: null })), 'Outro assunto')
  })
})

describe('origem (UTMs)', () => {
  it('lista os campos presentes, com rótulos em português', () => {
    const o = origemDoLead({
      utm_source: 'instagram',
      utm_campaign: 'novembro',
      fbclid: 'abc123longo',
    })
    assert.deepEqual(o, [
      { rotulo: 'Origem', valor: 'instagram' },
      { rotulo: 'Campanha', valor: 'novembro' },
      { rotulo: 'Clique do Facebook ou Instagram', valor: 'registrado' },
    ])
  })
  it('sem UTMs devolve lista vazia', () => {
    assert.deepEqual(origemDoLead({}), [])
  })
})
