/** WhatsApp dos botões do app (T-014): número efetivo, leitura de `config_publica()` e link. Sem rede. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { criarApiSimulada } from '../painel/agenda/api-simulada.ts'
import { whatsappEfetivo } from '../painel/agenda/configuracoes.ts'
import { CONFIGURACOES_PADRAO } from '../painel/agenda/tipos.ts'
import { lerWhatsAppPublico, linkDoWhatsAppDasMentorias } from './whatsapp-publico.ts'

describe('WhatsApp das mentorias nos botões', () => {
  it('lê a resposta de config_publica() e recusa o que não for um número', () => {
    assert.equal(lerWhatsAppPublico({ whatsapp: '5579911112222' }), '5579911112222')
    assert.equal(lerWhatsAppPublico({ whatsapp: '79911112222' }), '5579911112222')
    assert.equal(lerWhatsAppPublico({ whatsapp: '123' }), null)
    assert.equal(lerWhatsAppPublico({ whatsapp: 5579911112222 }), null)
    assert.equal(lerWhatsAppPublico(null), null)
    assert.equal(lerWhatsAppPublico('5579911112222'), null)
  })

  it('o link leva ao número configurado e carrega o texto codificado', () => {
    assert.equal(
      linkDoWhatsAppDasMentorias('5579911112222', 'Olá, Gabriela!'),
      'https://wa.me/5579911112222?text=Ol%C3%A1%2C%20Gabriela!',
    )
    assert.equal(linkDoWhatsAppDasMentorias('5579911112222'), 'https://wa.me/5579911112222')
  })

  it('sem número o botão não tem link (fica escondido)', () => {
    assert.equal(linkDoWhatsAppDasMentorias(null, 'oi'), null)
  })

  it('critério T14: salvar o WhatsApp das mentorias muda o número dos botões; limpar volta ao do escritório', async () => {
    const api = criarApiSimulada({ atrasoMs: 0 })
    const escritorio = CONFIGURACOES_PADRAO.whatsapp_escritorio
    assert.equal(whatsappEfetivo(await api.lerConfiguracoes()), escritorio)
    await api.salvarConfiguracoes({ whatsapp_mentorias: '5579911112222' })
    const novo = whatsappEfetivo(await api.lerConfiguracoes())
    assert.equal(novo, '5579911112222')
    assert.equal(linkDoWhatsAppDasMentorias(novo), 'https://wa.me/5579911112222')
    await api.salvarConfiguracoes({ whatsapp_mentorias: null })
    assert.equal(whatsappEfetivo(await api.lerConfiguracoes()), escritorio)
  })
})
