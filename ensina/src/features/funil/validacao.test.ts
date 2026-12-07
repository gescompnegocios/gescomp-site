/** Testes da validação do formulário do funil (navegador): entradas boas e ruins, XSS, máscara. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { MSG_DECLARACAO_OBRIGATORIA } from '../../lib/maioridade.ts'
import {
  CAMPOS_DO_PASSO,
  VALORES_INICIAIS,
  digitosDoWhatsApp,
  errosDosCampos,
  esquemaDoFunil,
  formatarWhatsApp,
  type FormularioDoFunil,
} from './validacao.ts'

const VALIDO: FormularioDoFunil = {
  perfil: 'recem_formado',
  crc_situacao: 'em_andamento',
  tema_id: 'mei-na-pratica',
  tema_outro: '',
  dificuldade: 'Não sei emitir nota para médicos PJ.',
  quando: 'o_quanto_antes',
  investimento: 'sim',
  nome: 'Maria da Silva',
  whatsapp: '(79) 90000-0000',
  email: 'maria@example.com',
  cidade: 'Aracaju',
  uf: 'SE',
  aceite_privacidade: true,
  declaracao_maioridade: true,
  site_empresa: '',
}

const erros = (parcial: Partial<FormularioDoFunil>) =>
  errosDosCampos({ ...VALIDO, ...parcial }, Object.keys(VALIDO) as (keyof FormularioDoFunil)[])

describe('formulário completo', () => {
  it('aceita um formulário correto', () => {
    assert.equal(esquemaDoFunil.safeParse(VALIDO).success, true)
    assert.deepEqual(erros({}), {})
  })
  it('o formulário vazio é recusado em todos os passos obrigatórios', () => {
    const e = errosDosCampos(
      VALORES_INICIAIS,
      CAMPOS_DO_PASSO.flatMap((c) => [...c]),
    )
    for (const campo of [
      'perfil',
      'crc_situacao',
      'tema_id',
      'dificuldade',
      'quando',
      'investimento',
      'nome',
      'whatsapp',
      'email',
      'cidade',
      'uf',
      'aceite_privacidade',
      'declaracao_maioridade',
    ] as const) {
      assert.ok(e[campo], `esperava erro em ${campo}`)
    }
    assert.equal(e.tema_outro, undefined, 'o texto de "Outro" é opcional')
  })
  it('cada passo valida só os seus campos', () => {
    const e = errosDosCampos(VALORES_INICIAIS, CAMPOS_DO_PASSO[0] ?? [])
    assert.deepEqual(Object.keys(e), ['perfil'])
    assert.equal(e.perfil, 'Escolha uma das opções para continuar.')
  })
})

describe('escolhas', () => {
  it('recusa opção que não existe', () => {
    assert.ok(erros({ perfil: 'hacker' }).perfil)
    assert.ok(erros({ tema_id: 'inventado' }).tema_id)
    assert.equal(erros({ tema_id: 'outro', tema_outro: 'reforma tributária' }).tema_id, undefined)
  })
  it('texto de "Outro assunto" tem limite de 100 caracteres', () => {
    assert.ok(erros({ tema_id: 'outro', tema_outro: 'x'.repeat(101) }).tema_outro)
    assert.equal(erros({ tema_id: 'outro', tema_outro: 'x'.repeat(100) }).tema_outro, undefined)
  })
})

describe('dificuldade', () => {
  it('é obrigatória e não aceita só espaços', () => {
    assert.ok(erros({ dificuldade: '' }).dificuldade)
    assert.ok(erros({ dificuldade: '   \n ' }).dificuldade)
  })
  it('aceita até 500 caracteres e recusa 501', () => {
    assert.equal(erros({ dificuldade: 'x'.repeat(500) }).dificuldade, undefined)
    assert.equal(
      erros({ dificuldade: 'x'.repeat(501) }).dificuldade,
      'Use no máximo 500 caracteres.',
    )
  })
})

describe('nome', () => {
  it('recusa XSS e símbolos', () => {
    for (const nome of [
      '<script>alert(1)</script>',
      'Maria <b>Silva</b>',
      'Maria "Silva"; DROP TABLE leads;--',
      'Maria Silva 2',
      'javascript:alert(1)',
    ]) {
      assert.ok(erros({ nome }).nome, `deveria recusar: ${nome}`)
    }
  })
  it('exige nome e sobrenome', () => {
    assert.equal(erros({ nome: 'Maria' }).nome, 'Informe nome e sobrenome.')
    assert.equal(erros({ nome: '' }).nome, 'Informe seu nome completo.')
  })
  it("aceita acentos, apóstrofo e hífen (ex.: D'Ávila, Ana-Clara)", () => {
    assert.equal(erros({ nome: "Ana-Clara D'Ávila" }).nome, undefined)
    assert.equal(erros({ nome: 'José Conceição' }).nome, undefined)
  })
  it('limita o tamanho', () => {
    assert.ok(erros({ nome: `Maria ${'a'.repeat(120)}` }).nome)
  })
})

describe('WhatsApp', () => {
  it('aceita celular e fixo com DDD, com ou sem máscara e com ou sem 55', () => {
    for (const w of ['79900000000', '(79) 90000-0000', '(79) 3000-0000', '+55 79 90000-0000']) {
      assert.equal(erros({ whatsapp: w }).whatsapp, undefined, w)
    }
  })
  it('recusa números curtos, sem DDD, sem o 9 do celular ou com letras', () => {
    for (const w of ['', '9000-0000', '799000000', '(79) 80000-0000', '00900000000', 'abc']) {
      assert.ok(erros({ whatsapp: w }).whatsapp, w)
    }
  })
  it('digitosDoWhatsApp tira a máscara e o 55', () => {
    assert.equal(digitosDoWhatsApp('+55 (79) 90000-0000'), '79900000000')
    assert.equal(digitosDoWhatsApp('123'), '')
  })
  it('formatarWhatsApp aplica a máscara enquanto digita', () => {
    assert.equal(formatarWhatsApp(''), '')
    assert.equal(formatarWhatsApp('7'), '(7')
    assert.equal(formatarWhatsApp('799'), '(79) 9')
    assert.equal(formatarWhatsApp('7990000'), '(79) 9000-0')
    assert.equal(formatarWhatsApp('79900000000'), '(79) 90000-0000')
    assert.equal(formatarWhatsApp('7930000000'), '(79) 3000-0000')
    assert.equal(formatarWhatsApp('+5579900000000'), '(79) 90000-0000')
    assert.equal(formatarWhatsApp('79900000000999'), '(79) 90000-0000')
  })
})

describe('e-mail, cidade, UF e aceite', () => {
  it('e-mail', () => {
    assert.ok(erros({ email: '' }).email)
    assert.ok(erros({ email: 'maria@' }).email)
    assert.ok(erros({ email: 'maria silva@example.com' }).email)
    assert.ok(erros({ email: '<x>@example.com' }).email)
    assert.equal(erros({ email: ' Maria@Example.com ' }).email, undefined)
  })
  it('cidade', () => {
    assert.ok(erros({ cidade: '' }).cidade)
    assert.ok(erros({ cidade: 'A' }).cidade)
    assert.ok(erros({ cidade: '<img src=x onerror=alert(1)>' }).cidade)
    assert.equal(erros({ cidade: 'São Cristóvão' }).cidade, undefined)
  })
  it('aceita apenas cidades do estado informado', () => {
    assert.ok(erros({ cidade: 'Aracaju', uf: 'SP' }).cidade)
    assert.ok(erros({ cidade: 'São Paulo', uf: 'SE' }).cidade)
    assert.ok(erros({ cidade: 'Cidade Imaginária', uf: 'SE' }).cidade)
    assert.equal(erros({ cidade: 'sao cristovao', uf: 'SE' }).cidade, undefined)
    assert.equal(erros({ cidade: 'Brasília', uf: 'DF' }).cidade, undefined)
    assert.equal(erros({ cidade: 'Boa Esperança do Norte', uf: 'MT' }).cidade, undefined)
  })
  it('UF só da lista', () => {
    assert.ok(erros({ uf: '' }).uf)
    assert.ok(erros({ uf: 'XX' }).uf)
    assert.equal(erros({ uf: 'SP' }).uf, undefined)
  })
  it('aceite da privacidade é obrigatório', () => {
    assert.equal(
      erros({ aceite_privacidade: false }).aceite_privacidade,
      'Para enviar, é preciso aceitar a política de privacidade.',
    )
  })
  it('declaração de maioridade é obrigatória e a recusa orienta quem tem menos de 18 anos', () => {
    const msg = erros({ declaracao_maioridade: false }).declaracao_maioridade
    assert.equal(msg, MSG_DECLARACAO_OBRIGATORIA)
    assert.match(msg ?? '', /maiores de 18 anos/)
    assert.match(msg ?? '', /junto com o responsável/)
    assert.equal(erros({}).declaracao_maioridade, undefined)
  })
})
