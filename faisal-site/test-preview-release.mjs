import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {database,quizHash,handleQuizAccount,servePreviewBank,servePreviewRecipe,previewRenderRecipe} from './admin-db.mjs';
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
 const mediaList=async role=>(await send(role,'/decap',{action:'getMedia',params:{mediaFolder:'faisal-site/public/uploads'}})).json();
 assert.deepEqual(await mediaList('member'),[]);
 const [image]=await mediaList('owner');
 assert.equal(image.encoding,'base64');
 assert.equal(image.name,'ringkaspaham-logo.webp');
 assert.deepEqual(Buffer.from(image.content,image.encoding),readFileSync('public/uploads/'+image.name));
 const file='faisal-site/public/ksi-bedah-questions.json';
 const decap=(action,params)=>send('member','/decap',{action,params});
 const entry=await (await decap('getEntry',{path:file})).json();
 const data=JSON.parse(entry.data);
 const bankUrl=new URL('/ksi-bedah-questions.json',origin);
 async function publicBank(){
   const response=await servePreviewBank(new Request(bankUrl),env,bankUrl);
   return response.json();
 }
 async function publicQuestion(){
   return (await publicBank()).questions.find(question=>question.id===data.questions[0].id);
 }
 const originalVersion=(await publicBank()).version;
 assert.match(originalVersion, /^[a-f0-9]{64}$/);
 const original=(await publicQuestion()).question;
 data.questions[0].topic='';
 data.questions[0].question='Contoh uji';
 const save=()=>decap('persistEntry',{dataFiles:[{path:file,raw:JSON.stringify(data)}]});
 assert.equal((await save()).status,200);
 assert.equal((await save()).status,409);
 assert.equal((await publicQuestion()).question,original);
 assert.equal((await publicBank()).version,originalVersion);
 assert.equal((await send('owner','/release',{id:'recipes:blefaritis',revision:1})).status,422);
 const drafts=await (await send('owner','/pending')).json();
 assert.deepEqual(await (await send('owner','/pending?count=1')).json(), {count:drafts.length});
 const editorDrafts=await (await send('member','/pending')).json();
 assert.deepEqual(await (await send('member','/pending?count=1')).json(), {count:editorDrafts.length});
 const change=drafts.find(x=>x.title==='Contoh uji');
 assert.ok(change.canPublish);
 assert.equal((await send('member','/release',change)).status,403);
 const response=await send('owner','/release',change);
 assert.equal(response.status,200);
 const job=await response.json();
 assert.equal(job.state,'deployed');
 assert.equal((await publicQuestion()).question,'Contoh uji');
 assert.notEqual((await publicBank()).version,originalVersion);
 assert.equal((await publicQuestion()).topic,'');
 assert.equal((await (await send('member','/release?id='+job.id)).json()).state,'deployed');
 assert.equal((await send('owner','/release',change)).status,409);
 const {published}=sql.prepare('SELECT published FROM study_admin_items WHERE id=?').get(change.id);
 assert.equal(JSON.parse(published).title,'Contoh uji');
 assert.deepEqual(await (await send('member','/pending')).json(),[]);
 const log=await (await send('member','/activity')).json();
 assert.deepEqual(log.map(r=>[r.actor,r.action]),[['Pemilik','publish'],['Anggota','edit']]);
 const recipeFile='faisal-site/content/study-prescriptions/glaukoma.json';
 const ownerDecap=(action,params)=>send('owner','/decap',{action,params});
 for(const archived of [true,false]){
   const entry=JSON.parse((await (await ownerDecap('getEntry',{path:recipeFile})).json()).data);
   entry.archived=archived;
   assert.equal((await ownerDecap('persistEntry',{entry:{path:recipeFile,raw:JSON.stringify(entry)}})).status,200);
   const draft=(await (await send('owner','/pending')).json()).find(d=>d.id==='recipes:glaukoma');
   assert.equal((await send('owner','/release',draft)).status,200);
   if(archived){
     const url=new URL('/ruang-belajar/resep/glaukoma/',origin);
     assert.equal((await servePreviewRecipe(new Request(url),env,url)).status,404);
   }
   assert.equal(!!(await (await send('owner','/catalog')).json()).recipes.find(r=>r.id==='glaukoma').archived,archived);
 }
 const editBank=async (mutate)=>{
   const value=JSON.parse((await (await decap('getEntry',{path:file})).json()).data);
   mutate(value.questions);
   return decap('persistEntry',{entry:{path:file,raw:JSON.stringify(value)}});
 };
 const add=qs=>qs.push({id:2001,question:'Soal uji',options:['A','B'],correct:0,explanation:'Uji'});
 assert.equal((await editBank(add)).status,403);
 const grant=cbt=>send('owner','',{email:'member@gmail.com',permissions:{cbt}});
 await grant(['add']);
 assert.ok((await editBank(add)).ok);
 const [newDraft]=await (await send('member','/pending')).json();
 assert.equal(newDraft.data.id,2001);
 assert.ok((await send('owner','/release',newDraft)).ok);
 assert.equal((await editBank(qs=>qs.pop())).status,403);
 await grant(['delete']);
 assert.ok((await editBank(qs=>qs.pop())).ok);
 const [removed]=await (await send('member','/pending')).json();
 assert.equal(removed.data.removed,true);
 assert.ok((await send('member','/discard',removed)).ok);
 assert.ok((await editBank(qs=>qs.pop())).ok);
 const [again]=await (await send('member','/pending')).json();
 assert.equal((await send('owner','/release',again)).status,200);

 // Removing a middle MCQ must not renumber IDs or alter short answers.
 await grant(['add','edit','delete']);
 const mixed='faisal-site/public/ksi-ub-2022-questions.json';
 const readMixed=async()=>JSON.parse((await (await decap('getEntry',{path:mixed})).json()).data);
 const legacyUrl=new URL('/ksi-ub-2022-questions.json',origin);
 const legacy=()=>servePreviewBank(new Request(legacyUrl),env,legacyUrl);
 const beforeArchive=await (await legacy()).json();
 assert.match(beforeArchive.version, /^[a-f0-9]{64}$/);
 for(const [lifecycle,revision] of [['archive',0],['restore',1]]){
   const id='bank:ksi-ub-2022';
   assert.equal((await send('member','/bank',{id,lifecycle,revision})).status,200);
   assert.equal((await send('owner','/release',{id,revision:revision+1})).status,200);
   assert.equal((await legacy()).status,lifecycle==='archive'?404:200);
 }
 assert.deepEqual(await (await legacy()).json(),beforeArchive);
 const mixedData=await readMixed();
 assert.ok(mixedData.recall.length);
 const recall=structuredClone(mixedData.recall);
 mixedData.questions.splice(1,1);
 add(mixedData.questions);
 const saved=await decap('persistEntry',{entry:{path:mixed,raw:JSON.stringify(mixedData)}});
 assert.equal(saved.status,200);
 const reopened=await readMixed();
 assert.deepEqual(reopened.recall,recall);
 assert.deepEqual(reopened.questions.map(q=>q.id),mixedData.questions.map(q=>q.id));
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

