import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { VERSOES_LEGAIS } from '../_shared/versoes-legais.ts'
import { gravarCadastro, type RpcLike } from './gravar.ts'
import type { DadosCadastro } from './validacao.ts'

const dados: DadosCadastro = {
  token: 'a'.repeat(43), nome: 'Pessoa Fictícia', whatsapp: '5579900000001', email: 'p@example.test',
  senha: 'senha-de-teste-123', aceite_regras: true, aceite_privacidade: true,
  declaracao_maioridade: true,
  cpf: '', data_nascimento: '', situacao: '', instituicao: '', crc: '', expectativa: '',
}
const ID = '00000000-0000-4000-8000-000000000001'

describe('gravarCadastro: consentimentos versionados (T-050)', () => {
  it('envia privacidade, regras e maior_de_idade na versão vigente, na mesma chamada transacional, sem senha nem token', async () => {
    const chamadas: { nome: string; args: Record<string, unknown> }[] = []
    const cliente: RpcLike = {
      rpc: async (nome, args) => (chamadas.push({ nome, args }), { data: { estado: 'concluido' }, error: null }),
    }
    assert.equal(await gravarCadastro(cliente, ID, dados), 'concluido')
    assert.equal(chamadas.length, 1)
    assert.equal(chamadas[0]?.nome, 'concluir_cadastro')
    const p = chamadas[0]?.args.p_dados as Record<string, unknown>
    assert.deepEqual(p.consentimentos, [
      { tipo: 'privacidade', versao: VERSOES_LEGAIS.privacidade.versao, texto_sha256: VERSOES_LEGAIS.privacidade.sha256 },
      { tipo: 'regras', versao: VERSOES_LEGAIS.regras.versao, texto_sha256: VERSOES_LEGAIS.regras.sha256 },
      { tipo: 'maior_de_idade', versao: VERSOES_LEGAIS.maior_de_idade.versao, texto_sha256: VERSOES_LEGAIS.maior_de_idade.sha256 },
    ])
    assert.equal(p.senha, undefined)
    assert.equal(p.token, undefined)
    assert.equal(chamadas[0]?.args.p_hash !== dados.token, true)
  })

  it('falha do banco ao gravar (inclui consentimentos) sobe como erro: o cadastro não conclui', async () => {
    const cliente: RpcLike = { rpc: async () => ({ data: null, error: new Error('falha') }) }
    await assert.rejects(gravarCadastro(cliente, ID, dados), /falha/)
  })
})
