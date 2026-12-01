import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { simularHml } from '../../supabase/functions/checkout-hml/simulador.ts'
import { drenarFila, PROJETO_HML } from '../../supabase/functions/checkout-hml/fila.ts'
import { hashDoToken } from '../../supabase/functions/_shared/token-convite.ts'

const [pastaPglite,stubs,motor] = process.argv.slice(2)
const { PGlite } = createRequire(join(pastaPglite,'package.json'))('@electric-sql/pglite')
const { btree_gist } = createRequire(join(pastaPglite,'package.json'))('@electric-sql/pglite/contrib/btree_gist')
const { chromium } = createRequire(join(motor,'package.json'))('playwright')
const db = new PGlite({extensions:{btree_gist}})
const migracoes = new URL('../../supabase/migrations/',import.meta.url)
const segredo = 'fixture-chave-convite-integracao-isolada'
const site = 'https://gescomp-ensaio.pages.dev'
const app = 'http://127.0.0.1:4388'
const primeiro = async (sql,params=[]) => (await db.query(sql,params)).rows[0]
const enviada = []
const fetchOriginal = globalThis.fetch

let servidor,browser
try {
  await db.exec(await readFile(stubs,'utf8'))
  await db.exec('alter table auth.users add column if not exists raw_app_meta_data jsonb, add column if not exists email_confirmed_at timestamptz')
  for (const arquivo of (await readdir(migracoes)).filter(p=>p.endsWith('.sql')).sort()) {
    await db.exec(await readFile(new URL(arquivo,migracoes),'utf8'))
  }
  await db.exec("insert into formatos(encontros,nome,valor) values(1,'Mentoria individual HML',189) on conflict(encontros) do update set nome=excluded.nome,valor=excluded.valor,ativo=true")
  const deps = {
    catalogo:async () => (await db.query('select encontros,nome,valor::float8 as valor from formatos where ativo and valor>0 and encontros in (1,2,4)')).rows,
    rpc:async (nome,args) => {
      assert.ok(['checkout_hml_cotar','checkout_hml_confirmar'].includes(nome))
      const valores = nome === 'checkout_hml_cotar'
        ? [args.p_id,args.p_encontros,args.p_centavos,args.p_origem]
        : [args.p_id,args.p_estado,args.p_centavos,args.p_hash]
      const chamada = nome === 'checkout_hml_cotar' ? '$1,$2::smallint,$3,$4' : '$1,$2,$3,$4'
      try { return (await primeiro('select '+nome+'('+chamada+') as r',valores)).r }
      catch (erro) { throw new Error(nome+' falhou ('+(erro.code ?? 'local')+')') }
    },
  }
  const fila = {
    reservar:async () => await primeiro('select * from checkout_hml_reservar()') ?? null,
    fixar:async(i,h) => (await primeiro('select checkout_hml_fixar_payload($1,$2,$3) as ok',[i.pedido,i.lease,h])).ok,
    finalizar:async(i,e,p) => (await primeiro('select checkout_hml_finalizar($1,$2,$3,$4) as ok',[i.pedido,i.lease,e,p??null])).ok,
  }
  process.argv.push('--hml')
  process.env.GESCOMP_PREVIEW_PORT = '4388'
  process.env.GESCOMP_CHECKOUT_DB = ':memory:'
  process.env.CHECKOUT_HML_SIMULATOR_TOKEN = 'fixture_simulador_privado_sem_credenciais_2026'
  process.env.CHECKOUT_HML_WORKER_TOKEN = 'fixture_drenagem_privada_sem_credenciais_2026'
  const simulador = process.env.CHECKOUT_HML_SIMULATOR_TOKEN
  const worker = process.env.CHECKOUT_HML_WORKER_TOKEN
  globalThis.fetch = async (endereco,opcoes) => {
    const url = new URL(endereco)
    assert.equal(url.origin,`https://${PROJETO_HML}.supabase.co`)
    assert.equal(url.pathname,'/functions/v1/checkout-hml')
    assert.equal(opcoes.redirect,'error')
    const modo = url.searchParams.get('modo')
    assert.equal(opcoes.headers.Authorization,'Bearer '+(modo==='drenar'?worker:simulador))
    const corpo = JSON.parse(opcoes.body)
    if (modo === 'drenar') {
      const estado = await drenarFila(fila,{apiKey:'fixture',from:'Ensina <teste@example.test>'},async(_,request)=>{
        enviada.push(JSON.parse(request.body))
        return new Response('{"id":"aceite-integracao-1"}',{status:200})
      },site,segredo)
      return Response.json({estado})
    }
    const { status,...resultado } = await simularHml(corpo,deps,segredo)
    return Response.json(resultado,{status})
  }
  const preview = await import('./preview-aditivo.mjs')
  servidor = preview.vite.httpServer
  browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'})
  const contexto = await browser.newContext({viewport:{width:390,height:900},reducedMotion:'reduce'})
  await contexto.route('**/*',rota=>new URL(rota.request().url()).origin===app?rota.continue():rota.abort())
  const pagina = await contexto.newPage()
  const internet = []
  pagina.on('request',request=> { if (!request.url().startsWith(app+'/')) internet.push(request.url()) })
  await pagina.goto(app+'/?utm_source=ensaio_hml')
  await pagina.getByRole('button',{name:'Quero minha mentoria',exact:true}).first().click()
  const quiz = pagina.getByRole('dialog')
  await quiz.getByRole('button',{name:'Estudante de Ciências Contábeis'}).click()
  await quiz.getByRole('button',{name:/Módulo 02: MEI na prática/}).click()
  await quiz.getByRole('button',{name:/1 encontro,.*189,00/}).click()
  await quiz.getByLabel('Nome completo').fill('Pessoa Teste')
  await quiz.getByLabel('E-mail',{exact:true}).fill('comprador-checkout@example.test')
  await quiz.getByLabel('WhatsApp',{exact:true}).fill('(11) 90000-0000')
  await quiz.getByRole('button',{name:'Revisar pedido'}).click()
  await quiz.getByRole('button',{name:'Ir para o pagamento'}).click()
  await pagina.getByRole('heading',{name:'Aguardando confirmação do pagamento'}).waitFor()
  const id = new URL(pagina.url()).pathname.split('/').at(-1)
  const dados = await primeiro('select centavos,origem,estado from checkout_hml_pedidos where id=$1',[id])
  assert.deepEqual(dados,{centavos:18900,origem:{utm_source:'ensaio_hml'},estado:'pendente'})
  assert.equal((await pagina.request.post(app+'/simulador-infinitepay/'+id,{form:{estado:'confirmado'},headers:{Origin:app}})).status(),404)
  await pagina.goto(app+'/compra/retorno/'+id+'?estado=confirmado')
  await pagina.getByRole('heading',{name:'Aguardando confirmação do pagamento'}).waitFor()
  assert.equal(await preview.operarPrevia({acao:'drenar'}),'vazia')
  assert.equal(await preview.operarPrevia({acao:'resultado',id,estado:'recusado'}),'recusado')
  await pagina.reload()
  await pagina.getByRole('heading',{name:'Pagamento não concluído'}).waitFor()
  assert.equal(await preview.operarPrevia({acao:'drenar'}),'vazia')
  await pagina.close()
  assert.equal(await preview.operarPrevia({acao:'resultado',id,estado:'confirmado'}),'confirmado')
  assert.equal(await preview.operarPrevia({acao:'resultado',id,estado:'confirmado'}),'confirmado')
  assert.equal(await preview.operarPrevia({acao:'drenar'}),'aceito')
  assert.equal(await preview.operarPrevia({acao:'drenar'}),'vazia')
  assert.equal(enviada.length,1)
  const convite = enviada[0].text.match(/https:\/\/[^\s]+\/cadastro\/([^\s]+)/)
  assert.ok(convite?.[0].startsWith(site+'/cadastro/'))
  assert.match(enviada[0].text,/R\$\s189,00/)
  assert.ok(enviada[0].text.includes(site+'/entrar'))
  const reserva = await primeiro('select reservar_cadastro($1,$2) as r',[await hashDoToken(convite[1]),'comprador-checkout@example.test'])
  assert.ok(reserva.r)
  assert.equal(internet.length,0)
  const retorno = await contexto.newPage()
  await retorno.goto(app+'/compra/retorno/'+id)
  await retorno.getByRole('heading',{name:/Pagamento confirmado. Confira seu e-mail/}).waitFor()
  await contexto.close()
  console.log('build privado: quiz, cotação HML, operação fora do navegador, fila e convite validados com doubles')
} finally {
  globalThis.fetch = fetchOriginal
  await browser?.close()
  if (servidor) await new Promise(resolve=>servidor.close(resolve))
  await db.close()
}
