import assert from 'node:assert/strict'
import { test } from 'node:test'
import worker from '../worker-hml.mjs'

const origem = 'https://gescomp-ensina-hml-20261201.gescompnegocios.workers.dev'
const senha = 'senha-de-fixture-apenas-para-teste-privado'
function ambiente() {
  let leituras = 0
  const env = { SENHA_PREVIA:senha, ASSETS:{fetch:async request=>{
    assert.equal(request.headers.has('authorization'),false)
    assert.equal(request.headers.has('cookie'),false)
    leituras++
    return new Response('Conteúdo protegido')
  }}}
  return {
    abrir:(caminho,opcoes) => worker.fetch(new Request(origem+caminho,opcoes),env),
    leituras:() => leituras,
  }
}

test('destinos de e-mail mostram tela própria sem liberar o aplicativo', async()=>{
  const {abrir,leituras}=ambiente()
  for(const caminho of ['/redefinir-senha','/cadastro/convite-ficticio','/entrar','/aluno/materiais','/aluno/agendar','/painel']){
    const r=await abrir(caminho,{headers:{Accept:'text/html'}})
    assert.equal(r.status,401)
    assert.equal(r.headers.has('www-authenticate'),false)
    const html = await r.text()
    assert.match(html,/Acesso à homologação/)
    const marca = 'https://mbeeksbnnabszuqzbyvu.supabase.co/storage/v1/object/public/marca-ensina/logo-email-gescomp-ensina.png'
    assert.ok(html.includes(`src="${marca}" alt="GESCOMP Ensina"`))
    assert.ok(r.headers.get('content-security-policy').includes(`img-src ${marca};`))
  }
  assert.equal((await abrir('/assets/arquivo.js')).status,401)
  assert.equal((await abrir('/api/t042/cadastro-concluir',{method:'POST'})).status,401)
  assert.equal(leituras(),0)
})

test('senha correta libera sessão curta sem enviar credenciais para os ativos',async()=>{
  const {abrir,leituras}=ambiente()
  const entrar=(valor,origin=origem)=>abrir('/_previa/entrar',{method:'POST',
    headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({senha:valor})})
  assert.equal((await entrar('senha errada')).status,403)
  assert.equal((await entrar(senha,'https://example.test')).status,403)
  assert.equal((await entrar('x'.repeat(1100))).status,413)
  const r=await entrar(senha)
  assert.equal(r.status,204)
  const cookie=r.headers.get('set-cookie')
  assert.match(cookie,/Max-Age=1800; Secure; HttpOnly; SameSite=Lax/)
  const Cookie=cookie.split(';')[0]
  assert.equal((await abrir('/redefinir-senha',{headers:{Cookie}})).status,200)
  assert.equal((await abrir('/redefinir-senha',{headers:{Cookie:Cookie+'x'}})).status,401)
  assert.equal((await abrir('/entrar',{headers:{Authorization:'Basic '+btoa('rafael:'+senha)}})).status,200)
  assert.equal(leituras(),2)
})
