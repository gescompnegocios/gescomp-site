import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hashDoToken } from '../_shared/token-convite.ts'
import { ASSUNTO, DESTINO_RESEND_HML, PROJETO_HML, derivarConvite, drenarFila, origemPrivada, type ItemFila } from './fila.ts'

const pedido = '12345678-1234-4321-abcd-987654321000'
const segredo = 'fixture-sem-segredo-homologacao-123'
const config = { apiKey:'fixture',from:'Ensina <teste@example.test>' }
const site = 'https://gescomp-ensina-hml.pages.dev'

async function fixture(canal: ItemFila['canal'] = 'convite') {
  const token = await derivarConvite(pedido,segredo)
  const item: ItemFila = { pedido, chave:'checkout-hml/pagamento-confirmado/'+pedido, canal, formato:'Mentoria <individual>',
    centavos:15000, lease:'fixture', token_hash:canal==='login' ? null : await hashDoToken(token) }
  let estado = 'fila'
  let fixado = ''
  return {
    token,
    fila:{
      reservar:async () => estado === 'fila' ? item : null,
      fixar:async (_: ItemFila, hash: string) => { if (fixado && fixado !== hash) return false; fixado = hash; return true },
      finalizar:async (_: ItemFila, novo: string) => { estado=novo; return true },
    },
  }
}

test('envio sintético opt-in e exclusivamente no projeto e preview permitidos', () => {
  const url = `https://${PROJETO_HML}.supabase.co`
  assert.equal(origemPrivada(url,site,'true'),site)
  assert.equal(origemPrivada(url,site,'false'),null)
  assert.equal(origemPrivada('https://mbeeksbnnabszuqzbyvu.supabase.co',site,'true'),null)
  assert.equal(origemPrivada(url,'https://ensina.gescompnegocios.com.br','true'),null)
  assert.equal(origemPrivada(url,site+'/index.html','true'),null)
})

test('retry do envio incerto preserva destinatário, corpo, token e chave, finalizando como aceito', async () => {
  const {fila,token} = await fixture()
  const envios: Array<{chave:string; corpo:string}> = []
  let aceites = 0
  const provedor = new Map<string,string>()
  const fetch: Parameters<typeof drenarFila>[2] = async (_,req) => {
    const chave = new Headers(req?.headers).get('Idempotency-Key')!
    envios.push({chave,corpo:String(req?.body)})
    if (!provedor.has(chave)) {
      provedor.set(chave,'provider-1')
      aceites++
      throw new Error('desconexão após aceitar')
    }
    return new Response(JSON.stringify({id:provedor.get(chave)}),{status:200})
  }
  assert.equal(await drenarFila(fila,config,fetch,site,segredo),'fila')
  assert.equal(await drenarFila(fila,config,fetch,site,segredo),'aceito')
  assert.equal(await drenarFila(fila,config,fetch,site,segredo),'vazia')
  assert.deepEqual(envios[0],envios[1])
  assert.equal(aceites,1)
  const mensagem = JSON.parse(envios[0].corpo)
  assert.deepEqual(mensagem.to,[DESTINO_RESEND_HML])
  assert.equal(mensagem.subject,ASSUNTO)
  assert.match(mensagem.html,/Mentoria &lt;individual&gt;/)
  assert.ok(mensagem.text.includes(site+'/cadastro/'+token))
  assert.ok(mensagem.text.includes(site+'/entrar'))
  assert.doesNotMatch(mensagem.text,/wa\.me|comprador-checkout@example\.test/)
})

test('conta existente usa login e corpo alterado em tentativa fica para revisão', async () => {
  const {fila} = await fixture('login')
  let chamadas=0
  const fetch: Parameters<typeof drenarFila>[2] = async (_,req) => {
    chamadas++
    const mensagem=JSON.parse(String(req?.body))
    assert.match(mensagem.html,/Entrar na plataforma/)
    assert.doesNotMatch(mensagem.text,/\/cadastro\//)
    return new Response('{}',{status:503})
  }
  assert.equal(await drenarFila(fila,config,fetch,site,segredo),'fila')
  assert.equal(await drenarFila(fila,{...config,from:'Outra <outra@example.test>'},fetch,site,segredo),'revisao')
  assert.equal(chamadas,1)
})