test('Collection grants allow lecture drafts but block direct publication and profile reads', async () => {
 const {db,sql}=database();
 for(const file of ['0004_admin_preview_activity','0005_admin_preview_release','0006_admin_preview_finalize'])
   sql.exec(readFileSync('migrations/study-accounts/'+file+'.sql','utf8'));
 const origin='https://test.invalid', path='/api/study-account/admin-preview';
 const env={ADMIN_PREVIEW_ENABLED:'1',ADMIN_PREVIEW_ORIGIN:origin,ADMIN_PREVIEW_DB:db,
 ADMIN_PREVIEW_GOOGLE_CLIENT_ID:'fixture',ADMIN_PREVIEW_GOOGLE_CLIENT_SECRET:'fixture',
 ADMIN_PREVIEW_OWNER:'owner@gmail.com',ASSETS:{fetch:req=>new Response(readFileSync('public'+new URL(req.url).pathname))}};
 for(const role of ['owner','member']){
   sql.prepare('INSERT INTO quiz_login(token_hash,user_id,expires,admin_email_hash) VALUES(?,?,?,?)')
    .run(await quizHash(role.repeat(16)),role,Date.now()+60000,await quizHash(role+'@gmail.com'));
 }
 function send(role,route,data){
   const url=new URL(path+route,origin);
   return handleQuizAccount(new Request(url,{method:data?'POST':'GET',body:JSON.stringify(data),
    headers:{Origin:origin,'Content-Type':'application/json',Cookie:'__Host-study-session='+role.repeat(16)}}),env,url);
 }
 const grant=permissions=>send('owner','',{email:'member@gmail.com',permissions});
 assert.ok((await grant({study_lectures:['add']})).ok);
 const config=await (await send('member','/config.yml')).text();
 assert.match(config,/name: study_lectures/);
 assert.doesNotMatch(config,/name: settings/);
 const decap=(action,params)=>send('member','/decap',{action,params});
 assert.equal((await decap('getEntry',{path:'faisal-site/content/profile.json'})).status,403);
 const file='faisal-site/content/study-lectures/demo.json';
 const entry={path:file,raw:JSON.stringify({id:'demo',title:'Uji'})};
 assert.ok((await decap('persistEntry',{entry})).ok);
 const [draft]=await (await send('member','/pending')).json();
 assert.equal(draft.canPublish,false);
 assert.equal((await send('member','/release',draft)).status,403);
 assert.equal((await decap('deleteFile',{path:file})).status,403);
 await grant({study_lectures:['publish']});
 assert.equal((await send('member','/release',draft)).status,503);
 const ownerConfig=await (await send('owner','/config.yml')).text();
 assert.equal(ownerConfig.match(/^  - name:/gm).length,13);
 for (const section of ownerConfig.split(/^  - name: /m)) {
   assert.ok((section.match(/^    delete:/gm) ?? []).length <= 1, section.split('\n')[0]);
 }
 env.ADMIN_COLLECTION_HOOK='data:text/plain,ok';
 const queued=await send('member','/release',draft);
 assert.equal(queued.status,202);
 assert.deepEqual(await queued.json(),{state:'queued'});
 assert.equal((await send('member','/release',draft)).status,202);
 const submissions=sql.prepare("SELECT COUNT(*) AS total FROM admin_events WHERE action='queued'").get();
 assert.equal(submissions.total,1);
 const exportUrl=new URL(path+'/collection-build',origin);
 assert.equal((await handleQuizAccount(new Request(exportUrl),env,exportUrl)).status,403);
 const headers={Authorization:'Bearer '+await quizHash(env.ADMIN_COLLECTION_HOOK)};
 const [change]=await (await handleQuizAccount(new Request(exportUrl,{headers}),env,exportUrl)).json();
 assert.equal(change.path,file);
 assert.equal(JSON.parse(change.snapshot).status,'published');
 assert.ok(change.started);
 const report=auth=>handleQuizAccount(new Request(exportUrl,{method:'POST',headers:auth,
   body:JSON.stringify({reason:'Data tidak valid.',attempts:[{path:file,started:change.started,queued:change.queued}]})
 }),env,exportUrl);
 const pending=async()=> (await (await send('member','/pending')).json())[0];
 assert.equal((await report({})).status,403);
 assert.equal((await report(headers)).status,200);
 assert.equal((await pending()).retryReason,'Data tidak valid.');
 assert.equal((await send('member','/release',draft)).status,202);
 assert.ok(sql.prepare('SELECT started FROM admin_builds WHERE path=?').get(file).started>change.started);
 await report(headers);
 assert.equal((await pending()).retryReason,null);
 assert.deepEqual((await pending()).data,draft.data);
 sql.prepare('UPDATE admin_builds SET started=1 WHERE path=?').run(file);
 assert.match((await pending()).retryReason,/belum diterima/);
 assert.equal((await send('member','/release',draft)).status,202);
 assert.equal((await pending()).revision,draft.revision);

 const pkg={title:'Paket uji',block:'ksi'};
 assert.equal((await send('member','/package',pkg)).status,403);
 await grant({cbt:['add']});
 const themeOf=async role=>(await (await send(role,'/session')).json()).theme;
 assert.equal(await themeOf('member'),'dark');
 assert.ok((await send('member','/profile',{name:'Nara',theme:'light'})).ok);
 assert.ok((await send('owner','/profile',{name:'Pemilik',theme:'system'})).ok);
 assert.equal((await send('member','/profile',{name:'Wrong',theme:'invalid'})).status,422);
 assert.equal(await themeOf('member'),'light');
 assert.equal(await themeOf('owner'),'system');
 assert.equal((await send('member','/account-activity')).status,403);
 const logins=await (await send('owner','/account-activity')).json();
 assert.deepEqual(logins.map(({role,time})=>[role,time]),[['Pemilik',null],['Anggota',null]]);
 const start = await send('owner','/login');
 const state = new URL(start.headers.get('location')).searchParams.get('state');
 const cookie = start.headers.getSetCookie()[0].split(';')[0];
 const callback = new URL(path+'/callback?code=fixture&state='+state,origin);
 const realFetch = globalThis.fetch;
 try {
   globalThis.fetch = async url => {
     if (url==='https://oauth2.googleapis.com/token') return Response.json({access_token:'fixture'});
     if (url==='https://openidconnect.googleapis.com/v1/userinfo') {
       return Response.json({sub:'fixture-owner',email:'owner@gmail.com',email_verified:true});
     }
     throw Error('Unexpected fetch');
   };
   const result=await handleQuizAccount(new Request(callback,{headers:{Cookie:cookie}}),env,callback);
   assert.equal(result.headers.get('location'),'/admin/');
 } finally { globalThis.fetch=realFetch; }
 const latest=await (await send('owner','/account-activity')).json();
 assert.ok(Number.isFinite(Date.parse(latest[0].time)));
 sql.prepare('INSERT INTO quiz_login(token_hash,user_id,expires,admin_email_hash) VALUES(?,?,?,?)')
   .run(await quizHash('secondDevice'.repeat(16)),'member',Date.now()+60000,await quizHash('member@gmail.com'));
 assert.equal(await themeOf('secondDevice'),'light');
 assert.ok((await send('member','/profile',{name:'Nara'})).ok);
 assert.equal(await themeOf('member'),'light');
 assert.equal((await (await send('member','/session')).json()).displayName,'Nara');
 assert.equal((await (await send('owner','/session')).json()).displayName,'Pemilik');
 const {id}=await (await send('member','/package',pkg)).json();
 assert.match(id,/^ksi-paket-/);
 const [empty]=await (await send('member','/pending')).json();
 assert.equal((await send('owner','/release',empty)).status,422);
 const bank='faisal-site/public/'+id+'-questions.json';
 const getBank=()=>decap('getEntry',{path:bank});
 const record=await (await getBank()).json();
 const data=JSON.parse(record.data);
 assert.deepEqual(data.questions,[]);
 data.questions.push({id:1,question:'Uji?',options:['A','B'],correct:0,explanation:'Uji'});
 const save=()=>decap('persistEntry',{entry:{path:bank,raw:JSON.stringify(data)}});
 assert.equal((await save()).status,200);
 assert.equal((await save()).status,409);
 const [ready]=await (await send('member','/pending')).json();
 assert.equal((await send('member','/release',ready)).status,403);
 const publicUrl=new URL('/api/study-account/packages/'+id,origin);
 const read=()=>handleQuizAccount(new Request(publicUrl),env,publicUrl);
 assert.equal((await read()).status,404);
 await grant({cbt:['publish']});
 assert.equal((await send('member','/release',ready)).status,200);
 assert.equal((await (await read()).json()).questions[0].question,'Uji?');
 assert.equal((await (await send('member','/activity')).json())[0].actor,'Nara');
 const catalog=async()=> (await send('owner','/catalog')).json();
 const first=(await catalog()).banks.find(b=>b.id===id);
 assert.equal(first.count,1);
 const rename={id:'bank:'+id,revision:0,title:'Nama baru'};
 assert.equal((await send('member','/bank',rename)).status,403);
 await grant({cbt:['edit']});
 assert.equal((await send('member','/bank',rename)).status,200);
 assert.equal((await send('member','/bank',rename)).status,409);
 assert.equal((await catalog()).banks.find(b=>b.id===id).title,'Nama baru');
 const meta={id:rename.id,revision:1};
 assert.equal((await send('member','/release',meta)).status,403);
 assert.equal((await send('owner','/release',meta)).status,200);
 const root=new URL('/api/study-account/packages',origin);
 const publicNames=async()=> (await (await handleQuizAccount(new Request(root),env,root)).json()).names;
 assert.equal((await publicNames())[0].live,'Nama baru');
 const originalBank=await (await read()).json();
 for(const [lifecycle,revision] of [['archive',1],['restore',2]]){
   assert.equal((await send('member','/bank',{id:meta.id,lifecycle,revision})).status,200);
   assert.equal((await read()).status,lifecycle==='archive'?200:404);
   const pending={id:meta.id,revision:revision+1};
   assert.equal((await send('member','/release',pending)).status,403);
   assert.equal((await send('owner','/release',pending)).status,200);
   assert.equal((await read()).status,lifecycle==='archive'?404:200);
   assert.equal((await catalog()).banks.find(b=>b.id===id).archived,lifecycle==='archive');
 }
 assert.deepEqual(await (await read()).json(),originalBank);
 meta.revision=3;
 const removal={...meta,remove:true};
 assert.equal((await send('member','/bank',removal)).status,403);
 assert.ok((await send('owner','/bank',removal)).ok);
 assert.equal((await read()).status,200);
 assert.equal((await send('member','/discard',{...meta,revision:4})).status,403);
 assert.ok((await send('owner','/discard',{...meta,revision:4})).ok);
 assert.ok((await send('owner','/bank',{...removal,revision:5})).ok);
 assert.ok((await send('owner','/release',{...meta,revision:6})).ok);
 assert.equal((await read()).status,404);
 assert.equal((await catalog()).banks.some(b=>b.id===id),false);
 await grant({recipes:['add']});
 const recipe={path:'faisal-site/content/study-prescriptions/contoh.json',raw:JSON.stringify({id:'contoh',title:'Contoh',summary:'Uji'})};
 assert.equal((await decap('persistEntry',{entry:recipe})).status,200);
 const [created]=await (await send('member','/pending')).json();
 assert.equal(created.title,'Contoh');
 assert.equal(created.actor,'Nara');
 assert.ok((await send('owner','/discard',created)).ok);
 await grant({study_blocks:['add','edit','delete']});
 const blockPath='faisal-site/content/study-blocks/ksi.json';
 const blockEntry={path:blockPath,raw:JSON.stringify({id:'ksi',title:'KSI'})};
 assert.ok((await decap('persistEntry',{entry:blockEntry})).ok);
 assert.equal((await decap('deleteFile',{path:blockPath})).status,422);
 assert.ok((await (await send('member','/links?id=ksi')).json()).count>0);
 await grant({});
 assert.equal((await decap('getEntry',{path:file})).status,403);
});

