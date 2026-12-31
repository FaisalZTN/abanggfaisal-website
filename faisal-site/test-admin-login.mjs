import test from 'node:test';
import assert from 'node:assert/strict';
import {createAdmin} from './admin-local.mjs';

const base = 'http://127.0.0.1:8202';
const request = (path, cookie='', data, origin=base) => new Request(base+path,{
  method:data?'POST':'GET', headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json'},
  body:JSON.stringify(data)
});
const settings={owner:'owner@gmail.com',client:'test',secret:'test'};
const api='/api/study-account/admin';
const proxy='/api/v1';
test('No fixture roles, forged cookies, direct access or foreign origin',async()=>{
  const app=createAdmin(settings);
  for(const path of [api,api+'/items',proxy,'/admin/config.yml','/owner','/editor']) {
    const result=await app(request(path,'role=owner',path===proxy?{action:'info'}:undefined));
    assert.ok([401,403,404].includes(result.status),path);
  }
  assert.equal((await app(request(proxy,'',{action:'info'},'https://other.invalid'))).status,403);
  const login=await app(request('/api/study-account/login'));
  const target=new URL(login.headers.get('location'));
  assert.equal(target.searchParams.get('redirect_uri'),base+'/api/study-account/callback');
  assert.equal(target.searchParams.get('code_challenge_method'),'S256');
});

async function login(app,email,verified=true) {
  const start=await app(request('/api/study-account/login'));
  const state=new URL(start.headers.get('location')).searchParams.get('state');
  const cookie=start.headers.getSetCookie()[0].split(';')[0];
  const callback=request('/api/study-account/callback?code=test&state='+state,cookie);
  const real=globalThis.fetch;
  try {
    globalThis.fetch=async url=>{
      if(url==='https://oauth2.googleapis.com/token') return Response.json({access_token:'test'});
      if(url==='https://openidconnect.googleapis.com/v1/userinfo') return Response.json({sub:'test123',email,email_verified:verified});
      throw Error('Unexpected fetch');
    };
    const result=await app(callback);
    assert.equal((await app(callback)).status,403);
    return result.headers.getSetCookie().at(-1).split(';')[0];
  } finally { globalThis.fetch=real; }
}

test('Google email must be verified, logout invalidates the session',async()=>{
  const app=createAdmin(settings);
  const unverified=await login(app,settings.owner,false);
  assert.equal((await app(request(api,unverified))).status,401);
  const owner=await login(app,settings.owner);
  assert.equal((await app(request(api,owner))).status,200);
  assert.equal((await app(request('/api/study-account/logout',owner,{}))).status,303);
  assert.equal((await app(request(api,owner))).status,401);
});

test('Decap checks server-side grants on reads, writes, publish and revocation',async()=>{
  const releases=[];
  const app=createAdmin(settings,undefined,snapshot=>releases.push(snapshot));
  const owner=await login(app,settings.owner);
  const email='member@gmail.com';
  const member=await login(app,email);
  const grant=async permissions=>assert.equal((await app(request(api,owner,{email,permissions}))).status,200);
  const call=(action,params)=>app(request(proxy,member,{action,params}));
  const path='faisal-site/public/ksi-bedah-questions.json';
  await grant({cbt:['edit']});
  assert.equal((await call('getEntry',{path:'faisal-site/content/profile.json'})).status,403);
  assert.equal((await call('entriesByFolder',{folder:'faisal-site/content/study-prescriptions'})).status,403);
  const current=await call('getEntry',{path});
  assert.equal(current.status,200);
  const bank=JSON.parse((await current.json()).data);
  const save=()=>call('persistEntry',{entry:{path,raw:JSON.stringify(bank)},assets:[]});
  bank.questions[0].question='Dummy';
  const last=bank.questions.pop();
  assert.equal((await save()).status,403);
  bank.questions.push(last);
  assert.equal((await save()).status,200);
  assert.equal(releases.length,0);
  const pending=async()=> (await app(request(api+'/pending',member))).json();
  const [draft]=await pending();
  const publish=()=>app(request(api+'/publish',member,draft));
  assert.equal((await publish()).status,403);
  await grant({cbt:['publish']});
  bank.questions[0].question='Forbidden';
  assert.equal((await save()).status,403);
  assert.equal((await publish()).status,200);
  assert.equal(releases[0].banks['ksi-bedah'].questions[0].question,'Dummy');
  assert.equal((await publish()).status,409);
  await grant({});
  assert.equal((await call('getEntry',{path})).status,403);
});

