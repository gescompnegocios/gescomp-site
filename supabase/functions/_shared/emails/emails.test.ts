/**
 * Testes dos modelos de e-mail (E1 a E10). Rodam no Node: `npm test` dentro de `supabase/`.
 * Conferem: todas as variáveis aparecem, nada de "undefined", HTML bem formado e compatível
 * (sem imagem externa nem script), escape de texto de pessoas e textos exatos do pacote.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { escaparHtml } from '../texto.ts'
import { ErroDeModelo } from './base.ts'
import {
  emailBoasVindas,
  emailEncontroAgendadoPeloAluno,
  emailEncontroConfirmado,
  emailEncontroRemarcado,
  emailLembrete24h,
  emailLembreteCadastro,
  emailMaterialDisponivel,
  emailNovaContratacao,
  emailNovoAluno,
  emailNovoInteressado,
  renderizarEmail,
} from './index.ts'
import { ID_ENCONTRO_FICTICIO, montarExemplos, SITE, WHATSAPP_FICTICIO } from './exemplos.ts'

const VAZIOS = new Set(['meta', 'br', 'img', 'hr', 'input', 'link'])

/** Confere que toda tag aberta é fechada na ordem certa (ignora comentários e `<!DOCTYPE>`). */
function conferirTagsBalanceadas(html: string): void {
  const semComentarios = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE[^>]*>/i, '')
  const pilha: string[] = []
  for (const m of semComentarios.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g)) {
    const fechando = m[1] === '/'
    const nome = (m[2] ?? '').toLowerCase()
    if (VAZIOS.has(nome)) continue
    if (!fechando) {
      pilha.push(nome)
      continue
    }
    const topo = pilha.pop()
    assert.equal(topo, nome, `tag </${nome}> fechou fora de ordem (esperava </${topo}>)`)
  }
  assert.deepEqual(pilha, [], `tags sem fechar: ${pilha.join(', ')}`)
}

const exemplos = montarExemplos()

