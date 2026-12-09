// Ensaio local. Execute com node e PGLITE_MODULE apontando para uma instalação de @electric-sql/pglite.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { PGlite } = require(process.env.PGLITE_MODULE || '@electric-sql/pglite')
async function main() {
  const db = new PGlite()
  const migration = path.resolve(__dirname, '../migrations')
  const admin = '11111111-1111-4111-8111-111111111111'
  const aluno = '22222222-2222-4222-8222-222222222222'
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $q$ select nullif(current_setting('app.test_uid', true), '')::uuid $q$;
      insert into auth.users values ('${admin}'), ('${aluno}');`)
    const base = fs.readFileSync(path.join(migration,'20261127110350_gescomp_ensina.sql'),'utf8')
    await db.exec(base.slice(base.indexOf('create table public.perfis'),base.indexOf('create or replace function public.set_atualizado_em')))
    await db.query("insert into public.perfis(id,papel) values ($1,'admin'),($2,'aluno')",[admin,aluno])
    await db.exec(fs.readFileSync(path.join(migration,'20261209220000_politicas_editaveis.sql'),'utf8'))
    const q = async (sql,args=[]) => (await db.query(sql,args)).rows
    const role = async (role, id='') => { await db.exec('reset role; set role '+role); await db.query("select set_config('app.test_uid',$1,false)",[id]) }
    const {PRIVACIDADE: doc} = await import('../../ensina/src/config/textos.ts')
    const atual = () => q("select * from public.politica_publicada('privacidade')")
    const salvar = async (conteudo, rev) => (await q("select public.politica_salvar('privacidade',$1::jsonb,$2) n",[JSON.stringify(conteudo),rev]))[0].n
    const publicar = async rev => (await q("select public.politica_publicar('privacidade',$1,'Revisão editorial') n",[rev]))[0].n
    await role('anon')
    assert.deepEqual(await atual(),[])
    await assert.rejects(q("select public.politica_admin('privacidade')"),/permission denied/i)
    await role('authenticated',aluno)
    await assert.rejects(salvar(doc,0),/Acesso negado/)
    await assert.rejects(publicar(1),/Acesso negado/)
    await assert.rejects(q('select * from public.politicas_rascunhos'),/permission denied/i)
    await role('authenticated',admin)
    await assert.rejects(salvar({},0),/inválido/)
    const rev = await salvar(doc,0)
    assert.deepEqual(await atual(),[])
    const primeira = await publicar(rev)
    assert.equal(await publicar(rev),primeira)
    assert.equal((await atual())[0].conteudo.titulo,doc.titulo)
    const alt = {...doc,titulo:'Documento revisto'}
    const rev2 = await salvar(alt,rev)
    await assert.rejects(salvar(doc,rev),/outra sessão/)
    await assert.rejects(publicar(rev),/outra sessão/)
    assert.equal((await atual())[0].id,primeira)
    await publicar(rev2)
    const h = (await q("select public.politica_admin('privacidade') d"))[0].d.historico
    assert.equal(h.length,2)
    const rev3 = await salvar(h[1].conteudo,rev2)
    await publicar(rev3)
    await assert.rejects(q('delete from public.politicas_versoes where false'),/permission denied/i)
    assert.equal((await q("select public.politica_admin('privacidade') d"))[0].d.historico.length,3)
    await role('anon')
    assert.equal((await atual())[0].conteudo.titulo,doc.titulo)
    assert.deepEqual(await q("select * from public.politica_publicada('privacidade-institucional')"),[])
    console.log('PASS PostgreSQL local: papéis, validação, privacidade dos rascunhos, publicação, repetição, concorrência, histórico, restauração e separação dos documentos.')
  } finally { await db.close() }
}
main().catch(e => { console.error(e.message); process.exitCode=1 })