test('Recipe drafts cannot publish by changing status. Live deletion needs both grants.',async()=>{
  const releases=[];
  const app=createAdmin(settings,undefined,data=>releases.push(data));
  const owner=await login(app,settings.owner);
  const email='recipes@gmail.com';
  const member=await login(app,email);
  const grant=async actions=>assert.equal((await app(request(api,owner,{email,permissions:{recipes:actions}}))).status,200);
  const call=(action,params)=>app(request(proxy,member,{action,params}));
  await grant(['add']);
  const cfg=await (await app(request('/admin/config.yml',member))).text();
  assert.match(cfg,/study-prescriptions/);
  assert.doesNotMatch(cfg,/study-quiz-banks|journal|github/);
  const path='faisal-site/content/study-prescriptions/dummy.json';
  const recipe={title:'Test',id:'dummy',status:'published'};
  const save=()=>call('persistEntry',{dataFiles:[{path,raw:JSON.stringify(recipe)}],assets:[]});
  assert.equal((await save()).status,403);
  recipe.status='draft';
  assert.equal((await save()).status,200);
  assert.equal((await save()).status,403);
  assert.equal((await call('getEntry',{path:'faisal-site/public/ksi-bedah-questions.json'})).status,403);
  assert.equal((await call('persistMedia',{asset:{path}})).status,403);
  assert.equal((await app(request(api+'/items',member,{action:'publish'}))).status,403);
  const draft=(await (await app(request(api+'/pending',member))).json()).find(d=>d.title==='Test');
  await grant(['publish']);
  assert.equal((await app(request(api+'/publish',member,draft))).status,200);
  assert.equal(releases[0].recipes.dummy.status,'published');
  await grant(['delete']);
  assert.equal((await call('deleteFile',{path})).status,403);
  await grant(['delete','publish']);
  assert.equal((await call('deleteFiles',{paths:[path]})).status,200);
  assert.equal(releases[1].recipes.dummy,undefined);
});

test('Recipe editor can save a draft without changing its ID or publishing',async()=>{
  const app=createAdmin(settings);
  const owner=await login(app,settings.owner);
  const email='editor@gmail.com';
  const member=await login(app,email);
  assert.equal((await app(request(api,owner,{email,permissions:{recipes:['edit']}}))).status,200);
  const path='faisal-site/content/study-prescriptions/blefaritis.json';
  const call=(action,params)=>app(request(proxy,member,{action,params}));
  const entry=await (await call('getEntry',{path})).json();
  const recipe=JSON.parse(entry.data);
  const save=(value,newPath)=>call('persistEntry',{dataFiles:[{path,newPath,raw:JSON.stringify(value)}],assets:[]});
  const rename=await save({...recipe,id:'resep'},path.replace('blefaritis','resep'));
  assert.equal(rename.status,422);
  assert.match((await rename.json()).error,/blefaritis/);
  assert.equal((await save({...recipe,summary:'Draf uji lokal'})).status,200);
  const draft=(await (await app(request(api+'/pending',member))).json()).find(row=>row.id==='recipes:blefaritis');
  assert.equal(draft.data.summary,'Draf uji lokal');
  assert.equal((await app(request(api+'/publish',member,draft))).status,403);
});

test('An editor with both feature grants can open every configured CBT package', async () => {
  const { readFileSync } = await import('node:fs');
  const app = createAdmin(settings);
  const owner = await login(app, settings.owner);
  const email = 'member@gmail.com';
  const member = await login(app, email);
  const permissions = { recipes: ['edit'], cbt: ['add', 'edit', 'delete', 'publish'] };
  assert.equal((await app(request(api, owner, { email, permissions }))).status, 200);
  const config = readFileSync('public/admin/config.yml', 'utf8');
  const files = [...config.matchAll(/^        file: (faisal-site\/public\/[\w-]+-questions\.json)$/gm)]
    .map(([, path]) => ({ path }));
  assert.equal(files.length, 17);
  assert.ok(files.some(({ path }) => path === 'faisal-site/public/knp-ub-2024-questions.json'));
  const media = await app(request(proxy, member, { action: 'getMedia', params: { mediaFolder: 'faisal-site/public/uploads' } }));
  assert.equal(media.status, 200);
  assert.deepEqual(await media.json(), []);
  const list = await app(request(proxy, member, { action: 'entriesByFiles', params: { files } }));
  assert.equal(list.status, 200);
  assert.equal((await list.json()).length, files.length);
  for (const { path } of files) {
    const result = await app(request(proxy, member, { action: 'getEntry', params: { path } }));
    assert.equal(result.status, 200, path);
    assert.ok(JSON.parse((await result.json()).data).questions.length, path);
  }
});