test('Published Glaukoma recipe rewrites only the retired source and preserves its page', () => {
  const recipe = JSON.parse(readFileSync('content/study-prescriptions/glaukoma.json', 'utf8'));
  recipe.sources = [{label: 'Sumber resmi', url: 'https://jdih.kemkes.go.id/common/dokumen/KMK%20No.%20HK.01.07-MENKES-1488-2023%20ttg%20Pedoman%20Nasional%20Pelayanan%20Kedokteran%20Tata%20Laksana%20Glaukoma-signed.pdf#page=11'},
    {label: 'Sumber lain', url: 'https://example.org/reference'}];
  const html = previewRenderRecipe(recipe);
  assert.match(html, /href="https:\/\/jdih\.kemkes\.go\.id\/storage\/documents\/pdfs\/2023kepmenkes1488\.pdf#page=11"/);
  assert.match(html, /href="https:\/\/example\.org\/reference"/);
  assert.match(html, /href="\/ruang-belajar\/generator-resep\/"/);
  assert.doesNotMatch(html, /common\/dokumen/);
});

test('The upload widget waits for the Decap runtime', () => {
  const script = readFileSync('public/admin/image-input.js', 'utf8');
  for (const window of [{}, {CMS: {}}]) {
    assert.doesNotThrow(() => runInNewContext(script, {window}));
  }
});
