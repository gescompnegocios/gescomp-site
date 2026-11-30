const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs/promises');
const path=require('node:path');
const repo=path.resolve(__dirname,'../..'), root=path.resolve(repo,'../..');
const captures=path.resolve(root,'Projetos/gescomp-ensina/docs/capturas/2026-11-30-aditivo');
const {chromium}=require(path.resolve(root,'../04-Conteudo/08-Motor/node_modules/playwright'));
const app='http://127.0.0.1:4288', institutional='http://127.0.0.1:4289', prov='http://localhost:4288';
(async()=>{
 await fs.mkdir(captures,{recursive:true});
 const tmp=await fs.mkdtemp(path.join(process.env.TEMP,'gescomp-checkout-aditivo-'));
 const database=path.join(tmp,'checkout.sqlite');
 const processes=[], logs=[];
 function start(command,args,cwd){
  const child=spawn(command,args,{cwd,windowsHide:true,env:{...process.env,GESCOMP_CHECKOUT_DB:database},stdio:['ignore','pipe','pipe']});
  child.stdout.on('data',s=>logs.push(String(s)));child.stderr.on('data',s=>logs.push(String(s)));
  processes.push(child);return child;
 }
 let browser,db;
 try{
  const vite=start(process.execPath,['scripts/preview-aditivo.mjs'],path.join(repo,'ensina'));
  start('py',['-3','-m','http.server','4289','--bind','127.0.0.1'],path.join(repo,'publicar'));
  for(const url of [app+'/compra/catalogo',institutional+'/']){
   let ok=false;
   for(let i=0;i<75;i++){try{ok=(await fetch(url,{signal:AbortSignal.timeout(300)})).ok}catch{}
    if(ok)break;if(vite.exitCode!==null)break;await new Promise(r=>setTimeout(r,250));}
   assert.ok(ok,logs.slice(-6).join('\n'));
  }
  db=new DatabaseSync(database);
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const widths=[];
  async function context(width){
   const c=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
   await c.route('**/*',r=>[app,institutional,prov].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
   return c;
  }
  for(const width of [375,768,1440]){
   const c=await context(width);try{
    const p=await c.newPage();await p.goto(institutional+'/');
    const sec=p.locator('#inicio');await sec.getByRole('heading',{name:'GESCOMP',exact:true}).waitFor();
    await p.evaluate(()=>document.fonts.ready);
    const boxes=await sec.locator('.aditivo-caminho').evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,b:r.bottom}}));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    if(width===375)assert.ok(boxes[1].y>=boxes[0].b);else assert.equal(boxes[0].y,boxes[1].y);
    assert.equal(boxes[0].w,boxes[1].w);
    await sec.screenshot({path:path.join(captures,'institucional-'+width+'.png')});
    const office=sec.getByRole('link',{name:'Ver serviços de escritório'});
    await office.press('Enter');assert.equal(new URL(p.url()).hash,'#servicos');
    await sec.getByRole('link',{name:'Conhecer a mentoria'}).press('Enter');
    await p.waitForURL(app+'/#formatos');
    await p.getByRole('button',{name:/Simular compra · Mentoria individual/}).waitFor();
    widths.push(width);
   }finally{await c.close()}
  }
  const shopCases=[];
  for(const [entrada,variant,campanha,button,title] of [
   ['institucional','confirmado',{utm_source:'busca',utm_medium:'cpc',utm_campaign:'aditivo',utm_content:'variacao',utm_term:'contabilidade'},'Aprovar teste','Pagamento confirmado no teste'],
   ['ensina','confirmado',{utm_source:'social',utm_medium:'cpc',utm_campaign:'direto'},'Aprovar teste','Pagamento confirmado no teste'],
   ['ensina','confirmado',{},'Aprovar teste','Pagamento confirmado no teste'],
   ['ensina','pendente',{},'Manter pendente','Pagamento pendente'],
   ['ensina','falhou',{},'Simular falha','Pagamento não concluído'],
  ]){
   const c=await context(entrada==='institucional'?375:1440);try {
    const p=await c.newPage();
    const parameters=new URLSearchParams({...campanha,email:'privado@example.test',fbclid:'omitido'});
    if(entrada==='institucional'){
     await p.goto(institutional+'/?'+parameters);
     const link=p.locator('#aditivo-link-mentoria');
     await p.waitForFunction(()=>document.querySelector('#aditivo-link-mentoria').href.includes('utm_campaign='));
     await link.press('Enter');
     await p.waitForURL(url=>url.origin===app&&url.hash==='#formatos');
     assert.equal(new URL(p.url()).searchParams.has('email'),false);
     assert.equal(new URL(p.url()).searchParams.has('fbclid'),false);
    }else await p.goto(app+'/?'+parameters+'#formatos');
    await p.getByRole('button',{name:/Simular compra · Mentoria individual/}).press('Enter');
    await p.waitForURL(new RegExp('localhost:4288/simulador-infinitepay/'));
    const id=p.url().split('/').at(-1);
    assert.ok(id);assert.equal(new URL(p.url()).search,'');
    const data=()=>db.prepare('select * from pedidos where id=?').get(id);
    const conversions=()=>db.prepare('select count(*) n from conversoes where pedido=?').get(id).n;
    assert.equal(data().centavos,15000);assert.equal(conversions(),0);
    if(variant==='confirmado'){
      if(entrada==='institucional')await p.screenshot({path:path.join(captures,'checkout-simulado-375.png')});
      const pre=await c.request.get(app+'/compra/retorno/'+id+'?status=confirmado');
      assert.match(await pre.text(),/Pagamento pendente/);
      assert.equal(conversions(),0);
    }
    await p.getByRole('button',{name:button}).click();
    await p.getByRole('heading',{name:title,exact:true}).waitFor({timeout:12000}).catch(async e=>{console.log({localPath:new URL(p.url()).pathname.split('/').slice(0,3).join('/'),title:await p.title()});throw e});
    const wa=p.locator('[data-whatsapp-teste]');
    if(variant==='confirmado'){
     assert.equal(await wa.count(),1);
     const url=new URL(await wa.getAttribute('href'));
     assert.match(url.searchParams.get('text'),new RegExp(id.slice(0,8)));
     assert.equal(url.searchParams.get('text'),'Olá! Quero marcar minha mentoria. Referência '+id.slice(0,8));
     for(let i=0;i<3;i++){await p.reload();await p.getByRole('heading',{name:title,exact:true}).waitFor()}
     const repeticoes=await Promise.all(Array.from({length:3},()=>c.request.post(
      prov+'/simulador-infinitepay/'+id,{headers:{origin:prov},form:{estado:'confirmado'},maxRedirects:0},
     )));
     for(const resposta of repeticoes)assert.equal(resposta.status(),303);
     assert.equal(conversions(),1);
     if(entrada==='institucional')await p.screenshot({path:path.join(captures,'checkout-confirmado-375.png')});
    }else{
     assert.equal(await wa.count(),0);assert.equal(conversions(),0);assert.deepEqual(JSON.parse(data().origem),{});
    }
    assert.deepEqual(JSON.parse(data().origem),campanha);
    shopCases.push({entrada,variant,estado:data().estado,conversoes:conversions(),origem:Object.keys(campanha)});
   }finally{await c.close()}
  }
  const form=(values)=>new URLSearchParams(values).toString();
  const iniciar=async(values)=>fetch(app+'/compra/iniciar',{method:'POST',redirect:'manual',headers:{origin:app,'content-type':'application/x-www-form-urlencoded'},body:form(values)});
  assert.equal((await iniciar({formato:'99'})).status,400);
  const created=await iniciar({formato:'2',centavos:'1',utm_content:'nome@example.test'});
  assert.equal(created.status,303);
  const fake=created.headers.get('location').split('/').at(-1);
  assert.deepEqual({...db.prepare('select centavos,origem from pedidos where id=?').get(fake)},{centavos:27000,origem:'{}'});
  for(const [merchant,value] of [['outra-conta',27000],['gescomp-ensina-simulacao',1]]){
   db.prepare("INSERT OR REPLACE INTO pagamentos_simulados VALUES(?,?,?,'confirmado')").run(fake,merchant,value);
   assert.match(await (await fetch(app+'/compra/retorno/'+fake)).text(),/Pagamento pendente/);
  }
  assert.equal(db.prepare('select count(*) n from conversoes').get().n,3);
  await fs.writeFile(path.join(captures,'resultado.json'),JSON.stringify({mobileDesktop:widths,checkout:shopCases,origemDaInicialAteRetorno:true,validouPrecoNoServidor:true,retornoForjadoRejeitado:true,contaEValorDivergentesRejeitados:true,cobrancaReal:false,provedor:'simulador local separado por origem',dbDeTeste:'descartável'},null,2)+'\n');
  console.log(JSON.stringify({widths,shopCases}));
 }finally{
  await browser?.close();
  db?.close();
  await Promise.all(processes.map(child=>{
   if(child.exitCode!==null||child.signalCode!==null)return;
   return new Promise(resolve=>{child.once('exit',resolve);child.kill()});
  }));
  for(const suffix of ['','-wal','-shm','-journal']){
   for(let tentativa=0;;tentativa++){
    try{await fs.rm(database+suffix,{force:true});break}
    catch(error){
     if(tentativa===5||!['EBUSY','EPERM'].includes(error.code))throw error;
     await new Promise(resolve=>setTimeout(resolve,200));
    }
   }
  }
  await fs.rmdir(tmp);
 }
})().catch(e=>{console.error(e.stack);process.exitCode=1});
