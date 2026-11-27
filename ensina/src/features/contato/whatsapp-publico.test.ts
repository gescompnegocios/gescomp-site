/** WhatsApp do Ensina: número dedicado e link de dúvidas; sem rede. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { criarApiSimulada } from '../painel/agenda/api-simulada.ts'
import { whatsappEfetivo } from '../painel/agenda/configuracoes.ts'
import { CONFIGURACOES_PADRAO } from '../painel/agenda/tipos.ts'
import {
  lerWhatsAppPublico,
  linkDeContratacaoDasMentorias,
  linkDoWhatsAppDasMentorias,
  mensagemDeDuvidas,
} from './whatsapp-publico.ts'

describe('WhatsApp das mentorias', () => {
  it('lê só o número dedicado liberado por config_publica()', () => {
    assert.equal(
      lerWhatsAppPublico({ whatsapp_mentorias_ok: true, whatsapp: '5579911112222' }),
      '5579911112222',
    )
    assert.equal(
      lerWhatsAppPublico({ whatsapp_mentorias_ok: false, whatsapp: '5579911112222' }),
      null,
    )
    assert.equal(lerWhatsAppPublico({ whatsapp: '5579911112222' }), null)
    assert.equal(lerWhatsAppPublico({ whatsapp_mentorias_ok: true, whatsapp: '' }), null)
    assert.equal(lerWhatsAppPublico({ whatsapp_mentorias_ok: true, whatsapp: '123' }), null)
    assert.equal(lerWhatsAppPublico({ whatsapp_mentorias_ok: true, whatsapp: 5579911112222 }), null)
    assert.equal(lerWhatsAppPublico(null), null)
    assert.equal(lerWhatsAppPublico('5579911112222'), null)
  })

  it('monta o link com texto codificado e não cria link sem número', () => {
    assert.equal(
      linkDoWhatsAppDasMentorias('5579911112222', 'Olá, Gabriela!'),
      'https://wa.me/5579911112222?text=Ol%C3%A1%2C%20Gabriela!',
    )
    assert.equal(linkDoWhatsAppDasMentorias('5579911112222'), 'https://wa.me/5579911112222')
    assert.equal(linkDoWhatsAppDasMentorias(null, 'oi'), null)
  })

  it('prepara uma mensagem para dúvidas diferente da mensagem de compra', () => {
    assert.equal(
      mensagemDeDuvidas('GE-AB12'),
      'Olá, Gabriela! Respondi ao formulário do Ensina e tenho dúvidas sobre a mentoria. Meu código é GE-AB12.',
    )
    assert.notEqual(mensagemDeDuvidas('GE-AB12'), 'Olá, Gabriela! Quero contratar a mentoria.')
  })

  it('sem WhatsApp dedicado os botões ficam sem link, mesmo com número do escritório', async () => {
    const api = criarApiSimulada({ atrasoMs: 0 })
    const escritorio = CONFIGURACOES_PADRAO.whatsapp_escritorio
    assert.ok(escritorio)
    assert.equal(whatsappEfetivo(await api.lerConfiguracoes()), null)
    await api.salvarConfiguracoes({ whatsapp_mentorias: '5579911112222' })
    const numero = whatsappEfetivo(await api.lerConfiguracoes())
    assert.equal(numero, '5579911112222')
    assert.equal(linkDoWhatsAppDasMentorias(numero), 'https://wa.me/5579911112222')
    await api.salvarConfiguracoes({ whatsapp_mentorias: null })
    assert.equal(whatsappEfetivo(await api.lerConfiguracoes()), null)
  })
})

describe('linkDeContratacaoDasMentorias', () => {
  it('usa o número dedicado atual com a mensagem anterior', () => {
    const anterior = 'https://wa.me/5579999999998?text=Quero%20contratar'
    const resultado = linkDeContratacaoDasMentorias('5579999999999', anterior)
    assert.ok(resultado)
    const url = new URL(resultado)
    assert.equal(url.pathname, '/5579999999999')
    assert.equal(url.searchParams.get('text'), 'Quero contratar')
    assert.equal(linkDeContratacaoDasMentorias(null, anterior), null)
    assert.equal(
      linkDeContratacaoDasMentorias('5579999999999', 'https://exemplo.test/?text=Quero'),
      null,
    )
  })
})