test('Editors can discard an edit and view activity only for their feature', async()=>{
  const app=createAdmin(settings,undefined,()=>assert.fail('Discard must not publish'));
  const owner=await login(app,settings.owner);
  const email='member@gmail.com';
  const member=await login(app,email);
  await app(request(api,owner,{email,permissions:{cbt:['edit']}}));
  const path='faisal-site/public/ksi-bedah-questions.json';
  const call=(action,params)=>app(request(proxy,member,{action,params}));
  const before=await (await call('getEntry',{path})).json();
  const bank=JSON.parse(before.data);
  bank.questions[0].question='Draf untuk dibuang';
  assert.equal((await call('persistEntry',{entry:{path,raw:JSON.stringify(bank)}})).status,200);
  const drafts=await (await app(request(api+'/pending',member))).json();
  const draft=drafts.find(row=>row.title==='Draf untuk dibuang');
  assert.equal((await app(request(api+'/discard',member,draft))).status,200);
  const after=await (await call('getEntry',{path})).json();
  assert.deepEqual(JSON.parse(after.data),JSON.parse(before.data));
  assert.equal((await app(request(api+'/discard',member,draft))).status,409);
  const logs=await (await app(request(api+'/activity',member))).json();
  assert.deepEqual(logs.map(record=>[record.feature,record.action]),[['cbt','discard'],['cbt','edit']]);
});

test('Cloud admin preview OAuth only starts on its configured origin', async()=>{
  const {handleQuizAccount}=await import('./admin-db.mjs');
  const preview='https://admin-test.example.invalid';
  const athena='https://athena-test.example.invalid';
  const path='/api/study-account/admin-preview/login';
  const env={ADMIN_PREVIEW_ENABLED:'1',ADMIN_PREVIEW_ORIGIN:preview,ADMIN_PREVIEW_DB:{},
    ADMIN_PREVIEW_GOOGLE_CLIENT_ID:'\nadmin-test ',ADMIN_PREVIEW_GOOGLE_CLIENT_SECRET:'test',
    ADMIN_PREVIEW_OWNER:'owner@gmail.com',STUDY_GOOGLE_ORIGIN:athena};
  const open=(origin,settings)=>handleQuizAccount(new Request(origin+path),settings,new URL(origin+path));
  assert.equal((await open(athena,env)).status,404);
  assert.equal((await open(preview,{...env,ADMIN_PREVIEW_ENABLED:'0'})).status,404);
  const studyAccount = new URL('/api/study-account',preview);
  const studyEnv = {...env,STUDY_ACCOUNTS_ENABLED:'1'};
  const guest = await handleQuizAccount(new Request(studyAccount),studyEnv,studyAccount);
  assert.equal(guest.status,200);
  assert.deepEqual(await guest.json(),{mode:'local'});
  assert.equal((await handleQuizAccount(new Request(studyAccount),{...studyEnv,ADMIN_PREVIEW_ENABLED:'0'},studyAccount)).status,503);
  const result=await open(preview,env);
  assert.equal(result.status,303);
  assert.equal(new URL(result.headers.get('location')).searchParams.get('client_id'),'admin-test');
  assert.equal(new URL(result.headers.get('location')).searchParams.get('redirect_uri'),
    preview+'/api/study-account/admin-preview/callback');
});

