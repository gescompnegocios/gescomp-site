const rq=require('node:module').createRequire(require('node:path').join(process.env.TEMP,'gescomp-pglite-verificacao','launcher.cjs')); const {PGlite}=rq('@electric-sql/pglite');const {btree_gist}=rq('@electric-sql/pglite/contrib/btree_gist');const {readFileSync,readdirSync}=require('fs');const {join}=require('path');const assert=require('node:assert/strict');
(async()=>{const db=new PGlite({extensions:{btree_gist}});try{
await db.exec(readFileSync('F:/backup meu-m\u00e3e/Trabalhos_Rafa_Dev/GESCOMP/05-ensina/02-arquitetura/sql/testes/00_stubs_supabase.sql','utf8'));
await db.exec('alter table auth.users add column if not exists raw_app_meta_data jsonb; alter table auth.users add column if not exists email text; alter table storage.objects add column if not exists owner uuid; alter table storage.objects add column if not exists owner_id text;');
for(const path of readdirSync('supabase/migrations').filter(x=>x.endsWith('.sql')).sort()) await db.exec(readFileSync(join('supabase/migrations',path),'utf8'));
const uid='49d77020-caba-4e07-b47d-b5c52ba50001',other='49d77020-caba-4e07-b47d-b5c52ba50002', clean='49d77020-caba-4e07-b47d-b5c52ba50003', review='49d77020-caba-4e07-b47d-b5c52ba50004';
const email=id=>id.substring(32)+'@example.test';
for(const item of [uid,other,clean,review]){await db.query('insert into auth.users(id,email) values($1,$2)',[item,email(item)]);await db.query("insert into public.perfis(id,nome,email) values($1,'Pessoa de teste',$2) on conflict (id) do nothing",[item,email(item)]);await db.query("insert into public.alunos(id,nome,email,whatsapp) values($1,'Pessoa de teste',$2,'5579900000020')",[item,email(item)]);}
const one=async(q,args=[])=>Object.values((await db.query(q,args)).rows[0])[0];
const bloqueio=()=>one('select public.excluir_conta_aluno($1,$2)',[uid,email(uid)]);
const c=await one("insert into public.contratacoes(aluno_id,encontros_total,valor) values($1,1,100) returning id",[uid]);
assert.equal(await bloqueio(),'creditos');assert.equal(await one('select count(*)::int from public.exclusoes_conta_pendentes'),0);
const e=await one("insert into public.encontros(contratacao_id,aluno_id,inicio,fim) values($1,$2,now()+interval '2 days',now()+interval '2 days 1 hour') returning id",[c,uid]);
assert.equal(await bloqueio(),'creditos');
const cancel=async(u)=>{await db.query("select set_config('request.jwt.claim.sub',$1,false)",[u]);await db.exec('set role authenticated');try{return await one('select public.cancelar_encontro_aluno($1)',[e]);}finally{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub','',false)");}};
assert.equal(await cancel(other),false);assert.equal(await cancel(uid),true);assert.equal(await cancel(uid),false);
assert.equal(await one('select status from public.encontros where id=$1',[e]),'cancelado');
assert.equal(await one("select encontros_total-(select count(*) from public.encontros where contratacao_id=$1 and status in ('agendado','realizado','falta')) from public.contratacoes where id=$1",[c]),1);
assert.equal(await bloqueio(),'creditos');assert.equal(await one('select count(*)::int from auth.users where id=$1',[uid]),1);
await db.query("insert into public.contratacoes(aluno_id,encontros_total,valor,status) values($1,1,100,'cancelada')",[review]);
assert.equal(await one('select public.excluir_conta_aluno($1,$2)',[review,email(review)]),'em_analise');
assert.equal(await one('select public.excluir_conta_aluno($1,$2)',[review,email(review)]),'em_analise');
assert.equal(await one('select count(*)::int from public.exclusoes_conta_pendentes'),1);
assert.equal(await one("select public.excluir_conta_aluno($1,'outro@example.test')",[clean]),'recusada');
assert.equal(await one('select public.excluir_conta_aluno($1,$2)',[clean,email(clean)]),'excluida');
for(const table of ['auth.users','public.perfis','public.alunos'])assert.equal(await one('select count(*)::int from '+table+' where id=$1',[clean]),0);
assert.equal(await one("select has_function_privilege('authenticated','public.excluir_conta_aluno(uuid,text)','EXECUTE')"),false);
console.log('PASS SQL: saldo livre e agendado bloqueiam; outro aluno e repeticao recusados; devolve um credito; preservacao financeira; exclusao atomica; permissoes');
}finally{await db.close()}})().catch(e=>{console.error(e.message,e.code,e.detail,e.where);process.exitCode=1});
