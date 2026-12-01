const assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs/promises');
const path=require('node:path');
const repo=path.resolve(__dirname,'../..'), root=path.resolve(repo,'../..');
const captures=path.resolve(root,'Projetos/gescomp-ensina/docs/capturas/2026-12-01-mentoria');
const {chromium}=require(path.resolve(root,'../04-Conteudo/08-Motor/node_modules/playwright'));
const app='http://127.0.0.1:4288', institutional='http://127.0.0.1:4289', prov='http://localhost:4288';
(async()=>{
 await fs.mkdir(captures,{recursive:true});
 const tmp=await fs.mkdtemp(path.join(process.env.TEMP,'gescomp-checkout-aditivo-'));
 const database=path.join(tmp,'checkout.sqlite');
 const senha=randomBytes(20).toString('hex');
 const processes=[], logs=[];
 function start(command,args,cwd){
  const child=spawn(command,args,{cwd,windowsHide:true,env:{...process.env,GESCOMP_CHECKOUT_DB:database,GESCOMP_ADMIN_TESTE:senha},stdio:['ignore','pipe','pipe']});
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
  for(const width of [390,768,1440]){
   const c=await context(width);try{
    const p=await c.newPage();await p.goto(institutional+'/');
    const sec=p.locator('.gc-dupla');await sec.getByRole('heading',{name:'Mentoria e Cursos',exact:true}).waitFor();
    await p.evaluate(()=>document.fonts.ready);
    const boxes=await sec.locator('.gc-dupla-card').evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,b:r.bottom}}));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    if(width===390)assert.ok(boxes[1].y>=boxes[0].b);else assert.equal(boxes[0].y,boxes[1].y);
    assert.equal(boxes[0].w,boxes[1].w);
    await sec.screenshot({path:path.join(captures,'institucional-'+width+'.png')});
    const office=sec.getByRole('link',{name:'Ver serviços',exact:true});
    await office.press('Enter');assert.equal(new URL(p.url()).hash,'#servicos');
    await sec.getByRole('link',{name:'Conhecer a mentoria'}).press('Enter');
    await p.waitForURL(app+'/#formatos');
    await p.getByRole('link',{name:'Ver formatos e valores',exact:true}).first().waitFor();
    await p.getByRole('button',{name:/Simular compra · Mentoria individual/}).waitFor();
    if(width!==768){
     await p.goto(app+'/');
     await p.getByRole('heading',{name:'Mentoria contábil na prática'}).waitFor();
     await p.screenshot({path:path.join(captures,'mentoria-'+width+'.png')});
     await p.getByRole('link',{name:'Ver formatos e valores',exact:true}).first().click();
     assert.equal(new URL(p.url()).hash,'#formatos');
    }
    widths.push(width);
   }finally{await c.close()}
  }
  const shopCases=[];
  const confirmados=[];
  const confirmarEmSegundoPlano=async (c,id)=>c.request.post(prov+'/simulador-infinitepay/'+id,{
   headers:{origin:prov},form:{estado:'confirmado'},maxRedirects:0,
  });
  for(const [entrada,variant,campanha,button,title] of [
   ['institucional','confirmado',{utm_source:'busca',utm_medium:'cpc',utm_campaign:'aditivo',utm_content:'variacao',utm_term:'contabilidade'},'Aprovar teste','Pagamento confirmado no teste'],
   ['ensina','confirmado',{utm_source:'social',utm_medium:'cpc',utm_campaign:'direto'},'Aprovar teste','Pagamento confirmado no teste'],
   ['ensina','confirmado',{},'Aprovar teste','Pagamento confirmado no teste'],
   ['ensina','pendente',{},'Manter pendente','Pagamento pendente'],
   ['ensina','falhou',{},'Simular falha','Pagamento não concluído'],
  ]){
   const c=await context(entrada==='institucional'?390:1440);try {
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
    await p.getByLabel('E-mail fictício (.test)',{exact:true}).fill('mentoria@example.test');
    await p.getByRole('button',{name:'Ir para o checkout',exact:true}).press('Enter');
    await p.waitForURL(url=>url.origin===prov&&url.pathname.startsWith('/simulador-infinitepay/'),{timeout:8000,waitUntil:'domcontentloaded'}).catch(async error=>{console.error('Checkout:',new URL(p.url()).pathname.split('/').slice(0,3).join('/'),await p.title());throw error});
    const id=p.url().split('/').at(-1);
    assert.ok(id);assert.equal(new URL(p.url()).search,'');
    const data=()=>db.prepare('select * from pedidos where id=?').get(id);
    const conversions=()=>db.prepare('select count(*) n from conversoes where pedido=?').get(id).n;
    assert.equal(data().centavos,15000);assert.equal(conversions(),0);
    if(variant==='confirmado'){
      if(entrada==='institucional')await p.screenshot({path:path.join(captures,'checkout-simulado-390.png')});
      const pre=await c.request.get(app+'/compra/retorno/'+id+'?status=confirmado');
      assert.match(await pre.text(),/Pagamento pendente/);
      assert.equal(conversions(),0);
    }
    if(variant==='confirmado'&&entrada==='ensina'&&Object.keys(campanha).length){
     await p.close();
     assert.equal((await confirmarEmSegundoPlano(c,id)).status(),303);
     assert.equal(conversions(),1);
     const mensagem=db.prepare('SELECT * FROM emails_teste WHERE pedido=?').get(id);
     assert.equal(mensagem.destinatario,'mentoria@example.test');
     assert.equal(mensagem.formato,'Mentoria individual');
     assert.equal(mensagem.centavos,15000);
     let anon;
     try {
      anon=await context(1440);
      const retorno=await anon.newPage();
      await retorno.goto(app+'/compra/retorno/'+id);
      assert.equal(await retorno.locator('[data-whatsapp-teste]').count(),0);
      await retorno.goto(app+mensagem.caminho);
      await retorno.getByRole('link',{name:'Agendar pelo WhatsApp'}).waitFor();
     } finally { await anon?.close() }
     assert.deepEqual(JSON.parse(data().origem),campanha);
     confirmados.push(id);
     shopCases.push({entrada,variant,conversoes:conversions(),origem:Object.keys(campanha),abaFechada:true});
     continue;
    }
    await p.getByRole('button',{name:button}).click();
    await p.getByRole('heading',{name:title,exact:true}).waitFor({timeout:12000}).catch(async e=>{console.log({localPath:new URL(p.url()).pathname.split('/').slice(0,3).join('/'),title:await p.title()});throw e});
    const wa=p.locator('[data-whatsapp-teste]');
    if(variant==='confirmado'){
     assert.equal(await wa.count(),1);
     const url=new URL(await wa.getAttribute('href'));
     assert.match(url.searchParams.get('text'),new RegExp(id.slice(0,8)));
     assert.equal(url.searchParams.get('text'),'Olá! Quero marcar Mentoria individual. Referência '+id.slice(0,8));
     assert.equal(await p.locator('textarea[required]').count(),0);
     await wa.evaluate(e=>e.addEventListener('click',ev=>ev.preventDefault(),{once:true}));
     await wa.click();
     assert.equal(db.prepare('select count(*) n from horarios_confirmados').get().n,0);
     await p.getByRole('button',{name:'Salvar respostas opcionais'}).click();
     await wa.waitFor();
     for(let i=0;i<3;i++){await p.reload();await p.getByRole('heading',{name:title,exact:true}).waitFor()}
     const repeticoes=await Promise.all(Array.from({length:3},()=>c.request.post(
      prov+'/simulador-infinitepay/'+id,{headers:{origin:prov},form:{estado:'confirmado'},maxRedirects:0},
     )));
     for(const resposta of repeticoes)assert.equal(resposta.status(),303);
     assert.equal(conversions(),1);
     assert.equal(db.prepare('select count(*) n from emails_teste where pedido=?').get(id).n,1);
     confirmados.push(id);
     if(entrada==='institucional')await p.screenshot({path:path.join(captures,'checkout-confirmado-390.png')});
    }else{
     assert.equal(await wa.count(),0);assert.equal(conversions(),0);assert.deepEqual(JSON.parse(data().origem),{});
    }
    assert.deepEqual(JSON.parse(data().origem),campanha);
    shopCases.push({entrada,variant,estado:data().estado,conversoes:conversions(),origem:Object.keys(campanha)});
   }finally{await c.close()}
  }
  const form=(values)=>new URLSearchParams(values).toString();
  const iniciar=async(values)=>fetch(app+'/compra/iniciar',{method:'POST',redirect:'manual',headers:{origin:app,'content-type':'application/x-www-form-urlencoded'},body:form(values)});
  assert.equal((await iniciar({formato:'99'})).status,409);
  const created=await iniciar({formato:'2',visto:'27000',centavos:'1',email:'teste@example.test',utm_content:'nome@example.test'});
  assert.equal(created.status,303);
  const fake=created.headers.get('location').split('/').at(-1);
  assert.deepEqual({...db.prepare('select centavos,origem from pedidos where id=?').get(fake)},{centavos:27000,origem:'{}'});
  for(const [merchant,value] of [['outra-conta',27000],['gescomp-ensina-simulacao',1]]){
   db.prepare("INSERT OR REPLACE INTO pagamentos_simulados VALUES(?,?,?,'confirmado')").run(fake,merchant,value);
   assert.match(await (await fetch(app+'/compra/retorno/'+fake)).text(),/Pagamento pendente/);
  }
  assert.equal(db.prepare('select count(*) n from conversoes').get().n,3);
  const painel=await context(1440);
  try{
   const p=await painel.newPage();
   const headers={origin:app};
   const negada=await painel.request.post(app+'/compra/painel/preco',{headers,form:{formato:'1',centavos:'17500'}});
   assert.equal(negada.status(),403);
   const videoNegado=await painel.request.post(app+'/compra/painel/video-url',{headers,form:{url:'/ausente.mp4'}});
   assert.equal(videoNegado.status(),403);
   const antigo=confirmados[0];
   const recibo=db.prepare('SELECT caminho FROM emails_teste WHERE pedido=?').get(antigo).caminho;
   await p.goto(app+'/compra/painel');
   await p.getByLabel('Senha de teste').fill(senha);
   await p.getByRole('button',{name:'Entrar',exact:true}).click();
   await p.getByRole('heading',{name:'Preços de teste'}).waitFor();
   await p.getByLabel('Mentoria individual em centavos').fill('17500');
   await p.getByRole('button',{name:'Salvar preço'}).first().click();
   await p.getByLabel('Mentoria individual em centavos').waitFor();
   const novaAba=await painel.newPage();
   await novaAba.goto(app+'/#formatos');
   const compra= novaAba.getByRole('button',{name:/Simular compra · Mentoria individual/});
   await compra.waitFor();
   assert.match(await compra.locator('xpath=../..').innerText(),/175/);
   await compra.click();
   await novaAba.getByLabel('E-mail fictício (.test)').fill('novo@example.test');
   await novaAba.getByRole('button',{name:'Ir para o checkout'}).click();
   await novaAba.getByRole('heading',{name:'Checkout simulado'}).waitFor();
   assert.match(await novaAba.locator('main').innerText(),/175,00/);
   assert.equal(db.prepare('SELECT centavos FROM pedidos WHERE id=?').get(antigo).centavos,15000);
   assert.equal(db.prepare('SELECT caminho FROM emails_teste WHERE pedido=?').get(antigo).caminho,recibo);
   await novaAba.goto(app+recibo);
   assert.match(await novaAba.locator('main').innerText(),/150,00/);
   const net=await painel.request.get(app+'/compra/midia');
   assert.equal(net.status(),404);
   const fixture=path.join(tmp,'sintetico.mp4');
   const ffmpeg=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','color=c=blue:s=160x90:d=1',
    '-c:v','mpeg4','-movflags','+faststart',fixture],{windowsHide:true,timeout:9000});
   assert.equal(ffmpeg.status,0);
   await p.getByLabel('Vídeo MP4 ou WebM').setInputFiles(fixture);
   await p.getByRole('button',{name:'Salvar vídeo'}).click();
   await p.getByRole('link',{name:'Prévia do vídeo salvo'}).waitFor();
   const original=await (await painel.request.get(app+'/compra/midia')).body();
   assert.deepEqual(original,await fs.readFile(fixture));
   const paginaHtml=await painel.request.get(app+'/inexistente.mp4',{headers:{accept:'text/html'}});
   assert.match(paginaHtml.headers()['content-type'],/text\/html/);
   await p.getByLabel('URL no próprio ambiente de teste').fill('/inexistente.mp4');
   await p.getByRole('button',{name:'Importar vídeo local'}).click();
   await p.getByRole('heading',{name:'Alteração inválida'}).waitFor();
   assert.deepEqual(await (await painel.request.get(app+'/compra/midia')).body(),original);
   await p.getByRole('link',{name:'Voltar ao painel'}).click();
   await p.getByLabel('Vídeo MP4 ou WebM').setInputFiles({name:'falso.mp4',mimeType:'video/mp4',buffer:Buffer.from('<html>não é vídeo</html>')});
   await p.getByRole('button',{name:'Salvar vídeo'}).click();
   await p.getByRole('heading',{name:'Alteração inválida'}).waitFor();
   assert.deepEqual(await (await painel.request.get(app+'/compra/midia')).body(),original);
   await novaAba.goto(app+'/#formatos');
   const video= novaAba.getByRole('region',{name:'Mentoria contábil na prática'}).locator('video');
   await video.waitFor();
   assert.equal(await video.evaluate(el=>el.autoplay),false);
   await compra.waitFor();
   assert.equal(db.prepare('select count(*) n from horarios_confirmados').get().n,0);
   await p.getByRole('link',{name:'Voltar ao painel'}).click();
   await p.getByLabel('ID do pedido').fill(antigo);
   await p.getByLabel('Horário de teste').fill('2027-01-15T14:30');
   await p.getByRole('button',{name:'Confirmar horário'}).click();
   await p.getByText(/Horários confirmados: 1/).waitFor();
   assert.match(await p.locator('main').innerText(),/Compras confirmadas: 3\. Vendas atribuídas: 2/);
   assert.equal(db.prepare('select count(*) n from emails_teste').get().n,3);
   const expirado=db.prepare('UPDATE recibos_teste SET expira=0 WHERE pedido=?').run(antigo);
   assert.equal(expirado.changes,1);
   assert.equal((await painel.request.get(app+recibo)).status(),404);

  }finally{await painel.close()}
  await fs.writeFile(path.join(captures,'resultado.json'),JSON.stringify({mobileDesktop:widths,checkout:shopCases,origens:'Institucional, Ensina direto e desconhecida',validouPrecoNoServidor:true,retornoForjadoRejeitado:true,contaEValorDivergentesRejeitados:true,cobrancaReal:false,provedor:'simulador local separado por origem',dbDeTeste:'descartável',outboxSimuladaSemDuplicacao:true,reciboExpira:true,perguntasPulaveis:true,cliqueNaoConfirmaHorario:true,precoAtualizadoComHistoricoPreservado:true,videoAnteriorPreservadoComHtmlOuArquivoInvalido:true,edicaoNaoAutorizadaBloqueada:true},null,2)+'\n');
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
  await fs.rm(path.join(tmp,'sintetico.mp4'),{force:true});
  await fs.rmdir(tmp);
 }
})().catch(e=>{console.error(e.stack);process.exitCode=1});