test('Cloud preview stores private question images for authorized CBT editors',async()=>{
  const {database,handleQuizAccount,quizHash}=await import('./admin-db.mjs');
  const {sql,db}=database();
  const {readFileSync}=await import('node:fs');
  sql.exec(readFileSync('migrations/study-accounts/0004_admin_preview_activity.sql','utf8'));
  sql.exec(readFileSync('migrations/study-accounts/0005_admin_preview_release.sql','utf8'));
  const origin='https://admin-test.example.invalid';
  const path='/api/study-account/admin-preview/images';
  const token='a'.repeat(64);
  const email='member@gmail.com';
  const identity=await quizHash(email);
  sql.prepare('INSERT INTO quiz_login(token_hash,user_id,expires,admin_email_hash) VALUES(?,?,?,?)')
    .run(await quizHash(token),'fixture',Date.now()+60000,identity);
  const files=new Map();
  const env={ADMIN_PREVIEW_ENABLED:'1',ADMIN_PREVIEW_ORIGIN:origin,ADMIN_PREVIEW_DB:db,
    ADMIN_PREVIEW_GOOGLE_CLIENT_ID:'fixture',ADMIN_PREVIEW_GOOGLE_CLIENT_SECRET:'fixture',
    ADMIN_PREVIEW_OWNER:'owner@gmail.com', ADMIN_PREVIEW_IMAGES:{
      put:(key,body,options)=>files.set(key,{body,httpMetadata:options.httpMetadata}),
      get:key=>files.get(key)
    }};
  const send=(target,body,cookie=token)=>{
    const url=new URL(target,origin);
    return handleQuizAccount(new Request(url,{method:body?'POST':'GET',body,
      headers:{Origin:origin,Cookie:'__Host-study-session='+cookie}}),env,url);
  };
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+qWZ0AAAAASUVORK5CYII=','base64');
  assert.equal((await send(path,png)).status,403);
  sql.prepare('INSERT INTO study_admin_access VALUES(?,?,?)').run(identity,email,JSON.stringify({cbt:['edit']}));
  assert.equal((await send(path,Buffer.from('not an image'))).status,422);
  assert.equal((await send(path,Buffer.alloc(1024*1024+1))).status,413);
  const uploaded=await send(path,png);
  assert.equal(uploaded.status,200);
  const file=(await uploaded.json()).path;
  assert.equal((await send(file,undefined,'')).status,401);
  const result=await send(file);
  assert.equal(result.headers.get('Content-Type'),'image/png');
  assert.deepEqual(Buffer.from(await result.arrayBuffer()),png);
  const basePath=path.replace(/\/images$/,'');
  const change={feature:'cbt',action:'add',title:'Draf uji',content:JSON.stringify({
    id:1,bank:'ksi-bedah',section:'questions',topic:'Topik uji',options:['A','B'],correct:0,explanation:'Uji.'
  })};
  env.ASSETS={fetch:()=>Response.json({questions:[]})};
  sql.exec(readFileSync('migrations/study-accounts/0006_admin_preview_finalize.sql','utf8'));
  assert.equal((await send(basePath+'/items',JSON.stringify(change))).status,415);
  sql.prepare('UPDATE study_admin_access SET permissions=? WHERE email_hash=?')
    .run(JSON.stringify({cbt:['add','edit']}),identity);
  const itemsUrl=new URL(basePath+'/items',origin);
  const save=await handleQuizAccount(new Request(itemsUrl,{method:'POST',body:JSON.stringify(change),
    headers:{Origin:origin,'Content-Type':'application/json',Cookie:'__Host-study-session='+token}}),env,itemsUrl);
  assert.equal(save.status,200);
  const {id}=await save.json();
  const release=()=>send(basePath+'/release',JSON.stringify({id,revision:1}));
  assert.equal((await release()).status,403);
  sql.prepare('UPDATE study_admin_access SET permissions=? WHERE email_hash=?')
    .run(JSON.stringify({cbt:['add','edit','publish']}),identity);
  assert.equal((await release()).status,200);
  assert.equal((await release()).status,409);
  const history=await (await send(basePath+'/activity?range=hour')).json();
  assert.deepEqual(history.map(({actor,action,title})=>({actor,action,title})),[{actor:'Anggota',action:'publish',title:'Draf uji'},{actor:'Anggota',action:'add',title:'Draf uji'}]);
  sql.prepare('DELETE FROM study_admin_access WHERE email_hash=?').run(identity);
  assert.equal((await send(file)).status,403);
  assert.equal((await send(basePath+'/activity')).status,403);
});


test('Live admin reuses the registered Google callback and keeps study sessions separate', async()=>{
  const { database, handleQuizAccount, quizHash } = await import('./admin-db.mjs');
  const admin = database();
  const study = database();
  const origin = 'https://abanggfaisal.my.id', account = '/api/study-account', adminPath = account + '/admin-preview';
  const adminToken = 'a'.repeat(64), studyToken = 'b'.repeat(64);
  const ownerHash = await quizHash('owner@gmail.com');
  admin.sql.prepare('INSERT INTO quiz_login(token_hash,user_id,expires,admin_email_hash) VALUES(?,?,?,?)')
    .run(await quizHash(adminToken),'fixture-admin',Date.now()+60000,ownerHash);
  study.sql.prepare('INSERT INTO quiz_login(token_hash,user_id,expires) VALUES(?,?,?)')
    .run(await quizHash(studyToken),'fixture-study',Date.now()+60000);
  const env = {
    ADMIN_SITE_DB: admin.db, ADMIN_SITE_IMAGES: {}, ADMIN_SITE_OWNER: 'owner@gmail.com',
    STUDY_ACCOUNTS_ENABLED: '1', STUDY_ACCOUNTS_DB: study.db, STUDY_GOOGLE_ORIGIN: origin,
    STUDY_GOOGLE_CLIENT_ID: 'test', STUDY_GOOGLE_CLIENT_SECRET: 'fixture',
  };
  const studyCookie = '__Host-study-session=' + studyToken;
  const adminCookie = '__Host-admin-session=' + adminToken;
  const open = (path,cookie='',method='GET',settings=env) => {
    const url = new URL(origin+path);
    return handleQuizAccount(new Request(url,{method,headers:{Cookie:cookie,Origin:origin}}),settings,url);
  };
  const login = await open(adminPath+'/login');
  assert.equal(login.status,303);
  const google = new URL(login.headers.get('location'));
  assert.equal(google.searchParams.get('redirect_uri'),origin+account+'/callback');
  assert.match(login.headers.get('set-cookie'),/^__Host-admin-login=/);
  const flowCookie = login.headers.get('set-cookie').split(';',1)[0];
  const callback = await open(account+'/callback?state='+google.searchParams.get('state'), flowCookie);
  assert.equal(callback.headers.get('location'),'/admin/?login=failed');
  assert.match(callback.headers.get('set-cookie'),/^__Host-admin-login=/);
  const hubLogin = await open(account+'/login?return=%2Fruang-belajar%2F');
  assert.match(hubLogin.headers.get('set-cookie'), /[.]%2Fruang-belajar%2F;/);
  const otherLogin = await open(account+'/login?return='+encodeURIComponent('https://example.org/'));
  assert.match(otherLogin.headers.get('set-cookie'), /[.]%2Fruang-belajar%2Flatihan-soal%2F;/);
  const studyLogin = await open(account+'/login');
  assert.match(studyLogin.headers.get('set-cookie'),/^__Host-study-login=/);
  assert.equal((await open(adminPath+'/session',studyCookie)).status,401);
  assert.equal((await open(adminPath+'/session',adminCookie)).status,200);
  assert.equal((await (await open(account,adminCookie)).json()).mode,'guest');
  assert.equal((await (await open(account,studyCookie)).json()).mode,'account');
  const logout = await open(adminPath+'/logout',adminCookie+'; '+studyCookie,'POST');
  assert.match(logout.headers.get('set-cookie'),/^__Host-admin-session=/);
  assert.equal((await open(adminPath+'/session',adminCookie)).status,401);
  assert.equal((await (await open(account,studyCookie)).json()).mode,'account');
  const hubLogout = await open(account+'/logout?return=%2Fruang-belajar%2F',studyCookie,'POST');
  assert.equal(hubLogout.headers.get('location'),'/ruang-belajar/');
  assert.equal((await (await open(account,studyCookie)).json()).mode,'guest');
  assert.equal((await open(adminPath+'/login','','GET',{...env,ADMIN_SITE_DB:undefined})).status,404);
});

