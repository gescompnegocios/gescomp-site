import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve, join } from 'node:path'
import { derivarConvite, drenarFila } from '../functions/checkout-hml/fila.ts'
import { hashDoToken } from '../functions/_shared/token-convite.ts'

const [pastaPglite, stubs] = process.argv.slice(2)
const require = createRequire(join(resolve(pastaPglite),'package.json'))
const { PGlite } = require('@electric-sql/pglite')
const { btree_gist } = require('@electric-sql/pglite/contrib/btree_gist')
const db = new PGlite({ extensions:{btree_gist} })
const migrations = new URL('../migrations/',import.meta.url)
const segredo = 'somente-fixture-checkout-local-0000'
const origem = {utm_source:'anuncio-hml'}
const confirmar = async (id, estado, centavos=15000) => (await db.query(
  'select checkout_hml_confirmar($1,$2,$3,$4) as estado',
  [id,estado,centavos,await hashDoToken(await derivarConvite(id,segredo))],
)).rows[0].estado
const cotar = async(id,centavos=15000,utm=origem) => (await db.query(
  'select checkout_hml_cotar($1,1::smallint,$2,$3) as ok',[id,centavos,JSON.stringify(utm)],
)).rows[0].ok
const unico = async(sql,p=[]) => (await db.query(sql,p)).rows[0]

