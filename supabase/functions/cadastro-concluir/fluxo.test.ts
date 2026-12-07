import assert from 'node:assert/strict'
import { it } from 'node:test'
import { tratarCadastro } from './manipulador.ts'
import { processarCadastro, type ServicosCadastro } from './processar.ts'
const dados = {
  token: 'a'.repeat(43),
  nome: 'Maria Silva',
  email: 'maria@example.test',
  whatsapp: '5579999999999',
  senha: 'senha123',
  aceite_regras: true,
  aceite_privacidade: true,
  declaracao_maioridade: true,
}
function pedido() {
  return new Request('https://local.test', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://ensina.test' },
    body: JSON.stringify(dados),
  })
}
it('simula cadastro completo e impede reutilização do link', async () => {
  let estado: 'valido' | 'usado' = 'valido'
  const contas = new Set<string>()
  const emails: string[] = []
  const servicos: ServicosCadastro = {
    validar: async () => estado,
    criarUsuario: async () => {
      contas.add('u1')
      return { estado: 'criado', id: 'u1' }
    },
    gravar: async () => {
      estado = 'usado'
      return 'concluido'
    },
    consultar: async () => (estado === 'usado' ? 'concluido' : 'invalido'),
    excluirUsuario: async (id) => {
      contas.delete(id)
    },
    notificar: async () => {
      emails.push('E1', 'E2')
      return true
    },
  }
  const deps = {
    publicSiteUrl: 'https://ensina.test',
    processar: (d: Parameters<typeof processarCadastro>[0]) => processarCadastro(d, servicos),
  }
  assert.deepEqual(await (await tratarCadastro(pedido(), deps)).json(), {
    estado: 'concluido',
    emailEnviado: true,
  })
  assert.deepEqual(await (await tratarCadastro(pedido(), deps)).json(), {
    estado: 'usado',
    emailEnviado: false,
  })
  assert.equal(contas.size, 1)
  assert.deepEqual(emails, ['E1', 'E2'])
})
