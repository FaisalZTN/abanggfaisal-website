import test from 'node:test';
import assert from 'node:assert/strict';
import {database,quizHash,handleQuizAccount,servePreviewBank} from './admin-db.mjs';
import {readFileSync} from 'node:fs';
import {seed} from './admin-content.mjs';

test('Decap preview: editor saves, owner reviews, publish permission checked again',async()=>{
 const {sql,db}=database();
 for(const file of ['0004_admin_preview_activity','0005_admin_preview_release','0006_admin_preview_finalize'])
   sql.exec(readFileSync('migrations/study-accounts/'+file+'.sql','utf8'));
 seed(sql);
 const origin='https://test.invalid', path='/api/study-account/admin-preview';
 const env={ADMIN_PREVIEW_ENABLED:'1',ADMIN_PREVIEW_ORIGIN:origin,ADMIN_PREVIEW_DB:db,
 ADMIN_PREVIEW_GOOGLE_CLIENT_ID:'fixture',ADMIN_PREVIEW_GOOGLE_CLIENT_SECRET:'fixture',
 ADMIN_PREVIEW_OWNER:'owner@gmail.com',ASSETS:{fetch:req=>new Response(readFileSync('public'+new URL(req.url).pathname))}};
 for(const role of ['owner','member']){
   const hash=await quizHash(role+'@gmail.com');
   sql.prepare('INSERT INTO quiz_login(token_hash,user_id,expires,admin_email_hash) VALUES(?,?,?,?)')
    .run(await quizHash(role.repeat(16)),role,Date.now()+60000,hash);
   if(role==='member')sql.prepare('INSERT INTO study_admin_access VALUES(?,?,?)').run(hash,role+'@gmail.com','{"cbt":["edit"]}');
 }
 async function send(role,route,data){
   const url=new URL(path+route,origin);
   return handleQuizAccount(new Request(url,{method:data?'POST':'GET',body:JSON.stringify(data),
    headers:{Origin:origin,'Content-Type':'application/json',Cookie:'__Host-study-session='+role.repeat(16)}}),env,url);
 }
 const file='faisal-site/public/ksi-bedah-questions.json';
 const decap=(action,params)=>send('member','/decap',{action,params});
 const entry=await (await decap('getEntry',{path:file})).json();
 const data=JSON.parse(entry.data);
 const bankUrl=new URL('/ksi-bedah-questions.json',origin);
 async function publicQuestion(){
   const response=await servePreviewBank(new Request(bankUrl),env,bankUrl);
   return (await response.json()).questions.find(question=>question.id===data.questions[0].id);
 }
 const original=(await publicQuestion()).question;
 data.questions[0].question='Contoh uji';
 const save=()=>decap('persistEntry',{dataFiles:[{path:file,raw:JSON.stringify(data)}]});
 assert.equal((await save()).status,200);
 assert.equal((await save()).status,409);
 assert.equal((await publicQuestion()).question,original);
 assert.equal((await send('owner','/release',{id:'recipes:blefaritis',revision:1})).status,422);
 const drafts=await (await send('owner','/pending')).json();
 const change=drafts.find(x=>x.title==='Contoh uji');
 assert.ok(change.canPublish);
 assert.equal((await send('member','/release',change)).status,403);
 const response=await send('owner','/release',change);
 assert.equal(response.status,200);
 const job=await response.json();
 assert.equal(job.state,'deployed');
 assert.equal((await publicQuestion()).question,'Contoh uji');
 assert.equal((await (await send('member','/release?id='+job.id)).json()).state,'deployed');
 assert.equal((await send('owner','/release',change)).status,409);
 const {published}=sql.prepare('SELECT published FROM study_admin_items WHERE id=?').get(change.id);
 assert.equal(JSON.parse(published).title,'Contoh uji');
 assert.deepEqual(await (await send('member','/pending')).json(),[]);
 const log=await (await send('member','/activity')).json();
 assert.deepEqual(log.map(r=>[r.actor,r.action]),[['Pemilik','publish'],['member','edit']]);
});

test('Guest refreshes published questions at the same URL and retains the latest offline copy', async () => {
  const source = readFileSync('public/metpen-quiz.js','utf8');
  const url = '/demo-questions.123456789abc.json';
  const storage = new Map();
  const localStorage = {
    getItem: key => storage.get(key), setItem: (key,value) => storage.set(key,value),
    get length() { return storage.size; }, key: i => [...storage.keys()][i],
    removeItem: key => storage.delete(key)
  };
  let title = 'Before';
  const fetch = async () => {
    if (!title) throw new TypeError('offline');
    return Response.json({questions:[{question:title}]});
  };
  const read = Function('fetch','localStorage','previewId','cbtApi','accountMode',
    source.slice(source.indexOf('async function readBank('), source.indexOf('const setupForm =')) + 'return readBank;'
  )(fetch,localStorage,null,'/api/cbt','local');
  assert.equal((await read(url)).questions[0].question,'Before');
  title = 'Published';
  assert.equal((await read(url)).questions[0].question,'Published');
  title = null;
  assert.equal((await read(url)).questions[0].question,'Published');
  await assert.rejects(read('/another.json'), /offline/);
});