try {
  await db.exec(await readFile(stubs,'utf8'))
  await db.exec('alter table auth.users add column if not exists raw_app_meta_data jsonb, add column if not exists email_confirmed_at timestamptz')
  for(const f of (await readdir(migrations)).filter(f=>f.endsWith('.sql')).sort()) {
    await db.exec(await readFile(new URL(f,migrations),'utf8'))
  }
  await db.exec("insert into public.formatos(encontros,nome,valor) values(1,'Individual',150) on conflict(encontros) do update set valor=150,ativo=true")
  const id = crypto.randomUUID()
  assert.equal(await cotar(id,14900),false)
  assert.equal(await cotar(id,15000,{utm_source:'email@example.test'}),false)
  assert.equal(await cotar(id),true)
  assert.equal(await confirmar(id,'pendente'),'pendente')
  assert.equal(await confirmar(id,'recusado'),'recusado')
  assert.equal((await unico('select count(*)::int as n from checkout_hml_fila')).n,0)
  assert.equal(await confirmar(id,'confirmado',1),'invalido')
  await db.exec("update formatos set valor=199 where encontros=1")
  assert.equal(await confirmar(id,'confirmado'),'confirmado')
  assert.equal(await confirmar(id,'confirmado'),'confirmado')
  assert.equal((await unico('select centavos from checkout_hml_pedidos where id=$1',[id])).centavos,15000)
  assert.equal((await unico('select count(*)::int as n from checkout_hml_fila')).n,1)

  const fila = {
    reservar: async () => await unico('select * from checkout_hml_reservar()') ?? null,
    fixar: async(i,h) => (await unico('select checkout_hml_fixar_payload($1,$2,$3) as ok',[i.pedido,i.lease,h])).ok,
    finalizar: async(i,e,p) => (await unico('select checkout_hml_finalizar($1,$2,$3,$4) as ok',[i.pedido,i.lease,e,p??null])).ok,
  }
  const primeiraReserva=await fila.reservar()
  assert.equal(await fila.reservar(),null)
  await db.exec("update checkout_hml_fila set lease_ate=now()-interval '1 second'")
  const segundaReserva=await fila.reservar()
  assert.notEqual(primeiraReserva.lease,segundaReserva.lease)
  assert.equal(await fila.finalizar(primeiraReserva,'falha'),false)
  await fila.finalizar(segundaReserva,'fila')
  await db.exec('update checkout_hml_fila set tentativas=0,proxima_em=now()')
  const historico=new Map()
  const enviar = async(_,req) => {
    const headers=new Headers(req.headers)
    const chave=headers.get('Idempotency-Key')
    const corpo=String(req.body)
    const anterior=historico.get(chave)
    if(!anterior){historico.set(chave,corpo); throw Error('ack perdido')}
    assert.equal(corpo,anterior)
    return new Response('{"id":"fake-aceite-1"}',{status:200})
  }
  const config={apiKey:'fake',from:'Ensina <teste@example.test>'}
  const site='https://ensina-hml.pages.dev'
  assert.equal(await drenarFila(fila,config,enviar,site,segredo),'fila')
  await db.exec('update checkout_hml_fila set proxima_em=now()')
  assert.equal(await drenarFila(fila,config,enviar,site,segredo),'aceito')
  assert.equal(await drenarFila(fila,config,enviar,site,segredo),'vazia')
  assert.equal(historico.size,1)
  await db.query("update checkout_hml_fila set primeira_em=now()-interval '25 hours',proxima_em=now()-interval '25 hours' where pedido=$1",[id])
  assert.equal(await confirmar(id,'confirmado'),'confirmado')
  assert.equal(await drenarFila(fila,config,enviar,site,segredo),'vazia')
  assert.equal(historico.size,1)
  assert.equal((await unico('select estado from checkout_hml_fila where pedido=$1',[id])).estado,'aceito')
  const compra=await unico('select convite_id,email from checkout_hml_pedidos where id=$1',[id])
  assert.equal(compra.email,'comprador-checkout@example.test')
  const tokenHash=await hashDoToken(await derivarConvite(id,segredo))
  assert.equal((await unico('select token_hash from convites where id=$1',[compra.convite_id])).token_hash,tokenHash)
  const aluno=crypto.randomUUID()
  await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[aluno,compra.email])
  assert.equal((await unico('select reservar_cadastro($1,$2) as r',[tokenHash,'outra@example.test'])).r,null)
  assert.ok((await unico('select reservar_cadastro($1,$2) as r',[tokenHash,compra.email])).r)
  const dados={nome:'Pessoa Fictícia',email:compra.email,whatsapp:'5511900000000',aceite_regras:true,aceite_privacidade:true,consentimentos:[{tipo:'privacidade',versao:'v1',texto_sha256:'a'.repeat(64)},{tipo:'regras',versao:'v1',texto_sha256:'b'.repeat(64)},{tipo:'maior_de_idade',versao:'v1',texto_sha256:'c'.repeat(64)}]}
  await db.query("update convites set expira_em=now()-interval '1 sec' where id=$1",[compra.convite_id])
  assert.equal((await unico('select concluir_cadastro($1,$2,$3) as r',[tokenHash,aluno,JSON.stringify(dados)])).r.estado,'expirado')
  await db.query("update convites set expira_em=now()+interval '1 hour' where id=$1",[compra.convite_id])
  assert.equal((await unico('select concluir_cadastro($1,$2,$3) as r',[tokenHash,aluno,JSON.stringify(dados)])).r.estado,'concluido')
  assert.equal((await unico('select concluir_cadastro($1,$2,$3) as r',[tokenHash,aluno,JSON.stringify(dados)])).r.estado,'usado')
  const segundaCompra=crypto.randomUUID()
  assert.equal(await cotar(segundaCompra,19900),true)
  assert.equal(await confirmar(segundaCompra,'confirmado',19900),'confirmado')
  const existente=await fila.reservar()
  assert.equal(existente.canal,'login')
  assert.equal(existente.token_hash,null)
  assert.equal((await unico('select count(*)::int as n from auth.users where email=$1',[compra.email])).n,1)
  assert.equal((await unico('select count(*)::int as n from contratacoes where aluno_id=$1',[aluno])).n,2)
  assert.ok(await fila.finalizar(existente,'fila'))
  await db.query('update checkout_hml_fila set proxima_em=now() where pedido=$1',[segundaCompra])
  let chamadasAmbiguas=0
  const redeAmbigua=async()=>{chamadasAmbiguas++;throw Error('conexão encerrada após a solicitação')}
  assert.equal(await drenarFila(fila,config,redeAmbigua,site,segredo),'fila')
  await db.query("update checkout_hml_fila set primeira_em=now()-interval '25 hours',proxima_em=now()-interval '25 hours' where pedido=$1",[segundaCompra])
  assert.equal(await drenarFila(fila,config,redeAmbigua,site,segredo),'vazia')
  assert.equal((await unico('select estado from checkout_hml_fila where pedido=$1',[segundaCompra])).estado,'revisao')
  assert.equal(await confirmar(segundaCompra,'confirmado',19900),'confirmado')
  assert.equal(await drenarFila(fila,config,redeAmbigua,site,segredo),'vazia')
  assert.equal(chamadasAmbiguas,1)
  for(const papel of ['anon','authenticated']) {
    await db.exec('set role '+papel)
    await assert.rejects(db.query('select checkout_hml_reservar()'),/permission denied/)
    await assert.rejects(db.query('select * from checkout_hml_pedidos'),/permission denied/)
    await db.exec('reset role')
  }
  console.log('checkout HML: cotação, conciliação, fila e leases, retry e deduplicação após 25 horas, cadastro, login e RLS aprovados')
} finally {
  await db.close()
}
