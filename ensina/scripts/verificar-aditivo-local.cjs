const assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs/promises');
const path=require('node:path');
const repo=path.resolve(__dirname,'../..'), root=path.resolve(repo,'../..');
const captures=path.resolve(root,'Projetos/gescomp-ensina/docs/capturas/2026-12-01-quiz-restaurado');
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
  async function quiz(p,{tema,formato=1,preFormato=false}={}){
   const botao=tema?p.getByRole('button',{name:tema,exact:true}):preFormato?p.locator('#formatos').getByRole('button',{name:/Treinamento específico/}):p.getByRole('button',{name:'Quero minha mentoria',exact:true}).first();
   await botao.press('Enter');
   const dlg=p.getByRole('dialog');
   await dlg.getByRole('heading',{name:'Qual é o seu momento hoje?'}).waitFor();
   assert.equal(await dlg.getByRole('button',{name:'Continuar',exact:true}).count(),0);
   await dlg.getByRole('button',{name:'Estudante de Ciências Contábeis'}).press('Enter');
   if(!tema){
    await dlg.getByRole('heading',{name:'Qual tema você quer trabalhar?'}).waitFor();
    await dlg.getByRole('button',{name:/Módulo 02: MEI na prática/}).click();
   }
   if(!preFormato){
    await dlg.getByRole('heading',{name:'Quantos encontros você quer?'}).waitFor();
    await dlg.getByRole('button',{name:new RegExp('^'+formato+' encontros?,')}).click();
   }
   await dlg.getByRole('heading',{name:'Para onde enviamos seu acesso?'}).waitFor();
   await dlg.getByRole('button',{name:'Voltar',exact:true}).click();
   assert.equal(await dlg.getByRole('button',{name:new RegExp('^'+formato+' encontros?,')}).getAttribute('aria-pressed'),'true');
   if(tema){
    await dlg.getByRole('button',{name:'Voltar',exact:true}).click();
    assert.equal(await dlg.getByRole('button',{name:/Módulo 02: MEI na prática/}).getAttribute('aria-pressed'),'true');
   }
   await dlg.getByRole('button',{name:'Continuar',exact:true}).click();
   await dlg.getByRole('heading',{name:'Para onde enviamos seu acesso?'}).waitFor();
   return dlg;
  }
  async function revisar(dlg,email){
   await dlg.getByLabel('Nome completo',{exact:true}).fill('Pessoa Teste');
   await dlg.getByLabel('E-mail',{exact:true}).fill(email);
   await dlg.getByLabel('WhatsApp',{exact:true}).fill('(11) 90000-0000');
   await dlg.getByRole('button',{name:'Revisar pedido'}).click();
   await dlg.getByRole('heading',{name:'Confira seu pedido, Pessoa.'}).waitFor();
  }
  async function iniciar(p,email){
   const dlg=await quiz(p);
   await revisar(dlg,email);
   await dlg.getByRole('button',{name:'Ir para o pagamento'}).click();
   await p.waitForURL(url=>url.origin===prov&&url.pathname.startsWith('/simulador-infinitepay/'),{timeout:10000});
   return new URL(p.url()).pathname.split('/').at(-1);
  }

  const senhaAluno=randomBytes(16).toString('hex');
  const p=await browser.newPage();
  await p.route('**/*',r=>[app,institutional,prov].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
  await p.goto(app+'/compra/painel');
  await p.getByLabel('Senha de teste').fill(senha);
  await p.getByRole('button',{name:'Entrar',exact:true}).click();
  const fixture=path.join(tmp,'sintetico.mp4');
  const video=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=0x005763:s=180x320:d=2','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',fixture],{windowsHide:true,timeout:12000});
  assert.equal(video.status,0);
  await p.getByLabel('Vídeo MP4 ou WebM').setInputFiles(fixture);
  await p.locator('form[action="/compra/painel/video"] button').click();
  await p.getByRole('link',{name:'Prévia do vídeo salvo'}).waitFor();
  assert.deepEqual(Buffer.from(await (await p.request.get(app+'/compra/midia')).body()),await fs.readFile(fixture));
  assert.equal((await p.request.get(app+'/compra/midia',{headers:{Range:'bytes=0-15'}})).status(),206);

  for(const width of [390,768,1440]){
   const c=await context(width);
   try{
    const p=await c.newPage();await p.goto(institutional+'/?utm_source=institucional#ensina');
    const sec=p.locator('.gc-dupla');
    await sec.getByRole('heading',{name:'Mentoria e Cursos',exact:true}).waitFor();
    await sec.getByRole('link',{name:'Ver serviços',exact:true}).press('Enter');
    assert.equal(new URL(p.url()).hash,'#servicos');
    await sec.getByRole('link',{name:'Conhecer a mentoria'}).press('Enter');
    await p.waitForURL(u=>u.origin===app&&u.hash==='#formatos');
    assert.equal(new URL(p.url()).searchParams.get('utm_source'),'institucional');
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
    await p.locator('video').waitFor();
    const player = p.locator('video');
    await player.evaluate(async video => { video.muted = true; await video.play() });
    await p.waitForFunction(()=>document.querySelector('video').currentTime > 0.25);
    await player.evaluate(video=>video.pause());
    const proporcao=await p.locator('.mentoria-video').evaluate(el=>el.clientWidth/el.clientHeight);
    assert.ok(Math.abs(proporcao-9/16)<.015);
    await p.evaluate(()=>window.scrollTo(0,0));
    await p.screenshot({path:path.join(captures,'vsl-'+width+'.png')});
    await p.getByRole('button',{name:'Quero minha mentoria',exact:true}).first().press('Enter');
    const dialog=p.getByRole('dialog');
    await dialog.waitFor();
    const caixa=await dialog.boundingBox();
    if(width===390){assert.equal(caixa.width,width);assert.ok(caixa.y+caixa.height>=899)}
    else assert.ok(Math.abs(caixa.x+caixa.width/2-width/2)<2);
    await p.screenshot({path:path.join(captures,'quiz-passo1-'+width+'.png')});
    await p.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    const dlg=await quiz(p,{tema:'MEI na prática'});
    await dlg.getByRole('button',{name:'Revisar pedido'}).click();
    assert.equal(await dlg.getByRole('alert').count(),3);
    assert.equal(await dlg.getByLabel('Nome completo').evaluate(e=>document.activeElement===e),true);
    await revisar(dlg,'aluno@example.test');
    await p.screenshot({path:path.join(captures,'quiz-resumo-'+width+'.png')});
    await dlg.getByRole('button',{name:'Voltar',exact:true}).click();
    assert.equal(await dlg.getByLabel('E-mail',{exact:true}).inputValue(),'aluno@example.test');
    await dlg.getByRole('button',{name:'Fechar questionário'}).click();
    await dialog.waitFor({state:'hidden'});
    await quiz(p,{formato:2,preFormato:true});
    widths.push(width);
   }finally{await c.close()}
  }
  const telefoneCurto=await browser.newContext({viewport:{width:390,height:540}});
  try{
   await telefoneCurto.route('**/*',r=>new URL(r.request().url()).origin===app?r.continue():r.abort());
   const paginaCurta=await telefoneCurto.newPage();
   await paginaCurta.goto(app+'/');
   await paginaCurta.getByRole('button',{name:'Quero minha mentoria',exact:true}).first().click();
   const folha=paginaCurta.getByRole('dialog');
   const selecao=await folha.getByRole('button',{name:'Estudante de Ciências Contábeis'}).evaluate(e=>{
    e.click();
    return [e.getAttribute('aria-pressed'),document.querySelector('.q-row span').textContent];
   });
   assert.deepEqual(selecao,['false','Pergunta 1 de 3']);
   await folha.getByRole('heading',{name:'Qual tema você quer trabalhar?'}).waitFor();
   const ultimo=folha.getByRole('button',{name:'Ainda não sei, quero ajuda para escolher'});
   await ultimo.scrollIntoViewIfNeeded();
   assert.ok(await folha.locator('.q-body').evaluate(el=>el.scrollTop>0));
   await paginaCurta.keyboard.press('Escape');
   await folha.waitFor({state:'hidden'});
  }finally{await telefoneCurto.close()}
  const consulta=(t,id)=>db.prepare('SELECT COUNT(*) AS n FROM '+t+' WHERE pedido=?').get(id).n;
  const convite=id=>db.prepare('SELECT caminho FROM emails_de_acesso_teste WHERE pedido=?').get(id)?.caminho;
  const compra=(id)=>db.prepare('SELECT * FROM pedidos WHERE id=?').get(id);
  const c=await context(390);
  const iniciarVia=async(email,query='')=>{const aba=await c.newPage();await aba.goto(app+'/'+query);return {aba,id:await iniciar(aba,email)}};
  const {aba:primeira,id}=await iniciarVia('aluno@example.test','?utm_source=anuncio&utm_campaign=teste');
  const resp=(aba,ident,estado)=>aba.request.post(prov+'/simulador-infinitepay/'+ident,{form:{estado},headers:{Origin:prov},maxRedirects:0});
  await primeira.close();
  const aluno=await c.newPage();
  await aluno.goto(app+'/compra/retorno/'+id+'?pago=1');
  await aluno.getByRole('heading',{name:'Aguardando confirmação do pagamento'}).waitFor();
  assert.equal(convite(id),undefined);
  for (const [titular,valor] of [['outra-loja',15000],['gescomp-ensina-simulacao',12345]]) {
   db.prepare('INSERT INTO pagamentos_simulados VALUES(?,?,?,?)').run(id,titular,valor,'pendente');
   assert.equal((await resp(aluno,id,'confirmado')).status(),303);
   await aluno.reload();
   assert.equal(convite(id),undefined);
   db.prepare('DELETE FROM pagamentos_simulados WHERE id=?').run(id);
  }
  for(let i=0;i<2;i++)assert.equal((await resp(aluno,id,'confirmado')).status(),303);
  assert.equal(consulta('conversoes',id),1);
  assert.equal(consulta('emails_teste',id),1);
  assert.equal(db.prepare('SELECT login FROM emails_de_acesso_teste WHERE pedido=?').get(id).login,'/compra/entrar');
  assert.deepEqual(JSON.parse(compra(id).origem),{utm_source:'anuncio',utm_campaign:'teste'});
  await aluno.reload();
  await aluno.getByRole('heading',{name:/Pagamento confirmado. Confira seu e-mail/}).waitFor();
  assert.equal(await aluno.getByRole('link',{name:/Agendar/}).count(),0);
  assert.equal((await aluno.request.get(app+'/compra/agendar/'+id)).status(),403);
  const primeiroConvite=convite(id);
  await aluno.goto(app+primeiroConvite);
  await aluno.getByLabel('Nome de teste').fill('Aluna Teste');
  await aluno.getByLabel('Senha de teste').fill(senhaAluno);
  await aluno.getByLabel('Aceito as regras de teste').check();
  await aluno.getByLabel('Aceito o uso de dados fictícios').check();
  await aluno.getByRole('button',{name:'Criar conta',exact:true}).click();
  await aluno.waitForURL(u=>u.pathname.startsWith('/compra/agendar/'),{timeout:9000}).catch(e=>{console.error('Cadastro:',aluno.url().includes('/compra/recibo/')?'permaneceu no cadastro':'outra rota',String(e).split('\n')[0]);throw new Error('Cadastro não redirecionou')});
  await aluno.getByRole('link',{name:'Agendar com a Gabriela'}).click();
  await aluno.getByRole('heading',{name:'WhatsApp simulado'}).waitFor();
  assert.equal(consulta('horarios_confirmados',id),0);
  assert.equal((await aluno.request.get(app+primeiroConvite)).status(),404);
  await p.locator('form[action="/compra/painel/horario"] input[name=pedido]').fill(id);
  await p.locator('form[action="/compra/painel/horario"] input[name=horario]').fill('2027-01-15T10:00');
  await p.locator('form[action="/compra/painel/horario"] button').click();
  assert.equal(consulta('horarios_confirmados',id),1);
  const preco=p.locator('form[action="/compra/painel/preco"]').first();
  await preco.locator('input[name=centavos]').fill('17300');
  await preco.getByRole('button').click();
  assert.equal(db.prepare('SELECT centavos FROM catalogo WHERE encontros=1').get().centavos,17300);
  assert.equal(compra(id).centavos,15000);
  const {aba:outra,id:outro}=await iniciarVia('aluno@example.test');
  assert.equal(compra(outro).centavos,17300);
  assert.deepEqual(JSON.parse(compra(outro).origem),{});
  await resp(outra,outro,'confirmado');
  await outra.goto(app+convite(outro));
  await outra.getByRole('link',{name:'Já tenho conta'}).click();
  await outra.getByLabel(/E-mail fictício/).fill('outro@example.test');
  await outra.getByLabel('Senha de teste').fill(senhaAluno);
  await outra.getByRole('button',{name:'Entrar',exact:true}).click();
  await outra.getByRole('heading',{name:'Acesso não confirmado'}).waitFor();
  await outra.getByLabel(/E-mail fictício/).fill('aluno@example.test');
  await outra.getByLabel('Senha de teste').fill(senhaAluno);
  await outra.getByRole('button',{name:'Entrar',exact:true}).click();
  await outra.getByRole('link',{name:'Agendar com a Gabriela'}).waitFor();
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM alunos_teste').get().n,1);
  for(const estado of ['pendente','falhou']){
   const {aba,id}=await iniciarVia('teste@example.test');
   await resp(aba,id,estado);
   await aba.goto(app+'/compra/retorno/'+id);
   await aba.getByRole('heading',{name:estado==='pendente'?'Aguardando confirmação do pagamento':'Pagamento não concluído'}).waitFor();
   assert.equal(convite(id),undefined);
   assert.equal(consulta('conversoes',id),0);
   await aba.close();
  }
  const daHome=await c.newPage();
  await daHome.goto(institutional+'/?utm_source=institucional&utm_campaign=mentoria#ensina');
  await daHome.locator('.gc-dupla').getByRole('link',{name:'Conhecer a mentoria'}).click();
  const pedidoHome=await iniciar(daHome,'home@example.test');
  assert.deepEqual(JSON.parse(compra(pedidoHome).origem),{utm_source:'institucional',utm_campaign:'mentoria'});
  const exp=await iniciarVia('prazo@example.test');
  await resp(exp.aba,exp.id,'confirmado');
  db.prepare('UPDATE recibos_teste SET expira=0 WHERE pedido=?').run(exp.id);
  assert.equal((await exp.aba.request.get(app+convite(exp.id))).status(),404);
  await c.close();
  const resultado={widths,homePreservada:true,formatoPreSelecionado:true,temaPreSelecionado:true,video9x16:true,checkoutSimulado:true,confirmacaoComAbaFechada:true,retornoForjadoSemAcesso:true,conviteUnico:true,expiradoEReutilizadoBloqueados:true,loginExistenteSemDuplicar:true,horarioSeparadoDoContato:true,precoCongelado:true,utmDireta:true,utmInstitucional:true,origemDesconhecida:true};
  await fs.writeFile(path.join(captures,'resultado.json'),JSON.stringify(resultado,null,2)+'\n');
  console.log(JSON.stringify(resultado));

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
