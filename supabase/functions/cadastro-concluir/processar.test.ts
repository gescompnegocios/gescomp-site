import assert from 'node:assert/strict'
import { it } from 'node:test'
import { processarCadastro } from './processar.ts'
const dados = {
  token: 'a'.repeat(43),
  nome: 'Maria Silva',
  email: 'maria@example.test',
  whatsapp: '5579999999999',
  senha: 'senha123',
  aceite_regras: true as const,
  aceite_privacidade: true as const,
  declaracao_maioridade: true as const,
  cpf: '',
  data_nascimento: '',
  situacao: '',
  instituicao: '',
  crc: '',
  expectativa: '',
}
it('conclui cadastro e dispara as notificações uma vez', async () => {
  const eventos: string[] = []
  const resultado = await processarCadastro(dados, {
    validar: async () => 'valido',
    criarUsuario: async () => ({ estado: 'criado', id: 'u' }),
    gravar: async () => 'concluido',
    consultar: async () => 'concluido',
    excluirUsuario: async () => {},
    notificar: async () => {
      eventos.push('e-mails')
      return true
    },
  })
  assert.deepEqual(resultado, { estado: 'concluido', emailEnviado: true })
  assert.deepEqual(eventos, ['e-mails'])
})
it('retorna mensagem de conta existente sem gravar contratação', async () => {
  let gravou = false
  const resultado = await processarCadastro(dados, {
    validar: async () => 'valido',
    criarUsuario: async () => ({ estado: 'email_existente' }),
    gravar: async () => {
      gravou = true
      return 'concluido'
    },
    consultar: async () => 'invalido',
    excluirUsuario: async () => {},
    notificar: async () => false,
  })
  assert.deepEqual(resultado, { estado: 'email_existente', emailEnviado: false })
  assert.equal(gravou, false)
})
it('propaga confirmação do e-mail e preserva falha de envio', async () => {
  const servicos = {
    validar: async () => 'valido' as const,
    criarUsuario: async () => ({ estado: 'criado' as const, id: 'u' }),
    gravar: async () => 'concluido' as const,
    consultar: async () => 'concluido' as const,
    excluirUsuario: async () => {},
    notificar: async () => false,
  }
  assert.deepEqual(await processarCadastro(dados, servicos), {
    estado: 'concluido',
    emailEnviado: false,
  })
  assert.deepEqual(await processarCadastro(dados, { ...servicos, notificar: async () => true }), {
    estado: 'concluido',
    emailEnviado: true,
  })
})
it('POST repetido após commit retorna concluído somente após comprovar senha e aluno', async () => {
  let gravou = false
  const servicos = {
    validar: async () => 'usado' as const,
    recuperarConcluido: async () => true,
    criarUsuario: async () => ({ estado: 'criado' as const, id: 'u' }),
    gravar: async () => { gravou = true; return 'concluido' as const },
    consultar: async () => 'concluido' as const, excluirUsuario: async () => {},
    notificar: async () => { throw new Error('não deve reenviar') },
  }
  assert.deepEqual(await processarCadastro(dados, servicos), { estado: 'concluido', emailEnviado: false })
  assert.equal(gravou, false)
  assert.deepEqual(await processarCadastro(dados, { ...servicos, recuperarConcluido: async () => false }), { estado: 'usado', emailEnviado: false })
})