test('Dashboard sync uses the study session, isolates accounts and preserves CBT revisions',async()=>{
  const {database,handleQuizAccount,quizHash}=await import('./admin-db.mjs');
  const {sql,db}=database();
  const origin='https://abanggfaisal.my.id';
  const env={STUDY_ACCOUNTS_ENABLED:'1',STUDY_ACCOUNTS_DB:db,STUDY_GOOGLE_ORIGIN:origin,
    STUDY_GOOGLE_CLIENT_ID:'test',STUDY_GOOGLE_CLIENT_SECRET:'fixture'};
  for(const [letter,user] of [['a','one'],['b','one'],['c','two']]){
    sql.prepare('INSERT INTO quiz_login(token_hash,user_id,expires) VALUES(?,?,?)')
      .run(await quizHash(letter.repeat(64)),user,Date.now()+60000);
  }
  function send(letter,data,scope='?scope=dashboard',source=origin){
    const url=new URL(origin+'/api/study-account'+scope);
    return handleQuizAccount(new Request(url,{method:data?'PUT':'GET',
      headers:{Cookie:'__Host-study-session='+letter.repeat(64),Origin:source,'Content-Type':'application/json'},
      body:JSON.stringify(data)}),env,url);
  }
  const data={accountRef:'one',revision:0,profile:{username:'student',uni:'Kampus',role:'Mahasiswa',semester:8},
    grades:{0:{rows:[['OSCE','100',87]],scale:[['A',85],['B',0]],target:85}}};
  assert.equal((await send('d',data)).status,401);
  assert.equal((await send('c',data)).status,409);
  assert.equal((await send('a',data,undefined,'https://other.invalid')).status,403);
  assert.equal((await send('a',{...data,profile:{...data.profile,semester:9}})).status,400);
  assert.equal((await send('a',{...data,grades:{0:{}}})).status,400);
  assert.equal((await send('a',data)).status,200);
  assert.equal((await send('b',data)).status,409);
  assert.equal((await send('a',{accountRef:'one',revision:0,sessions:{},history:[]},'')).status,200);
  const second=await (await send('b')).json();
  assert.deepEqual(second.grades,data.grades);
  assert.deepEqual(second.profile,data.profile);
  assert.equal((await (await send('c')).json()).revision,0);
  assert.equal((await (await send('a',undefined,'')).json()).profile,undefined);
  assert.equal((await send('b',{...data,revision:1,profile:{...data.profile,role:'Dokter',semester:null}})).status,200);
  assert.equal((await (await send('a')).json()).profile.role,'Dokter');
  const planner={accountRef:'one',revision:0,
    events:[{id:'123',title:'Presentasi',date:'2027-01-02',time:'08:30',kind:'Tugas',notes:'Bab 1',minutes:'60',done:false}],
    records:[{sem:5,code:'MK01',title:'Skill Lab',letter:'A−',credit:3}]};
  const savePlan=(letter,changes={})=>send(letter,{...planner,...changes},'?scope=planner');
  for(const changes of [
    {events:[{...planner.events[0],date:'2027-02-29'}]},
    {events:[{...planner.events[0],kind:'Kuliah'}]},
    {events:planner.events.concat(planner.events)},
    {records:[{...planner.records[0],sem:9}]},
    {records:[{...planner.records[0],letter:'invalid'}]},
    {records:planner.records.concat(planner.records)}
  ]) assert.equal((await savePlan('a',changes)).status,400);
  assert.equal((await savePlan('a')).status,200);
  const synced=await (await send('b')).json();
  assert.deepEqual(synced.planner,{revision:1,events:planner.events,records:planner.records});
  assert.equal(synced.revision,2);
  assert.equal((await (await send('a',undefined,'')).json()).revision,1);
  assert.equal((await savePlan('b')).status,409);
  assert.equal((await savePlan('c')).status,409);
  assert.equal((await savePlan('d')).status,401);
  assert.equal((await (await send('c')).json()).planner.revision,0);
  assert.equal((await savePlan('b',{revision:1,records:[],events:[]})).status,200);
  assert.deepEqual((await (await send('a')).json()).planner,{revision:2,records:[],events:[]});
  const visits=new URL(origin+'/api/study-account/visits');
  async function enter(letter, publish, source=origin){
    const req=new Request(visits,{method:publish===undefined?'POST':'PUT',
      headers:{Cookie:'__Host-study-session='+letter.repeat(64),Origin:source,'Content-Type':'application/json'},
      body:publish===undefined?undefined:JSON.stringify({publish})});
    return handleQuizAccount(req,env,visits);
  }
  assert.equal((await enter('d')).status,401);
  assert.equal((await enter('a',true,'https://other.invalid')).status,403);
  assert.equal((await enter('a','yes')).status,400);
  assert.equal((await (await enter('a')).json()).self.visits,1);
  assert.equal((await (await enter('b')).json()).self.visits,1);
  assert.equal((await (await enter('c')).json()).rows.length,1);
  assert.equal((await (await enter('c')).json()).rows[0].name,'student');
  assert.equal((await enter('a',false)).status,200);
  assert.equal((await (await enter('c')).json()).rows.length,0);
  assert.equal((await enter('a',true)).status,200);
  assert.equal((await (await enter('c')).json()).rows[0].name,'student');
  sql.close();
});