describe('modelos E1 a E10: conteúdo', () => {
  it('há exatamente os dez modelos', () => {
    assert.deepEqual(
      exemplos.map((e) => e.codigo),
      ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10'],
    )
  })

  for (const ex of exemplos) {
    describe(`${ex.codigo} ${ex.nome}`, () => {
      it('todas as variáveis aparecem no HTML e na versão em texto', () => {
        for (const valor of ex.deveConter) {
          const noHtml = ex.email.html.includes(escaparHtml(valor)) || ex.email.html.includes(valor)
          assert.ok(noHtml, `${ex.codigo}: "${valor}" não aparece no HTML`)
          assert.ok(ex.email.texto.includes(valor), `${ex.codigo}: "${valor}" não aparece no texto`)
        }
      })

      it('as variáveis que só aparecem no assunto estão nele', () => {
        for (const valor of ex.noAssunto ?? []) {
          assert.ok(
            ex.email.assunto.includes(valor),
            `${ex.codigo}: "${valor}" não está no assunto`,
          )
        }
      })

      it('não deixa "undefined", "null", "NaN", "[object" nem {{...}} sem preencher', () => {
        for (const parte of [ex.email.assunto, ex.email.html, ex.email.texto]) {
          assert.doesNotMatch(parte, /undefined|\bnull\b|\bNaN\b|\[object|\{\{|\}\}/)
        }
      })

      it('tem assunto, HTML e texto, e o assunto é de uma linha só', () => {
        assert.ok(ex.email.assunto.length > 5)
        assert.doesNotMatch(ex.email.assunto, /[\r\n]/)
        assert.ok(ex.email.html.length > 500)
        assert.ok(ex.email.texto.length > 50)
      })

      it('HTML bem formado, compatível com Gmail e Outlook', () => {
        const { html } = ex.email
        conferirTagsBalanceadas(html)
        assert.match(html, /^<!DOCTYPE html>/)
        assert.match(html, /<html lang="pt-BR"/)
        assert.match(html, /<meta charset="utf-8">/)
        assert.match(html, /name="viewport"/)
        assert.match(html, /width="600"/)
        assert.match(html, /max-width:600px/)
        // tabelas e CSS inline, sem nada que o Gmail ou o Outlook removam ou bloqueiem
        const logoOficial = /<img src="https:\/\/ensina\.gescompnegocios\.com\.br\/img\/logo-email-gescomp-ensina\.png" width="180" height="60" alt="GESCOMP Ensina" style="display:block;width:180px;height:60px;max-width:100%;border:0">/
        assert.match(html, logoOficial)
        const corpoSemMarca = html.replace(logoOficial, '')
        assert.doesNotMatch(corpoSemMarca, /<style|<script|<link|<img|<iframe|<form|<video|@import|url\(/i)
        assert.doesNotMatch(html, /\sclass=|\sid=/)
        // nenhum recurso externo carregado automaticamente (links clicáveis são outra coisa)
        assert.doesNotMatch(corpoSemMarca, /\ssrc=/i)
        // nada de javascript: nos links
        assert.doesNotMatch(html, /href="\s*javascript:/i)
      })

      it('traz marca e WhatsApp no rodapé sem identificação confirmada', () => {
        const rodape =
          'GESCOMP Ensina · Dúvidas? Fale com a Gabriela pelo WhatsApp: '
        assert.ok(ex.email.html.includes(rodape))
        assert.ok(ex.email.texto.includes(rodape + WHATSAPP_FICTICIO))
      })

      it('usa as cores do site e o botão principal laranja (quando há botão)', () => {
        assert.ok(ex.email.html.includes('#003F4A'))
        assert.ok(ex.email.html.includes('#F28A1E'))
        // E6 não tem botão no texto do pacote
        if (ex.codigo !== 'E6') {
          assert.match(ex.email.html, /<a href="https?:\/\/[^"]+" style="display:block;/)
        }
      })

      it('texto puro: sem etiquetas HTML', () => {
        assert.doesNotMatch(ex.email.texto, /<\/?[a-z][^>]*>/i)
        assert.doesNotMatch(ex.email.texto, /&(amp|lt|gt|quot|#39);/)
      })
    })
  }
})

describe('assuntos (iguais aos de emails.md)', () => {
  const por = Object.fromEntries(exemplos.map((e) => [e.codigo, e.email.assunto]))
  it('E1 a E10', () => {
    assert.equal(por['E1'], 'Bem-vindo(a) à GESCOMP Ensina, Maria! Veja como funciona')
    assert.equal(por['E2'], 'Novo aluno: Maria Exemplo (Folha de Pagamento (exemplo))')
    assert.equal(
      por['E3'],
      'Novo interessado: João Exemplo (Rotinas de Departamento Pessoal (exemplo))',
    )
    assert.equal(por['E4'], 'Falta pouco, Maria: conclua seu cadastro na GESCOMP Ensina')
    assert.equal(por['E5'], 'Encontro confirmado: quarta-feira, 25 de novembro de 2026 às 19:00')
    assert.equal(por['E6'], 'Seu encontro mudou para quinta-feira, 26 de novembro de 2026 às 18:00')
    assert.equal(por['E7'], 'Encontro agendado: Maria Exemplo em 25/11/2026 às 19:00')
    assert.equal(por['E8'], 'Amanhã: seu encontro da GESCOMP Ensina às 19:00')
    assert.equal(por['E9'], 'Seu material de Folha de Pagamento (exemplo) está disponível')
    assert.equal(por['E10'], 'Nova mentoria liberada: Rotinas de Departamento Pessoal (exemplo)')
  })
})

describe('textos principais do pacote', () => {
  const texto = (codigo: string) => exemplos.find((e) => e.codigo === codigo)!.email.texto
  it('E1: passo a passo, regras e despedida', () => {
    const t = texto('E1')
    for (const trecho of [
      'Seu cadastro na GESCOMP Ensina foi concluído. Que bom ter você aqui!',
      'Formato: Mentoria de 3 encontros (exemplo) (3 encontros de 1h30, ao vivo e individual)',
      'Senha: a que você criou no cadastro. Se esquecer, use "Esqueci a senha" na tela de entrada.',
      '1. Agende o seu encontro.',
      'O ideal é agendar até 02/12/2026.',
      '2. Receba a confirmação.',
      'e não é gravado.',
      '4. Receba o seu material.',
      'O material é seu.',
      'Precisa remarcar ou tem alguma dúvida? Fale com a Gabriela pelo WhatsApp:',
      'As regras da mentoria estão em ',
      'Até breve!',
      'Gabriela Vieira\nGESCOMP Ensina',
    ]) {
      assert.ok(t.includes(trecho), `E1 sem: ${trecho}`)
    }
  })
  it('E4: validade e novo link', () => {
    assert.ok(
      texto('E4').includes(
        'O link vale até 26/11/2026. Se expirar, é só pedir um novo à Gabriela.',
      ),
    )
  })
  it('E5: horário de Brasília, duração e anexo', () => {
    const t = texto('E5')
    assert.ok(t.includes('Horário: 19:00 (horário de Brasília) · Duração: 1h30'))
    assert.ok(t.includes('Encontro 2 de 3'))
    assert.ok(t.includes('Anexo: encontro.ics'))
    assert.ok(t.includes('Precisa remarcar? Fale com a Gabriela pelo WhatsApp:'))
  })
  it('E6: antes e agora', () => {
    const t = texto('E6')
    assert.ok(t.includes('Antes: 25/11/2026 às 19:00'))
    assert.ok(t.includes('Agora: quinta-feira, 26 de novembro de 2026 às 18:00'))
  })
  it('E8: dica', () => {
    assert.ok(
      texto('E8').includes(
        'Dica: separe as suas dúvidas e, se quiser, exemplos reais do seu dia a dia.',
      ),
    )
  })
  it('E5 e E6: o horário em Brasília vem do instante UTC (22:00Z = 19:00)', () => {
    assert.ok(texto('E5').includes('19:00'))
    assert.ok(!texto('E5').includes('22:00'))
  })
})

describe('anexo .ics de E5 e E6', () => {
  const e5 = exemplos.find((e) => e.codigo === 'E5')!
  const e6 = exemplos.find((e) => e.codigo === 'E6')!
  it('E5 anexa encontro.ics com SEQUENCE 0', () => {
    assert.equal(e5.anexos.length, 1)
    assert.equal(e5.anexos[0]!.nome, 'encontro.ics')
    assert.match(e5.anexos[0]!.conteudo, /SEQUENCE:0\r\n/)
    assert.match(e5.anexos[0]!.conteudo, /DTSTART:20261125T220000Z\r\n/)
  })
  it('E6 anexa o mesmo UID com SEQUENCE maior', () => {
    const uid = `UID:encontro-${ID_ENCONTRO_FICTICIO}@gescompnegocios.com.br`
    assert.ok(e5.anexos[0]!.conteudo.includes(uid))
    assert.ok(e6.anexos[0]!.conteudo.includes(uid))
    assert.match(e6.anexos[0]!.conteudo, /SEQUENCE:1\r\n/)
    assert.match(e6.anexos[0]!.conteudo, /DTSTART:20261126T210000Z\r\n/)
  })
})

describe('encontro sem link do Zoom', () => {
  const base = {
    id_encontro: ID_ENCONTRO_FICTICIO,
    inicio: '2026-11-25T22:00:00Z',
    tema: 'Tema de teste',
    numero: 1,
    encontros_total: 1,
    url_area_aluno: `${SITE}/aluno`,
    link_whatsapp: WHATSAPP_FICTICIO,
    remarcacoes: 0,
  }
  it('E5, E6 e E8 não quebram e orientam a falar com a Gabriela', () => {
    const e5 = emailEncontroConfirmado({ ...base, link_reuniao: null })
    const e6 = emailEncontroRemarcado({ ...base, link_reuniao: undefined, inicio_anterior: null })
    const e8 = emailLembrete24h({
      tema: 'Tema de teste',
      inicio: base.inicio,
      link_whatsapp: WHATSAPP_FICTICIO,
    })
    for (const e of [e5, e6, e8]) {
      assert.match(e.texto, /ainda não informado/)
      assert.doesNotMatch(e.html + e.texto, /undefined|null/)
      conferirTagsBalanceadas(e.html)
    }
    assert.doesNotMatch(e5.anexos[0]!.conteudo, /LOCATION|URL:/)
    assert.doesNotMatch(e6.texto, /Antes:/)
  })
})

describe('escape de texto de pessoas', () => {
  const ataque = "<script>alert(1)</script> \"><img src=x onerror=alert(2)> & 'aspas'"
  it('E2 e E3: nome e dificuldade escapados no HTML', () => {
    const e2 = emailNovoAluno({
      nome: ataque,
      tema: 'Tema',
      formato: 'Formato',
      valor: 'R$ 1,00',
      forma_pagamento: 'Pix',
      whatsapp: '0',
      email: 'a@example.com',
      dificuldade: ataque,
      url_ficha: `${SITE}/painel`,
      link_whatsapp: WHATSAPP_FICTICIO,
    })
    const e3 = emailNovoInteressado({
      nome: ataque,
      tema: 'Tema',
      codigo: 'GE-TEST',
      perfil: ataque,
      quando: ataque,
      dificuldade: ataque,
      url_interessado: `${SITE}/painel/interessados`,
      link_whatsapp_lead: 'https://wa.me/5500000000001',
      link_whatsapp: WHATSAPP_FICTICIO,
    })
    for (const e of [e2, e3]) {
      const logoOficial = /<img src="https:\/\/ensina\.gescompnegocios\.com\.br\/img\/logo-email-gescomp-ensina\.png" width="180" height="60" alt="GESCOMP Ensina" style="display:block;width:180px;height:60px;max-width:100%;border:0">/
      assert.match(e.html, logoOficial)
      assert.doesNotMatch(e.html.replace(logoOficial, ''), /<script|<img|onerror=alert\(2\)>/)
      assert.ok(e.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
      assert.ok(e.html.includes('&amp;'))
      assert.ok(e.html.includes('&#39;aspas&#39;'))
      conferirTagsBalanceadas(e.html)
    }
  })

  it('assunto nunca recebe quebra de linha vinda do nome', () => {
    const e = emailEncontroAgendadoPeloAluno({
      nome: 'Maria\r\nBcc: alguem@example.com',
      tema: 'Tema',
      inicio: '2026-11-25T22:00:00Z',
      numero: 1,
      encontros_total: 1,
      url_agenda: `${SITE}/painel/agenda`,
      link_whatsapp: WHATSAPP_FICTICIO,
    })
    assert.doesNotMatch(e.assunto, /[\r\n]/)
    assert.ok(e.assunto.includes('Maria Bcc: alguem@example.com'))
  })

  it('dificuldade enorme é cortada', () => {
    const e = emailNovoAluno({
      nome: 'Maria',
      tema: 'Tema',
      formato: 'F',
      valor: 'R$ 1,00',
      forma_pagamento: 'Pix',
      whatsapp: '0',
      email: 'a@example.com',
      dificuldade: 'x'.repeat(50_000),
      url_ficha: `${SITE}/painel`,
      link_whatsapp: WHATSAPP_FICTICIO,
    })
    assert.ok(e.html.length < 20_000)
    assert.ok(e.texto.includes('…'))
  })

  it('endereços que não são http(s) são recusados (javascript:, data:)', () => {
    assert.throws(
      () =>
        renderizarEmail({
          assunto: 'x',
          preheader: 'y',
          linkWhatsapp: WHATSAPP_FICTICIO,
          blocos: [{ tipo: 'botoes', botoes: [{ rotulo: 'Clique', url: 'javascript:alert(1)' }] }],
        }),
      /protocolo não permitido|inválid/,
    )
    assert.throws(
      () =>
        renderizarEmail({
          assunto: 'x',
          preheader: 'y',
          linkWhatsapp: 'data:text/html,<b>oi</b>',
          blocos: [],
        }),
      /protocolo não permitido/,
    )
  })
})

describe('variáveis obrigatórias', () => {
  it('faltou variável: erro claro, nunca "undefined" no e-mail', () => {
    assert.throws(
      () =>
        emailBoasVindas({
          primeiro_nome: '',
          tema: 'T',
          formato: 'F',
          encontros_total: 1,
          url_login: `${SITE}/entrar`,
          email: 'a@example.com',
          prazo_agendamento: '01/12/2026',
          url_regras: `${SITE}/regras`,
          link_whatsapp: WHATSAPP_FICTICIO,
        }),
      (e: unknown) => e instanceof ErroDeModelo && /primeiro_nome/.test(e.message),
    )
  })

  it('E1 com 1 encontro usa o singular', () => {
    const e = emailBoasVindas({
      primeiro_nome: 'Ana',
      tema: 'T',
      formato: 'F',
      encontros_total: 1,
      url_login: `${SITE}/entrar`,
      email: 'a@example.com',
      prazo_agendamento: '01/12/2026',
      url_regras: `${SITE}/regras`,
      link_whatsapp: WHATSAPP_FICTICIO,
    })
    assert.ok(e.texto.includes('(1 encontro de 1h30, ao vivo e individual)'))
  })
})

describe('layout: estrutura', () => {
  it('o preheader fica escondido e escapado; o título do <title> é o assunto', () => {
    const e = renderizarEmail({
      assunto: 'Assunto <b>',
      preheader: 'Resumo <i>',
      linkWhatsapp: WHATSAPP_FICTICIO,
      blocos: [{ tipo: 'paragrafo', trechos: ['Olá'] }],
    })
    assert.ok(e.html.includes('<title>Assunto &lt;b&gt;</title>'))
    assert.ok(e.html.includes('Resumo &lt;i&gt;'))
    assert.match(e.html, /display:none;max-height:0/)
  })
})

describe('identity supplied to E1', () => {
  it('renders the complete identity escaped in HTML and as plain text', () => {
    const e = emailBoasVindas({
      primeiro_nome: 'Test',
      tema: 'Topic',
      formato: 'F',
      encontros_total: 1,
      url_login: `${SITE}/entrar`,
      email: 'a@example.test',
      prazo_agendamento: '01/12/2026',
      url_regras: `${SITE}/regras`,
      link_whatsapp: WHATSAPP_FICTICIO,
      identidade: { nome: 'Brand <Test>', razaoSocial: 'Legal & Co', cnpj: '11.222.333/0001-30' },
    })
    assert.match(e.html, /Brand &lt;Test&gt;.*Legal &amp; Co.*CNPJ 11\.222\.333\/0001-30/)
    assert.match(e.texto, /Brand <Test>.*Legal & Co.*CNPJ 11\.222\.333\/0001-30/)
  })
})


describe('identidade opcional nos modelos E2 a E10', () => {
  const dados = {
    nome: 'Ana', primeiro_nome: 'Ana', tema: 'Tema', formato: 'Formato',
    valor: 'R$ 1', forma_pagamento: 'Pix', whatsapp: '0', email: 'a@example.com',
    codigo: 'GE-TEST', perfil: 'Perfil', quando: 'Agora', url_ficha: SITE,
    url_interessado: SITE, link_whatsapp_lead: WHATSAPP_FICTICIO,
    url_cadastro: SITE, validade: '01/12/2026', id_encontro: ID_ENCONTRO_FICTICIO,
    inicio: '2026-11-25T22:00:00Z', remarcacoes: 0, numero: 1, encontros_total: 1,
    url_area_aluno: SITE, url_agenda: SITE, titulo_material: 'Material',
    url_materiais: SITE, url_login: SITE, link_whatsapp: WHATSAPP_FICTICIO,
    gerado_em: '2026-11-20T12:00:00Z',
  }
  const identidade = { nome: 'Marca <Teste>', razaoSocial: 'Legal & Cia', cnpj: '11.222.333/0001-30' }
  const modelos = [
    ['E2', emailNovoAluno], ['E3', emailNovoInteressado], ['E4', emailLembreteCadastro],
    ['E5', emailEncontroConfirmado], ['E6', emailEncontroRemarcado],
    ['E7', emailEncontroAgendadoPeloAluno], ['E8', emailLembrete24h],
    ['E9', emailMaterialDisponivel], ['E10', emailNovaContratacao],
  ] as const
  for (const [codigo, modelo] of modelos) {
    it(`${codigo} aplica a identidade e preserva conteudo e anexos`, () => {
      const padrao = modelo(dados)
      const personalizado = modelo({ ...dados, identidade })
      assert.match(personalizado.html, /Marca &lt;Teste&gt;.*Legal &amp; Cia.*CNPJ 11\.222\.333\/0001-30/)
      assert.match(personalizado.texto, /Marca <Teste>.*Legal & Cia.*CNPJ 11\.222\.333\/0001-30/)
      assert.equal(personalizado.assunto, padrao.assunto)
      if ('anexos' in padrao && 'anexos' in personalizado) assert.deepEqual(personalizado.anexos, padrao.anexos)
    })
  }
})
