import assert from 'node:assert/strict'
import { it } from 'node:test'
import { prepararEmails } from './emails.ts'
it('boas-vindas inclui dados contratados, acesso e instruções', () => {
  const { e1, e2 } = prepararEmails({
    nome: 'Maria Silva',
    email: 'maria@example.test',
    whatsapp: '5579999999999',
    tema: 'Contabilidade',
    encontros: 2,
    valor: 500,
    formaPagamento: 'Pix',
    pagoEm: '2026-10-30',
    prazo: '2026-11-30',
    whatsappGabriela: '5579888777766',
    site: 'https://ensina.test',
    alunoId: 'abc',
    dificuldade: 'Conciliação',
    identidade: { nome: 'Marca & Teste', razaoSocial: 'Empresa <Ficticia>', cnpj: '12345678000195' },
  })
  for (const texto of [
    'Contabilidade',
    'maria@example.test',
    'https://ensina.test/entrar',
    'Agende o seu encontro',
    'Receba a confirmação',
    'Participe do encontro',
    'Receba o seu material',
    'https://ensina.test/regras',
    'https://wa.me/5579888777766',
  ])
    assert.ok(e1.texto.includes(texto), texto)
  for (const email of [e1, e2]) {
    assert.match(email.texto, /Empresa <Ficticia>/)
    assert.match(email.html, /Empresa &lt;Ficticia&gt;/)
    assert.match(email.texto, /CNPJ 12345678000195/)
  }
  assert.ok(e2.texto.includes('Maria Silva'))
  assert.ok(e2.texto.includes('https://ensina.test/painel/alunos/abc'))
})