test('Study Google callback saves only an approved profile picture and returns it on the dashboard',async()=>{
  const {database,handleQuizAccount}=await import('./admin-db.mjs');
  const {sql,db}=database();
  const origin='https://abanggfaisal.my.id', endpoint='/api/study-account';
  const env={STUDY_ACCOUNTS_ENABLED:'1',STUDY_ACCOUNTS_DB:db,STUDY_GOOGLE_ORIGIN:origin,
    STUDY_GOOGLE_CLIENT_ID:'fixture',STUDY_GOOGLE_CLIENT_SECRET:'fixture'};
  const request=(path,cookie='')=>{
    const url=new URL(origin+endpoint+path);
    return handleQuizAccount(new Request(url,{headers:{Cookie:cookie}}),env,url);
  };
  const realFetch=globalThis.fetch;
  try{
    for(const picture of ['https://lh3.googleusercontent.com/photo','https://other.invalid/photo']){
      globalThis.fetch=async url=>url.includes('/token')?
        Response.json({access_token:'fixture'}):
        Response.json({sub:'student-fixture',email:'student@gmail.com',email_verified:true,picture});
      const login=await request('/login');
      const url=new URL(login.headers.get('location'));
      assert.ok(url.searchParams.get('scope').split(' ').includes('profile'));
      const flow=login.headers.getSetCookie()[0].split(';')[0];
      const callback=await request('/callback?code=fixture&state='+url.searchParams.get('state'),flow);
      const cookie=callback.headers.getSetCookie().at(-1).split(';')[0];
      assert.match(cookie,/^__Host-study-session=/);
      const result=await (await request('?scope=dashboard',cookie)).json();
      assert.equal(result.picture,picture.includes('googleusercontent.com')?picture:'');
    }
  }finally{globalThis.fetch=realFetch;sql.close();}
});

