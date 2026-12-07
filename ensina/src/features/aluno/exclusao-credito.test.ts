import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  avisoDaRenuncia,
  corpoDoPedido,
  creditosARenunciar,
  ERROS_DA_EXCLUSAO,
  exigeFrase,
  fraseConfere,
  lerSituacao,
  mensagemDoPedidoAberto,
  TEXTO_DA_RENUNCIA,
  VERSAO_DA_RENUNCIA,
} from './exclusao-credito.ts'

const base = { livres: 4, encontro_agendado: false, reembolso_creditos: 3, reembolso_valor: 300, pedido: null }

test('lê a situação do servidor e recusa formatos estranhos', () => {
  const s = lerSituacao(base)
  assert.deepEqual(s, { livres: 4, encontroAgendado: false, reembolsoCreditos: 3, reembolsoValor: 300, pedido: null })
  assert.equal(lerSituacao(null), null)
  assert.equal(lerSituacao('x'), null)
  assert.equal(lerSituacao({ ...base, livres: -1 }), null)
  assert.equal(lerSituacao({ ...base, livres: '4' }), null)
  assert.equal(lerSituacao({ ...base, encontro_agendado: 'nao' }), null)
  assert.equal(lerSituacao({ ...base, pedido: { modalidade: 'outra', creditos_reembolso: 0, valor_reembolso: 0, creditos_renunciados: 0 } }), null)
  const aberto = lerSituacao({ ...base, pedido: { modalidade: 'renuncia', creditos_reembolso: 0, valor_reembolso: 0, creditos_renunciados: 4 } })
  assert.equal(aberto?.pedido?.creditosRenunciados, 4)
})

test('renúncia perde todos os créditos; desistência só renuncia aos de compra mais antiga', () => {
  const s = lerSituacao(base)!
  assert.equal(creditosARenunciar(s, 'renuncia'), 4)
  assert.equal(creditosARenunciar(s, 'arrependimento'), 1)
  assert.equal(exigeFrase(s, 'arrependimento'), true)
  const so = lerSituacao({ ...base, livres: 3 })!
  assert.equal(creditosARenunciar(so, 'arrependimento'), 0)
  assert.equal(exigeFrase(so, 'arrependimento'), false)
  assert.equal(exigeFrase(so, 'renuncia'), true)
})

test('aviso da renúncia em português claro, com singular e plural', () => {
  assert.equal(avisoDaRenuncia(2), 'Você perde 2 créditos, sem reembolso. Essa ação não pode ser desfeita.')
  assert.equal(avisoDaRenuncia(1), 'Você perde 1 crédito, sem reembolso. Essa ação não pode ser desfeita.')
})

test('a frase é exata (só espaços nas pontas são ignorados)', () => {
  assert.equal(TEXTO_DA_RENUNCIA, 'RENUNCIO AOS MEUS CRÉDITOS')
  assert.equal(fraseConfere(' RENUNCIO AOS MEUS CRÉDITOS '), true)
  assert.equal(fraseConfere('RENUNCIO AOS MEUS CRÉDITOS'.normalize('NFD')), true)
  for (const errada of ['', 'renuncio aos meus créditos', 'RENUNCIO AOS MEUS CREDITOS', 'RENUNCIO']) assert.equal(fraseConfere(errada), false)
})

test('o corpo do pedido só leva frase e versão quando há renúncia, e nunca identidade', () => {
  assert.deepEqual(corpoDoPedido('s', null), { confirmar: true, senha: 's' })
  assert.deepEqual(corpoDoPedido('s', { escolha: 'arrependimento', frase: '', renuncia: false }), {
    confirmar: true, senha: 's', modalidade: 'arrependimento',
  })
  assert.deepEqual(corpoDoPedido('s', { escolha: 'renuncia', frase: ` ${TEXTO_DA_RENUNCIA} `, renuncia: true }), {
    confirmar: true, senha: 's', modalidade: 'renuncia', confirmacao: TEXTO_DA_RENUNCIA, versao: VERSAO_DA_RENUNCIA,
  })
})

test('mensagem do pedido aberto diz o que a GESCOMP vai fazer e que não marca encontro', () => {
  const arrep = mensagemDoPedidoAberto({ modalidade: 'arrependimento', creditosReembolso: 3, valorReembolso: 300, creditosRenunciados: 0 })
  assert.match(arrep, /3 créditos/)
  assert.match(arrep, /InfinitePay, fora deste site/)
  assert.match(arrep, /300,00/)
  assert.match(arrep, /não é possível marcar novos encontros/)
  assert.match(mensagemDoPedidoAberto({ modalidade: 'renuncia', creditosReembolso: 0, valorReembolso: 0, creditosRenunciados: 1 }), /renúncia a 1 crédito\./)
  assert.match(mensagemDoPedidoAberto(null), /vai revisar/)
})

test('todo estado de recusa do servidor tem frase pronta, sem marcadores pendentes', () => {
  for (const estado of ['senha', 'creditos', 'encontro_agendado', 'prazo', 'renuncia_necessaria', 'confirmacao', 'limite', 'acesso', 'sessao'])
    assert.ok(ERROS_DA_EXCLUSAO[estado], estado)
  const tudo = Object.values(ERROS_DA_EXCLUSAO).join(' ') + avisoDaRenuncia(2)
  assert.doesNotMatch(tudo, /\[(A DEFINIR|PREENCHER|CONFIRMAR)/)
})
