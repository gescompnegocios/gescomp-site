/** Testes das configurações: máscara e validação do WhatsApp, link do Zoom, e-mail, números. Sem rede. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  camposDasRegras,
  camposDosFormatos,
  camposGerais,
  camposIguais,
  lerInteiro,
  mascararWhatsApp,
  mudancasDosFormatos,
  mudancasGerais,
  regrasDosCampos,
  validarEmailDosAvisos,
  validarFormatos,
  validarGerais,
  validarRegras,
  validarWhatsApp,
  validarZoom,
  whatsappEfetivo,
  whatsappParaBanco,
  whatsappParaCampo,
  zoomParaBanco,
} from './configuracoes.ts'
import { formatosDeExemplo } from './dados-simulados.ts'
import { CONFIGURACOES_PADRAO } from './tipos.ts'

describe('WhatsApp das mentorias (P4)', () => {
  it('a máscara acompanha a digitação', () => {
    assert.equal(mascararWhatsApp(''), '')
    assert.equal(mascararWhatsApp('7'), '(7')
    assert.equal(mascararWhatsApp('79'), '(79')
    assert.equal(mascararWhatsApp('799'), '(79) 9')
    assert.equal(mascararWhatsApp('799887'), '(79) 9887')
    assert.equal(mascararWhatsApp('7998877143'), '(79) 9887-7143')
    assert.equal(mascararWhatsApp('79988771430'), '(79) 98877-1430')
    assert.equal(mascararWhatsApp('799887714301234'), '(79) 98877-1430') // corta o excesso
  })

  it('a máscara ignora letras e símbolos e remove o 55 do país', () => {
    assert.equal(mascararWhatsApp('(79) 98877-1430'), '(79) 98877-1430')
    assert.equal(mascararWhatsApp('79 abc 98877'), '(79) 9887-7')
    assert.equal(mascararWhatsApp('+55 79 98877-1430'), '(79) 98877-1430')
    assert.equal(mascararWhatsApp('5579988771430'), '(79) 98877-1430')
  })

  it('vazio é permitido (usa o número do escritório)', () => {
    assert.equal(validarWhatsApp(''), undefined)
    assert.equal(validarWhatsApp('   '), undefined)
    assert.equal(whatsappParaBanco(''), null)
  })

  it('aceita celular com 9 e fixo, com ou sem 55', () => {
    assert.equal(validarWhatsApp('(79) 98877-1430'), undefined)
    assert.equal(validarWhatsApp('79988771430'), undefined)
    assert.equal(validarWhatsApp('5579988771430'), undefined)
    assert.equal(validarWhatsApp('(79) 3222-1000'), undefined)
  })

  it('recusa número incompleto, sem DDD válido ou celular sem o 9', () => {
    const msg = 'Informe um WhatsApp válido, com DDD. Ex.: (79) 90000-0000.'
    assert.equal(validarWhatsApp('(79) 98877-14'), msg)
    assert.equal(validarWhatsApp('988771430'), msg)
    assert.equal(validarWhatsApp('(00) 98877-1430'), msg)
    assert.equal(validarWhatsApp('(79) 88877-1430'), msg)
    assert.equal(validarWhatsApp('abc'), msg)
  })

  it('grava só dígitos com 55 e mostra de volta com a máscara', () => {
    assert.equal(whatsappParaBanco('(79) 98877-1430'), '5579988771430')
    assert.equal(whatsappParaBanco('5579988771430'), '5579988771430')
    assert.equal(whatsappParaBanco('(79) 3222-1000'), '557932221000')
    assert.equal(whatsappParaCampo('5579988771430'), '(79) 98877-1430')
    assert.equal(whatsappParaCampo(null), '')
  })

  it('o número efetivo é o das mentorias ou, se vazio, o do escritório', () => {
    assert.equal(
      whatsappEfetivo({ whatsapp_mentorias: null, whatsapp_escritorio: '5579988771430' }),
      '5579988771430',
    )
    assert.equal(
      whatsappEfetivo({ whatsapp_mentorias: '', whatsapp_escritorio: '5579988771430' }),
      '5579988771430',
    )
    assert.equal(
      whatsappEfetivo({
        whatsapp_mentorias: '5579911112222',
        whatsapp_escritorio: '5579988771430',
      }),
      '5579911112222',
    )
  })
})

describe('link padrão do Zoom (P8)', () => {
  it('vazio é permitido e vira null', () => {
    assert.equal(validarZoom(''), undefined)
    assert.equal(zoomParaBanco('  '), null)
  })

  it('aceita https em zoom.us e nos subdomínios', () => {
    assert.equal(validarZoom('https://zoom.us/j/1234567890'), undefined)
    assert.equal(validarZoom('https://us02web.zoom.us/j/1234567890?pwd=AbC123'), undefined)
    assert.equal(validarZoom('https://ZOOM.US/my/sala'), undefined)
    assert.equal(zoomParaBanco('  https://zoom.us/j/123  '), 'https://zoom.us/j/123')
  })

  it('exige https', () => {
    const msg = 'O link do Zoom precisa começar com https://.'
    assert.equal(validarZoom('http://zoom.us/j/123'), msg)
    assert.equal(validarZoom('zoom.us/j/123'), msg)
    assert.equal(validarZoom('javascript:alert(1)'), msg)
    assert.equal(validarZoom('ftp://zoom.us/j/1'), msg)
  })

  it('exige o domínio zoom.us e recusa disfarces', () => {
    const msg = /terminado em zoom\.us/
    assert.match(validarZoom('https://meet.google.com/abc-defg-hij') ?? '', msg)
    assert.match(validarZoom('https://zoom.us.golpe.com/j/1') ?? '', msg)
    assert.match(validarZoom('https://evilzoom.us/j/1') ?? '', msg)
    assert.match(validarZoom('https://zoom.us@golpe.com/j/1') ?? '', msg)
    assert.match(validarZoom('https://golpe.com/zoom.us') ?? '', msg)
    assert.match(validarZoom('https://zoom.us:8443/j/1') ?? '', msg)
  })

  it('recusa espaços e links muito longos', () => {
    assert.equal(validarZoom('https://zoom.us/j/1 2'), 'O link do Zoom não pode ter espaços.')
    assert.match(validarZoom(`https://zoom.us/j/${'1'.repeat(600)}`) ?? '', /no máximo 500/)
  })
})

describe('e-mail dos avisos', () => {
  it('é obrigatório e precisa ser um e-mail', () => {
    assert.equal(validarEmailDosAvisos(''), 'Informe o e-mail que recebe os avisos.')
    assert.equal(validarEmailDosAvisos('escritoriogescomp@gmail.com'), undefined)
    assert.match(validarEmailDosAvisos('sem-arroba') ?? '', /e-mail válido/)
    assert.match(validarEmailDosAvisos('a@b') ?? '', /e-mail válido/)
    assert.match(validarEmailDosAvisos('a b@c.com') ?? '', /e-mail válido/)
    assert.match(validarEmailDosAvisos('a@b.com, c@d.com') ?? '', /e-mail válido/)
  })
})

describe('números das regras da agenda', () => {
  it('lê só inteiros', () => {
    assert.equal(lerInteiro('90'), 90)
    assert.equal(lerInteiro(' 12 '), 12)
    assert.equal(lerInteiro('1,5'), null)
    assert.equal(lerInteiro('-3'), null)
    assert.equal(lerInteiro(''), null)
    assert.equal(lerInteiro('12h'), null)
  })

  it('os valores padrão do pacote são válidos', () => {
    const campos = camposDasRegras(CONFIGURACOES_PADRAO)
    assert.deepEqual(campos, {
      duracao_minutos: '90',
      intervalo_minutos: '15',
      antecedencia_horas: '12',
      janela_dias: '7',
    })
    assert.deepEqual(validarRegras(campos), {})
    assert.deepEqual(regrasDosCampos(campos), {
      duracao_minutos: 90,
      intervalo_minutos: 15,
      antecedencia_horas: 12,
      janela_dias: 7,
    })
  })

  it('respeita os limites do banco e os múltiplos de 15 minutos', () => {
    const base = camposDasRegras(CONFIGURACOES_PADRAO)
    assert.match(
      validarRegras({ ...base, duracao_minutos: '10' }).duracao_minutos ?? '',
      /de 15 a 480/,
    )
    assert.match(
      validarRegras({ ...base, duracao_minutos: '500' }).duracao_minutos ?? '',
      /de 15 a 480/,
    )
    assert.match(
      validarRegras({ ...base, duracao_minutos: '100' }).duracao_minutos ?? '',
      /15 em 15/,
    )
    assert.deepEqual(validarRegras({ ...base, intervalo_minutos: '0' }), {})
    assert.match(
      validarRegras({ ...base, intervalo_minutos: '250' }).intervalo_minutos ?? '',
      /de 0 a 240/,
    )
    assert.deepEqual(validarRegras({ ...base, antecedencia_horas: '0' }), {})
    assert.match(
      validarRegras({ ...base, antecedencia_horas: '241' }).antecedencia_horas ?? '',
      /de 0 a 240/,
    )
    assert.match(validarRegras({ ...base, janela_dias: '0' }).janela_dias ?? '', /de 1 a 90/)
    assert.match(validarRegras({ ...base, janela_dias: '' }).janela_dias ?? '', /número inteiro/)
    assert.equal(regrasDosCampos({ ...base, janela_dias: '91' }), null)
  })
})

describe('configurações gerais', () => {
  const padrao = camposGerais(CONFIGURACOES_PADRAO)

  it('com os valores padrão do pacote nada dá erro', () => {
    assert.deepEqual(padrao, {
      whatsapp: '',
      zoom: '',
      email: 'escritoriogescomp@gmail.com',
      convite_validade_dias: '7',
      aviso_novo_lead: true,
      aviso_novo_cadastro: true,
    })
    assert.deepEqual(validarGerais(padrao), {})
  })

  it('converte os campos válidos para gravar', () => {
    const m = mudancasGerais({
      ...padrao,
      whatsapp: '(79) 99999-0000',
      zoom: ' https://zoom.us/j/9 ',
      email: ' ensina@exemplo.com.br ',
      convite_validade_dias: '10',
      aviso_novo_lead: false,
    })
    assert.deepEqual(m, {
      whatsapp_mentorias: '5579999990000',
      zoom_link_padrao: 'https://zoom.us/j/9',
      email_avisos: 'ensina@exemplo.com.br',
      convite_validade_dias: 10,
      aviso_novo_lead: false,
      aviso_novo_cadastro: true,
    })
  })

  it('limpar o WhatsApp e o Zoom grava null', () => {
    const m = mudancasGerais({ ...padrao, whatsapp: '', zoom: '' })
    assert.equal(m?.whatsapp_mentorias, null)
    assert.equal(m?.zoom_link_padrao, null)
  })

  it('aponta cada campo com erro e não grava nada', () => {
    const ruim = {
      ...padrao,
      whatsapp: '123',
      zoom: 'http://x.com',
      email: 'x',
      convite_validade_dias: '61',
    }
    const erros = validarGerais(ruim)
    assert.deepEqual(Object.keys(erros).sort(), [
      'convite_validade_dias',
      'email',
      'whatsapp',
      'zoom',
    ])
    assert.equal(mudancasGerais(ruim), null)
  })

  it('compara formulários para saber se há algo a salvar', () => {
    assert.equal(camposIguais(padrao, { ...padrao }), true)
    assert.equal(camposIguais(padrao, { ...padrao, aviso_novo_lead: false }), false)
  })
})

describe('valores dos formatos', () => {
  const salvos = formatosDeExemplo()

  it('mostram o valor em reais, como o encarte', () => {
    assert.deepEqual(camposDosFormatos(salvos), {
      1: 'R$ 150,00',
      2: 'R$ 270,00',
      4: 'R$ 500,00',
    })
  })

  it('sem alteração não há nada para gravar', () => {
    assert.deepEqual(mudancasDosFormatos(salvos, camposDosFormatos(salvos)), [])
  })

  it('grava só o formato que mudou, em centavos', () => {
    const campos = { ...camposDosFormatos(salvos), 2: 'R$ 289,90' }
    assert.deepEqual(mudancasDosFormatos(salvos, campos), [{ encontros: 2, valor_centavos: 28990 }])
  })

  it('valor zerado é recusado e nada é gravado', () => {
    const campos = { ...camposDosFormatos(salvos), 1: 'R$ 0,00' }
    assert.deepEqual(validarFormatos(campos), { 1: 'Informe um valor maior que zero.' })
    assert.equal(mudancasDosFormatos(salvos, campos), null)
  })
})
