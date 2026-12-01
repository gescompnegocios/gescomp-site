import { PROJETO_HML } from '../../supabase/functions/checkout-hml/fila.ts'

const endpoint = `https://${PROJETO_HML}.supabase.co/functions/v1/checkout-hml`
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/
const estados = new Set(['pendente','recusado','confirmado'])

export function criarPonteHml(tokens, fetchSeguro = fetch) {
  if ([tokens.simulador,tokens.worker].some(token => !/^[A-Za-z0-9_-]{32,200}$/.test(token ?? '')) ||
      tokens.simulador === tokens.worker) throw new Error('Credenciais distintas de operação HML são necessárias.')

  async function chamar(modo,dados) {
    const token = modo === 'simular' ? tokens.simulador : tokens.worker
    const resposta = await fetchSeguro(endpoint+'?modo='+modo,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{ Authorization:'Bearer '+token,'Content-Type':'application/json' },body:JSON.stringify(dados),
    })
    if (!resposta.ok && resposta.status !== 409) throw new Error('A operação de homologação está indisponível.')
    const valor = await resposta.json()
    if (!valor || typeof valor.estado !== 'string') throw new Error('Resposta de homologação inválida.')
    return valor
  }
  return {
    async catalogo() {
      const r = await chamar('simular',{acao:'catalogo'})
      return r.formatos
    },
    async cotar(pedido,encontros) {
      const origem = JSON.parse(pedido.origem)
      const limpa = Object.fromEntries(Object.entries(origem).filter(([,v]) => /^[a-zA-Z0-9._+~-]{1,80}$/.test(v) && !/[0-9]{7}/.test(v)))
      const r = await chamar('simular',{acao:'cotar',id:pedido.id,encontros,centavos:pedido.centavos,origem:limpa})
      return r.estado === 'cotado'
    },
    async operar(comando,checkout) {
      if (comando?.acao === 'drenar') {
        const { estado } = await chamar('drenar',{})
        return ['indisponivel','vazia','aceito','fila','falha','revisao','lease_perdido'].includes(estado) ? estado : 'indisponivel'
      }
      if (comando?.acao !== 'resultado' || typeof comando.id !== 'string' || !uuid.test(comando.id) || !estados.has(comando.estado)) return 'invalido'
      const pedido = checkout.buscar(comando.id)
      if (!pedido) return 'pedido_inexistente'
      const { estado } = await chamar('simular',{acao:'resultado',id:pedido.id,centavos:pedido.centavos,estado:comando.estado})
      if (!estados.has(estado)) return estado === 'revisao' ? estado : 'invalido'
      const local = estado === 'recusado' ? 'falhou' : estado
      checkout.simular(pedido.id,local)
      checkout.confirmar(pedido.id,{reciboLocal:false})
      return estado
    },
  }
}