test('Calendar consent, import, export, edits, and disconnect use the signed-in study account',async()=>{
  const {database,handleQuizAccount,quizHash}=await import('./admin-db.mjs');
  const {sql,db}=database();
  const origin='https://abanggfaisal.my.id', user=await quizHash('google:calendar-test');
  const env={STUDY_ACCOUNTS_ENABLED:'1',STUDY_ACCOUNTS_DB:db,STUDY_GOOGLE_ORIGIN:origin,
    STUDY_GOOGLE_CLIENT_ID:'fixture',STUDY_GOOGLE_CLIENT_SECRET:'fixture'};
  const cookie='__Host-study-session='+'a'.repeat(64);
  sql.prepare('INSERT INTO quiz_login(token_hash,user_id,expires) VALUES(?,?,?)')
    .run(await quizHash('a'.repeat(64)),user,Date.now()+60000);
  const invoke=(path,method='GET',session=cookie)=>{
    const url=new URL(origin+'/api/study-account'+path);
    return handleQuizAccount(new Request(url,{method,headers:{Origin:origin,Cookie:session}}),env,url);
  };
  const route='/calendar?date=2027-01-01';
  const scope='https://www.googleapis.com/auth/calendar.events.owned';
  let event;
  const foreign={id:'google1',summary:'Agenda dari Google',start:{date:'2027-01-03'},end:{date:'2027-01-04'}};
  const original=globalThis.fetch;
  try{
    globalThis.fetch=async (url,init)=>{
      if(url==='https://oauth2.googleapis.com/token')return Response.json({access_token:'access',refresh_token:'refreshFixture',scope});
      if(url.includes('userinfo'))return Response.json({sub:'calendar-test'});
      if(url.includes('/primary/events?'))return Response.json({items:[foreign,...(event?[event]:[])]});
      if(init.method==='PATCH'&&url.endsWith('/google1')){
        Object.assign(foreign,JSON.parse(init.body));
        return Response.json(foreign);
      }
      if(init.method==='POST'||init.method==='PATCH'){
        event={...event,...JSON.parse(init.body),etag:'etag-from-google'};
        return Response.json(event);
      }
      if(init.method==='DELETE'){event=undefined;return new Response(null,{status:204});}
      throw Error('Unexpected Calendar fixture request');
    };
    assert.equal((await invoke(route,'POST','')).status,401);
    assert.equal((await (await invoke(route,'POST')).json()).state,'disconnected');
    const login=await invoke('/login?calendar=1');
    const target=new URL(login.headers.get('location'));
    assert.equal(target.searchParams.get('access_type'),'offline');
    assert.ok(target.searchParams.get('scope').includes(scope));
    const callback=await invoke('/callback?code=sample&state='+target.searchParams.get('state'),'GET',
      cookie+'; '+login.headers.getSetCookie()[0].split(';')[0]);
    assert.match(callback.headers.get('location'),/calendar=connected/);
    assert.ok(!sql.prepare('SELECT payload FROM quiz_progress WHERE user_id=?').get('calendar:'+user).payload.includes('refreshFixture'));
    const task={id:'123',title:'Belajar OSCE',kind:'Tugas',date:'2027-01-03',time:'09:00',minutes:'60',notes:'Buka checklist',done:false};
    sql.prepare('INSERT INTO quiz_progress VALUES(?,1,?)').run('planner:'+user,JSON.stringify({events:[task],records:[]}));
    const synced=await (await invoke(route,'POST')).json();
    assert.equal(synced.state,'connected');
    assert.equal(synced.events[0].title,foreign.summary);
    assert.equal(synced.events[0].googleId,'google1');
    const moveReq=new Request(new URL(origin+'/api/study-account/calendar'),{
      method:'PATCH',
      headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},
      body:JSON.stringify({googleId:'google1',fromDate:'2027-01-03',toDate:'2027-01-05',allDay:true,startRaw:'2027-01-03',endRaw:'2027-01-04'})
    });
    const moved=await (await handleQuizAccount(moveReq,env,new URL(moveReq.url))).json();
    assert.equal(moved.ok,true);
    assert.equal(moved.date,'2027-01-05');
    assert.equal(event.start.dateTime,'2027-01-03T01:00:00.000Z');
    event={...event,summary:'Diedit di Google',etag:'changed-etag'};
    const changed=await (await invoke(route,'POST')).json();
    assert.equal(changed.pulled,true);
    const unchanged=await (await invoke(route,'POST')).json();
    assert.equal(unchanged.pulled,false);
    assert.equal(unchanged.plannerRevision,changed.plannerRevision);
    assert.equal(changed.plannerRevision,2);
    assert.equal((await (await invoke('?scope=planner')).json()).events[0].title,'Diedit di Google');
    sql.prepare('UPDATE quiz_progress SET payload=?, revision=revision+1 WHERE user_id=?')
      .run(JSON.stringify({events:[],records:[]}),'planner:'+user);
    await invoke(route,'POST');
    assert.equal(event,undefined);
    assert.equal((await (await invoke(route,'DELETE')).json()).state,'disconnected');
    assert.equal((await (await invoke('?scope=dashboard')).json()).calendarConnected,false);
  }finally{globalThis.fetch=original;sql.close();}
});

