/** T-053: prazo dos pedidos do titular (vencido, a vencer em 3 dias) e API do painel. Sem rede. */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { criarApiPedidos, ErroApiPedidos, type ClienteDePedidos } from './api.ts'
import { ordenarPedidos, situacaoDoPrazo, textoDoPrazo, type PedidoDoTitular } from './prazo.ts'

const agora = new Date('2026-12-07T15:00:00Z')
const emDias = (n: number) => new Date(agora.getTime() + n * 86_400_000).toISOString()

describe('situacaoDoPrazo', () => {
  it('vencido, a vencer em até 3 dias, no prazo e encerrado', () => {
    assert.equal(situacaoDoPrazo(emDias(-1), 'aberto', agora), 'vencido')
    assert.equal(situacaoDoPrazo(emDias(-0.01), 'em_andamento', agora), 'vencido')
    assert.equal(situacaoDoPrazo(emDias(0.5), 'aberto', agora), 'vence_em_breve')
    assert.equal(situacaoDoPrazo(emDias(3), 'aberto', agora), 'vence_em_breve')
    assert.equal(situacaoDoPrazo(emDias(3.01), 'aberto', agora), 'no_prazo')
    assert.equal(situacaoDoPrazo(emDias(15), 'aberto', agora), 'no_prazo')
    // pedido já respondido ou recusado não alerta, mesmo com o prazo passado
    assert.equal(situacaoDoPrazo(emDias(-10), 'respondido', agora), 'encerrado')
    assert.equal(situacaoDoPrazo(emDias(-10), 'recusado', agora), 'encerrado')
  })
  it('texto do prazo em dd/mm/aaaa', () => {
    assert.equal(textoDoPrazo('2026-12-05T15:00:00Z', 'aberto', agora), 'Venceu em 05/12/2026')
    assert.equal(textoDoPrazo('2026-12-09T15:00:00Z', 'aberto', agora), 'Vence em 09/12/2026 (em 2 dias)')
    assert.equal(textoDoPrazo('2026-12-07T20:00:00Z', 'aberto', agora), 'Vence em 07/12/2026 (em menos de 1 dia)')
    assert.equal(textoDoPrazo('2026-12-22T15:00:00Z', 'aberto', agora), 'Prazo: 22/12/2026')
  })
})

const pedido = (id: string, status: PedidoDoTitular['status'], prazoDias: number, criadoDias = -1): PedidoDoTitular => ({
  id, protocolo: id.toUpperCase().padEnd(8, '0'), nome: 'Maria', email: 'maria@example.test', tipo: 'correcao', descricao: null,
  status, criado_em: emDias(criadoDias), prazo_em: emDias(prazoDias), respondido_em: null,
})

describe('ordenarPedidos', () => {
  it('pendentes pelo prazo mais próximo; encerrados no fim, do mais recente ao mais antigo', () => {
    const ordem = ordenarPedidos([
      pedido('a', 'respondido', 5, -10),
      pedido('b', 'aberto', 10),
      pedido('c', 'recusado', 5, -2),
      pedido('d', 'em_andamento', -2),
    ]).map((p) => p.id)
    assert.deepEqual(ordem, ['d', 'b', 'c', 'a'])
  })
})

function cliente(resposta: { data: unknown; error: { message: string; code?: string } | null }) {
  const chamadas: unknown[] = []
  const c = {
    from(tabela: string) {
      const q = { tabela, colunas: '', ordem: '' }
      chamadas.push(q)
      const consulta = {
        select(colunas: string) { q.colunas = colunas; return consulta },
        order(coluna: string) { q.ordem = coluna; return consulta },
        then: (ok: never, erro: never) => Promise.resolve(resposta).then(ok, erro),
      }
      return consulta
    },
    rpc(funcao: string, args: object) {
      chamadas.push({ funcao, args })
      return Promise.resolve(resposta)
    },
  } as unknown as ClienteDePedidos
  return { c, chamadas }
}

describe('criarApiPedidos', () => {
  it('lista da tabela pedidos_titular, ordena e descarta linhas inválidas', async () => {
    const linhas = [
      { ...pedido('b', 'aberto', 10) },
      { ...pedido('d', 'aberto', -2) },
      { id: 'x', status: 'inventado', prazo_em: emDias(1) },
      null,
    ]
    const { c, chamadas } = cliente({ data: linhas, error: null })
    const lista = await criarApiPedidos(c).listar()
    assert.deepEqual(lista.map((p) => p.id), ['d', 'b'])
    assert.deepEqual(chamadas[0], { tabela: 'pedidos_titular', colunas: 'id,protocolo,nome,email,tipo,descricao,status,criado_em,prazo_em,respondido_em', ordem: 'prazo_em' })
  })
  it('muda o status só pela função do banco (que também registra a ação)', async () => {
    const { c, chamadas } = cliente({ data: 'ok', error: null })
    await criarApiPedidos(c).mudarStatus('id-1', 'respondido')
    assert.deepEqual(chamadas, [{ funcao: 'responder_pedido_titular', args: { p_id: 'id-1', p_status: 'respondido' } }])
  })
  it('pedido que sumiu e erros do servidor viram mensagens em português', async () => {
    await assert.rejects(criarApiPedidos(cliente({ data: 'nao_encontrado', error: null }).c).mudarStatus('x', 'aberto'), /não encontrado/)
    await assert.rejects(
      criarApiPedidos(cliente({ data: null, error: { message: 'Apenas o administrador', code: '42501' } }).c).listar(),
      (e: unknown) => e instanceof ErroApiPedidos && /Sem permissão/.test(e.message) && !/administrador/.test(e.message),
    )
    await assert.rejects(criarApiPedidos(cliente({ data: null, error: { message: 'boom' } }).c).listar(), /Não foi possível concluir/)
  })
})