test('V3 profile unlock rules, presence status, and direct messages work end-to-end', async () => {
  const { database, handleQuizAccount, quizHash } = await import('./admin-db.mjs');
  const { sql, db } = database();
  const origin = 'https://abanggfaisal.my.id';
  const env = {
    STUDY_ACCOUNTS_ENABLED: '1', STUDY_ACCOUNTS_DB: db, STUDY_GOOGLE_ORIGIN: origin,
    STUDY_GOOGLE_CLIENT_ID: 'test', STUDY_GOOGLE_CLIENT_SECRET: 'fixture',
  };
  for (const [letter, user, uname] of [['a', 'u1', 'faisal'], ['b', 'u2', 'nadia']]) {
    sql.prepare('INSERT INTO quiz_login(token_hash,user_id,expires) VALUES(?,?,?)')
      .run(await quizHash(letter.repeat(64)), user, Date.now() + 60000);
    sql.prepare('INSERT INTO quiz_progress(user_id,revision,payload) VALUES(?,1,?)')
      .run('dashboard:' + user, JSON.stringify({ profile: { username: uname, uni: 'ULM', role: 'Mahasiswa', semester: 5 }, grades: {} }));
  }
  const req = (letter, path, method = 'GET', body) => {
    const url = new URL(origin + '/api/study-account' + path);
    return handleQuizAccount(new Request(url, {
      method,
      headers: {
        Cookie: '__Host-study-session=' + letter.repeat(64),
        Origin: origin,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }), env, url);
  };
  try {
    // Locked frame must be rejected (403) when streak < 30
    const lockedRes = await req('a', '/profile', 'PUT', { banner: 'orbit-bumi', frame: 'api-streak', title: 'Mahasiswa Preklinik', pinnedBadges: ['api-30'] });
    assert.equal(lockedRes.status, 403);
    // Free frame succeeds and strips unearned badges
    const freeRes = await req('a', '/profile', 'PUT', { banner: 'galaksi-nebula', frame: 'orbit-saturnus', title: 'Mahasiswa Preklinik', pinnedBadges: ['api-30'] });
    assert.equal(freeRes.status, 200);
    const saved = await freeRes.json();
    assert.equal(saved.frame, 'orbit-saturnus');
    assert.deepEqual(saved.pinnedBadges, []);
    // Partial bio update preserves banner & frame and appears on public profile
    const bioRes = await req('a', '/profile', 'PUT', { bio: 'Mahasiswa semester 5 yang lagi fokus persiapan OSCE.' });
    assert.equal(bioRes.status, 200);
    const bioSaved = await bioRes.json();
    assert.equal(bioSaved.bio, 'Mahasiswa semester 5 yang lagi fokus persiapan OSCE.');
    assert.equal(bioSaved.frame, 'orbit-saturnus');
    assert.equal(bioSaved.banner, 'galaksi-nebula');
    const aPub = await (await req('b', '/profile?user=faisal')).json();
    assert.equal(aPub.bio, 'Mahasiswa semester 5 yang lagi fokus persiapan OSCE.');
    // Presence online -> focus -> invisible
    const p1 = await (await req('a', '/presence', 'POST', { mode: 'online' })).json();
    assert.equal(p1.status, 'online');
    const p2 = await (await req('b', '/presence', 'POST', { mode: 'focus' })).json();
    assert.equal(p2.status, 'focus');
    const bProf = await (await req('a', '/profile?user=nadia')).json();
    assert.equal(bProf.status, 'focus');
    // Direct message send, unread count, thread read
    const sent = await req('a', '/messages', 'POST', { to: 'nadia', body: 'Halo Nadia, latihan OSCE yuk!' });
    assert.equal(sent.status, 201);
    const bPres = await (await req('b', '/presence', 'POST', {})).json();
    assert.equal(bPres.unreadCount, 1);
    const bThreads = await (await req('b', '/messages')).json();
    assert.equal(bThreads.totalUnread, 1);
    assert.equal(bThreads.threads[0].username, 'faisal');
    const bChat = await (await req('b', '/messages?user=faisal')).json();
    assert.equal(bChat.messages.length, 1);
    assert.equal(bChat.messages[0].body, 'Halo Nadia, latihan OSCE yuk!');
    // Reading thread clears unread count
    const bPresAfter = await (await req('b', '/presence', 'POST', {})).json();
    assert.equal(bPresAfter.unreadCount, 0);
    // Community CBT create, list with author, fetch bank, and owner delete
    const cbtRes = await req('a', '/community-cbt', 'POST', {
      title: 'Latihan Kusta Komunitas', block: 'ksi', visibility: 'public',
      questions: [{ question: 'Tanda kardinal Kusta?', options: ['Lesi anestesi', 'Demam', 'Batuk', 'Ruam'], correct: 0, explanation: 'Pedoman WHO.' }],
    });
    assert.equal(cbtRes.status, 201);
    const cbtCreated = await cbtRes.json();
    assert.equal(cbtCreated.author, 'faisal');
    const cbtList = await (await req('b', '/community-cbt')).json();
    assert.equal(cbtList.packages.length, 1);
    assert.equal(cbtList.packages[0].author, 'faisal');
    const cbtBank = await (await req('b', '/community-cbt/' + cbtCreated.id)).json();
    assert.equal(cbtBank.questions.length, 1);
    assert.equal((await req('b', '/community-cbt/' + cbtCreated.id, 'DELETE')).status, 404);
    assert.equal((await req('a', '/community-cbt/' + cbtCreated.id, 'DELETE')).status, 200);
  } finally {
    sql.close();
  }
});
