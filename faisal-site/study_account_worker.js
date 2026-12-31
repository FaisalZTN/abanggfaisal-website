const previewRecipeBlocks = /* BUILD_RECIPE_BLOCKS */ {};
const quizAccountPath = '/api/study-account';
const quizPagePath = '/ruang-belajar/latihan-soal/';
const quizBankPaths = new Set(/* BUILD_QUIZ_BANK_PATHS */ []);
const quizPackageKeys = new Set(/* BUILD_QUIZ_PACKAGE_KEYS */ []);
const quizSessionCookie = '__Host-study-session';
const quizFlowCookie = '__Host-study-login';
const adminSiteOrigin = 'https://abanggfaisal.my.id';
const adminSiteSessionCookie = '__Host-admin-session';
const adminSiteFlowCookie = '__Host-admin-login';
const quizTTL = 30 * 86400;

function quizResponse(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

function quizCookie(request, name) {
  return request.headers.get('Cookie')?.split(';').map(c => c.trim())
    .find(c => c.startsWith(name + '='))?.slice(name.length + 1) ?? '';
}

function quizCookieHeader(name, value, ttl) {
  return name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + ttl;
}

function quizRedirect(target, cookies = []) {
  const headers = new Headers({ Location: target, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
}

function quizReturn(value) {
  if (value === '/admin/access/' || value === '/ruang-belajar/') return value;
  if (!value || value.length > 1024 || !value.startsWith(quizPagePath + '?')) return quizPagePath;
  const input = new URL(value, 'https://return.invalid');
  const query = new URLSearchParams();
  for (const name of ['blok', 'paket', 'mode']) {
    const field = input.searchParams.get(name);
    if (field && /^[a-z0-9-]{1,64}$/.test(field)) query.set(name, field);
  }
  return quizPagePath + (query.size ? '?' + query : '');
}

function quizRandom() {
  return [...crypto.getRandomValues(new Uint8Array(32))].map(n => n.toString(16).padStart(2, '0')).join('');
}

async function quizDigest(value) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

async function quizHash(value) {
  return [...await quizDigest(value)].map(n => n.toString(16).padStart(2, '0')).join('');
}

async function quizUser(request, db) {
  const cookie = quizCookie(request, quizSessionCookie);
  if (!/^[a-f0-9]{64}$/.test(cookie)) return null;
  return db.prepare('SELECT user_id, account_hint FROM quiz_login WHERE token_hash = ? AND expires > ?')
    .bind(await quizHash(cookie), Date.now()).first();
}

const calendarScope='https://www.googleapis.com/auth/calendar.events.owned';

async function calendarKey(env) {
  const encoder=new TextEncoder();
  const material=await crypto.subtle.importKey('raw',encoder.encode(env.STUDY_GOOGLE_CLIENT_SECRET),'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:encoder.encode('ruang-belajar'),
    info:encoder.encode('calendar-refresh-token-v1')},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function sealCalendarToken(env,user,refresh) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encoder=new TextEncoder();
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(user)},await calendarKey(env),encoder.encode(refresh));
  return {iv:btoa(String.fromCharCode(...iv)),ciphertext:btoa(String.fromCharCode(...new Uint8Array(ciphertext)))};
}
async function calendarAccess(env,user,stored) {
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const key=await calendarKey(env);
  const refresh=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(stored.iv),
    additionalData:new TextEncoder().encode(user)},key,decode(stored.ciphertext)));
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({
    grant_type:'refresh_token',refresh_token:refresh,client_id:env.STUDY_GOOGLE_CLIENT_ID,client_secret:env.STUDY_GOOGLE_CLIENT_SECRET
  }),signal:AbortSignal.timeout(10000)});
  const token=await response.json();
  if(token.error==='invalid_grant')return '';
  if(!response.ok||typeof token.access_token!=='string')throw Error('calendar_token');
  return token.access_token;
}
const calendarApi='https://www.googleapis.com/calendar/v3/calendars/primary/events';
const witaDay = value=>new Date(Date.parse(value)+28800000).toISOString().slice(0,10);

async function studyCalendar(request,env,url,user) {
  const db=env.STUDY_ACCOUNTS_DB;
  if(request.headers.get('Origin')!==url.origin)return quizResponse({},403);
  const key='calendar:'+user;
  if(request.method==='DELETE'){
    await db.prepare(`UPDATE quiz_progress SET payload=json_remove(payload,'$.iv','$.ciphertext') WHERE user_id=?`).bind(key).run();
    return quizResponse({state:'disconnected'});
  }
  if(request.method==='PATCH'){
    const parsed=await readJsonBody(request,2048);
    if(parsed.error)return quizResponse({},parsed.error);
    const body=parsed.data;
    if(!body||typeof body.googleId!=='string'||!/^[\w@.-]{4,256}$/.test(body.googleId))return quizResponse({error:'invalid_id'},400);
    if(!/^\d{4}-\d\d-\d\d$/.test(body.fromDate||'')||!/^\d{4}-\d\d-\d\d$/.test(body.toDate||''))return quizResponse({error:'invalid_date'},400);
    const deltaDays=Math.round((Date.parse(body.toDate+'T00:00:00Z')-Date.parse(body.fromDate+'T00:00:00Z'))/86400000);
    if(!Number.isFinite(deltaDays)||Math.abs(deltaDays)>3660)return quizResponse({error:'invalid_delta'},400);
    const saved=await db.prepare('SELECT payload FROM quiz_progress WHERE user_id=?').bind(key).first();
    if(!saved)return quizResponse({state:'disconnected'},400);
    const stored=JSON.parse(saved.payload);
    if(!stored.ciphertext)return quizResponse({state:'disconnected'},400);
    const access=await calendarAccess(env,user,stored);
    if(!access)return quizResponse({state:'reconnect'},401);
    const headers={Authorization:'Bearer '+access,'Content-Type':'application/json'};
    let patchBody;
    if(body.allDay){
      const shiftDay=s=>new Date(Date.parse(s+'T00:00:00Z')+deltaDays*86400000).toISOString().slice(0,10);
      const startDay=shiftDay(body.startRaw&&/^\d{4}-\d\d-\d\d$/.test(body.startRaw)?body.startRaw:body.fromDate);
      const endDay=body.endRaw&&/^\d{4}-\d\d-\d\d$/.test(body.endRaw)?shiftDay(body.endRaw):new Date(Date.parse(startDay+'T00:00:00Z')+86400000).toISOString().slice(0,10);
      patchBody={start:{date:startDay},end:{date:endDay}};
    }else{
      const sMs=Date.parse(body.startRaw||''),eMs=Date.parse(body.endRaw||'');
      if(!Number.isFinite(sMs))return quizResponse({error:'invalid_start'},400);
      const shiftMs=deltaDays*86400000;
      const nextStart=new Date(sMs+shiftMs).toISOString();
      const nextEnd=new Date((Number.isFinite(eMs)?eMs:sMs+3600000)+shiftMs).toISOString();
      patchBody={start:{dateTime:nextStart},end:{dateTime:nextEnd}};
    }
    const resp=await fetch(calendarApi+'/'+encodeURIComponent(body.googleId),{method:'PATCH',headers,body:JSON.stringify(patchBody),signal:AbortSignal.timeout(8000)});
    if(!resp.ok)return quizResponse({error:'google_patch_failed',status:resp.status},resp.status===403||resp.status===404?resp.status:502);
    const updated=await resp.json();
    const outDate=updated.start?.date||(updated.start?.dateTime?witaDay(updated.start.dateTime):body.toDate);
    return quizResponse({ok:true,date:outDate,startRaw:updated.start?.dateTime||updated.start?.date||'',endRaw:updated.end?.dateTime||updated.end?.date||''});
  }
  if(request.method!=='POST')return quizResponse({},405);
  const saved=await db.prepare('SELECT payload FROM quiz_progress WHERE user_id=?').bind(key).first();
  if(!saved)return quizResponse({state:'disconnected'});
  // Serialize Google writes across devices without holding a database transaction over the network.
  await db.prepare('CREATE TABLE IF NOT EXISTS study_calendar_lock (id TEXT PRIMARY KEY, lease INTEGER NOT NULL)').bind().run();
  const lease=Date.now()+85000;
  const lock=await db.prepare('INSERT INTO study_calendar_lock VALUES (?,?) ON CONFLICT(id) DO UPDATE SET lease=excluded.lease WHERE lease<?')
    .bind(user,lease,Date.now()).run();
  if(!lock.meta.changes)return quizResponse({state:'busy'});
  try {
    const start=url.searchParams.get('date');
    if(!/^\d{4}-\d\d-\d\d$/.test(start||'')||!Number.isFinite(Date.parse(start)))return quizResponse({},400);
    const stored=JSON.parse(saved.payload);
    if(!stored.ciphertext)return quizResponse({state:'disconnected'});
    const access=await calendarAccess(env,user,stored);
    if(!access)return quizResponse({state:'reconnect'});
    const headers={Authorization:'Bearer '+access,'Content-Type':'application/json'};
    const call=(path='',method='GET',data)=>fetch(calendarApi+path,{method,headers,
      body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(5500)});
    const row=await db.prepare('SELECT revision,payload FROM quiz_progress WHERE user_id=?').bind('planner:'+user).first();
    const plan=row?JSON.parse(row.payload):{events:[],records:[]};
    const baseline=stored.entries||{};
    const local=new Map(plan.events.map(e=>[e.id,e]));
    let pulls=false,operations=0,more=false;
    const limits=new URLSearchParams({singleEvents:'true',orderBy:'startTime',maxResults:'250',
      timeMin:new Date(Date.parse(start)-7*86400000).toISOString(),timeMax:new Date(Date.parse(start)+43*86400000).toISOString()});
    const listed=await call('?'+limits);
    if(!listed.ok)return quizResponse({state:'google_error',status:listed.status});
    const page=await listed.json();
    const items=Array.isArray(page.items)?page.items:[];
    const byId=new Map(items.map(e=>[e.id,e]));
    const entries=Object.entries(baseline);
    for(const id of new Set([...local.keys(),...entries.map(([id])=>id)])){
      const event=local.get(id), prev=baseline[id];
      const googleId=prev?.id||'rb'+(await quizHash(user+':'+id)).slice(0,42);
      const value=event&&JSON.stringify(event);
      if(!event&&!prev)continue;
      if (operations>=10){more=true;break;}
      let remote=byId.get(googleId);
      if(prev&&!remote){
        // Only fetch outside the selected window if it may need a write.
        if(event&&value===prev.local&&event.date>=start&&event.date<=witaDay(new Date(Date.parse(start)+35*86400000).toISOString())&&!page.nextPageToken){
          const lookup=await call('/'+googleId);
          operations++;
          if(lookup.ok)remote=await lookup.json();
          else if(![404,410].includes(lookup.status))throw Error('calendar_lookup');
          else remote={status:'cancelled'};
        }
      }
      if(!event&&prev){
        const deletion=await call('/'+googleId,'DELETE');
        operations++;
        if(!deletion.ok&&![404,410].includes(deletion.status))throw Error('calendar_delete');
        delete baseline[id];byId.delete(googleId);
        continue;
      }
      if(prev&&value===prev.local){
        if(remote?.status==='cancelled'){
          local.delete(id);delete baseline[id];pulls=true;
        }else if(remote&&remote.etag!==prev.etag&&remote.start?.dateTime&&remote.end?.dateTime){
          const from=Date.parse(remote.start.dateTime),to=Date.parse(remote.end.dateTime);
          if(Number.isFinite(from)&&Number.isFinite(to)){
            const localTime=new Date(from+28800000).toISOString();
            const updated={...event,title:(remote.summary||'Kegiatan Google').slice(0,95),notes:(remote.description||'').slice(0,800),
              date:localTime.slice(0,10),time:localTime.slice(11,16),minutes:String(Math.max(1,Math.min(1440,Math.round((to-from)/60000))))};
            local.set(id,updated);baseline[id]={id:googleId,etag:remote.etag,local:JSON.stringify(updated)};pulls=true;
          }
        }
        continue;
      }
      const begins=Date.parse(event.date+'T'+event.time+':00+08:00');
      const body={summary:event.title,description:event.notes,start:{dateTime:new Date(begins).toISOString()},
        end:{dateTime:new Date(begins+Number(event.minutes)*60000).toISOString()},extendedProperties:{private:{ruangBelajar:id}}};
      let write=await call(prev?'/'+googleId:'',prev?'PATCH':'POST',prev?body:{id:googleId,...body});
      operations++;
      if(!prev&&write.status===409){write=await call('/'+googleId,'PATCH',body);operations++;}
      if(prev&&[404,410].includes(write.status)){
        local.delete(id);delete baseline[id];pulls=true;continue;
      }
      if(!write.ok)throw Error('calendar_write');
      const savedEvent=await write.json();
      baseline[id]={id:googleId,etag:savedEvent.etag,local:value};
    }
    if(pulls&&row){
      const next={events:[...local.values()],records:plan.records};
      if(!validPlanner({revision:row.revision,...next}))throw Error('calendar_data');
      const updated=await db.prepare('UPDATE quiz_progress SET payload=?,revision=revision+1 WHERE user_id=? AND revision=?')
        .bind(JSON.stringify(next),'planner:'+user,row.revision).run();
      if(!updated.meta.changes)return quizResponse({state:'busy'});
    }
    await db.prepare('UPDATE quiz_progress SET payload=? WHERE user_id=? AND payload=?')
      .bind(JSON.stringify({...stored,entries:baseline}),key,saved.payload).run();
    const events=items.filter(e=>!e.extendedProperties?.private?.ruangBelajar&&e.status!=='cancelled'&&(e.start?.date||e.start?.dateTime))
      .map(e=>({googleId:e.id||'',allDay:!e.start.dateTime,startRaw:e.start.dateTime||e.start.date||'',endRaw:e.end?.dateTime||e.end?.date||'',
        title:(e.summary||'Agenda Google').slice(0,150),date:e.start.date||witaDay(e.start.dateTime),
        time:e.start.dateTime?new Date(Date.parse(e.start.dateTime)+28800000).toISOString().slice(11,16):'',
        note:(e.description||'').slice(0,800),end:e.end?.dateTime||e.end?.date||'',
        href:typeof e.htmlLink==='string'&&e.htmlLink.startsWith('https://www.google.com/calendar/')?e.htmlLink:''}));
    return quizResponse({state:'connected',events,truncated:Boolean(page.nextPageToken),more,pulled:pulls,plannerRevision:(row?.revision??0)+Number(pulls)});
  } catch {
    return quizResponse({state:'error'},502);
  } finally {
    await db.prepare('DELETE FROM study_calendar_lock WHERE id=? AND lease=?').bind(user,lease).run();
  }
}

async function quizSignIn(request, env, url) {
  const loginPath = env.adminLoginPath ?? quizAccountPath;
  const redirectUri = env.STUDY_GOOGLE_ORIGIN + (env.adminCallbackPath ?? (loginPath + '/callback'));
  const flowCookie = env.flowCookieName ?? quizFlowCookie;
  const sessionCookie = env.sessionCookieName ?? quizSessionCookie;
  if (url.pathname.endsWith('/login')) {
    const state = quizRandom();
    const verifier = quizRandom();
    const challenge = btoa(String.fromCharCode(...await quizDigest(verifier)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const target = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    target.search = new URLSearchParams({
      client_id: env.STUDY_GOOGLE_CLIENT_ID, redirect_uri: redirectUri,
      response_type: 'code', scope: env.adminLoginPath?'openid email':'openid email profile', prompt: 'select_account',
      state, code_challenge: challenge, code_challenge_method: 'S256',
    });
    const calendar = !env.adminLoginPath && url.searchParams.get('calendar')==='1';
    if(calendar){
      if(!await quizUser(request,env.STUDY_ACCOUNTS_DB))return quizRedirect('/ruang-belajar/',[]);
      target.searchParams.append('access_type','offline');
      target.searchParams.set('prompt','consent select_account');
      target.searchParams.set('scope','openid email profile '+calendarScope);
    }
    const back = env.adminLoginPath ? '/admin/' : quizReturn(url.searchParams.get('return'));
    return quizRedirect(target.href, [quizCookieHeader(flowCookie, state + '.' + verifier + '.' + encodeURIComponent(back) + (calendar?'.calendar':''), 600)]);
  }
  const clear = quizCookieHeader(flowCookie, '', 0);
  const [state, verifier, returnTo, purpose] = quizCookie(request, flowCookie).split('.');
  const fail = () => quizRedirect(purpose==='calendar'?'/ruang-belajar/?calendar=denied':(env.adminLoginPath ? '/admin/' : quizPagePath) + '?login=failed', [clear]);
  const code = url.searchParams.get('code');
  if (!state || state !== url.searchParams.get('state') || !/^[a-f0-9]{64}$/.test(verifier ?? '') || !code) return fail();
  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        code, redirect_uri: redirectUri, grant_type: 'authorization_code', code_verifier: verifier,
        client_id: env.STUDY_GOOGLE_CLIENT_ID, client_secret: env.STUDY_GOOGLE_CLIENT_SECRET,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!tokenResponse.ok) return fail();
    const token = await tokenResponse.json();
    if (typeof token.access_token !== 'string') return fail();
    const account = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: 'Bearer ' + token.access_token }, signal: AbortSignal.timeout(8000),
    });
    if (!account.ok) return fail();
    const { sub, email, email_verified, name, picture } = await account.json();
    if (typeof sub !== 'string' || !/^[A-Za-z0-9_-]{1,255}$/.test(sub)) return fail();
    const user = await quizHash('google:' + sub);
    if(purpose==='calendar'&&!env.adminLoginPath){
      const existing=await quizUser(request,env.STUDY_ACCOUNTS_DB);
      if(existing?.user_id!==user || !String(token.scope||'').split(' ').includes(calendarScope) || typeof token.refresh_token!=='string')
        return quizRedirect('/ruang-belajar/?calendar=denied',[clear]);
      const encrypted=await sealCalendarToken(env,user,token.refresh_token);
      const db=env.STUDY_ACCOUNTS_DB,key='calendar:'+user;
      const old=await db.prepare('SELECT payload FROM quiz_progress WHERE user_id=?').bind(key).first();
      const payload=JSON.stringify({...encrypted,entries:old?JSON.parse(old.payload).entries:{}});
      await db.prepare(`INSERT INTO quiz_progress(user_id,revision,payload) VALUES(?,1,?)
        ON CONFLICT(user_id) DO UPDATE SET revision=revision+1,payload=excluded.payload`).bind(key,payload).run();
      return quizRedirect('/ruang-belajar/?calendar=connected',[clear]);
    }
    const verifiedEmail = email_verified === true && typeof email === 'string' && email.length <= 254
      ? /^([^@\s]+)@([^@\s]+)$/.exec(email) : null;
    const hint = verifiedEmail
      ? verifiedEmail[1].slice(0, 2) + '…@' + verifiedEmail[2] + ' · ' + user.slice(0, 8)
      : user.slice(0, 8);
    const session = quizRandom();
    const db = env.STUDY_ACCOUNTS_DB;
    const previous = quizCookie(request, sessionCookie);
    const identity = env.STUDY_ADMIN_OWNER && verifiedEmail && adminGmail(email)
      ? await quizHash(adminGmail(email)) : null;
    const insert = identity
      ? db.prepare('INSERT INTO quiz_login (token_hash, user_id, expires, account_hint, admin_email_hash) VALUES (?, ?, ?, ?, ?)')
        .bind(await quizHash(session), user, Date.now() + quizTTL * 1000, hint, identity)
      : db.prepare('INSERT INTO quiz_login (token_hash, user_id, expires, account_hint) VALUES (?, ?, ?, ?)')
        .bind(await quizHash(session), user, Date.now() + quizTTL * 1000, hint);
    const changes = [
      db.prepare('DELETE FROM quiz_login WHERE expires <= ? OR token_hash = ?').bind(Date.now(), await quizHash(previous)),
      insert,
    ];
    if (!env.adminLoginPath) {
      changes.push(db.prepare(`INSERT INTO quiz_progress(user_id,revision,payload) VALUES(?,1,?)
        ON CONFLICT(user_id) DO UPDATE SET revision=revision+1,payload=excluded.payload`)
        .bind('avatar:'+user,JSON.stringify({picture:studyPicture(picture)})));
    }
    if (identity && env.adminLoginPath) {
      await adminLoginStore(db);
      changes.push(db.prepare(`INSERT INTO admin_last_login(identity,time)
        SELECT ?,? WHERE ? = ? OR EXISTS(SELECT 1 FROM study_admin_access WHERE email_hash=?)
        ON CONFLICT(identity) DO UPDATE SET time=MAX(time,excluded.time)`).bind(
        identity,new Date().toISOString(),identity,await quizHash(adminGmail(env.STUDY_ADMIN_OWNER)),identity));
    }
    await db.batch(changes);
    if (identity && env.recordLocalAdminName) await env.recordLocalAdminName(await quizHash(session),
      typeof name === 'string' && name.trim() ? name.trim().slice(0, 120) : email.split('@')[0]);
    return quizRedirect(env.adminLoginPath ? '/admin/' : quizReturn(decodeURIComponent(returnTo ?? '')), [clear, quizCookieHeader(sessionCookie, session, quizTTL)]);
  } catch {
    return fail();
  }
}

function quizValidPackageVersion(key, version) {
  if (typeof version !== 'string') return false;
  if (packagePattern.test(key)) return version.startsWith(packageApi+'/'+key+':') && /^[a-f0-9-]{36}$/.test(version.split(':')[1]);
  if (quizPackageKeys.has(key)) return /^\/[a-z0-9-]+\.[a-f0-9]{12}\.json(?::[a-f0-9]{64})?$/.test(version);
  const id = /^impor-([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(key)?.[1];
  if (!id || !version.startsWith('/api/study-cbt/' + id + ':')) return false;
  return /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(version.split(':')[1]) &&
    version.split(':').length === 2;
}

function validDashboard(data) {
  const {profile, grades, revision} = data;
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  const field = value => typeof value === 'string' && value.length <= 40;
  // Empty scores and unfinished scales are valid drafts.
  const score = value => value === '' || ((typeof value === 'number' || field(value)) &&
    Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100);
  const list = (rows, count) => Array.isArray(rows) && rows.length > 0 && rows.length <= 100 &&
    rows.every(row => Array.isArray(row) && row.length === count && field(row[0]) && row.slice(1).every(score));
  return Number.isSafeInteger(revision) && revision >= 0 &&
    record(profile) && Object.keys(profile).length === 4 &&
    typeof profile.username === 'string' && /^[a-zA-Z0-9_.]{3,24}$/.test(profile.username) &&
    typeof profile.uni === 'string' && !!profile.uni.trim() && profile.uni.length <= 95 &&
    (profile.role === 'Mahasiswa'
      ? Number.isInteger(profile.semester) && profile.semester >= 1 && profile.semester <= 8
      : ['Koas', 'Dokter'].includes(profile.role) && profile.semester === null) &&
    record(grades) && Object.entries(grades).every(([block, grade]) =>
      /^[0-3]$/.test(block) && record(grade) && Object.keys(grade).length === 3 &&
      list(grade.rows, 3) && list(grade.scale, 2) && typeof grade.target === 'number' && score(grade.target));
}

function validPlanner({revision,events,records}) {
  const text=(v,max)=>typeof v==='string' && v.trim().length>0 && v.length<=max;
  const unique=(rows,key)=>new Set(rows.map(key)).size===rows.length;
  return Number.isSafeInteger(revision) && revision>=0 &&
    Array.isArray(events) && events.every(e=>e && Object.keys(e).length===8 &&
      typeof e.id==='string' && /^\d{1,20}$/.test(e.id) && ['Tugas','Kegiatan'].includes(e.kind) &&
      text(e.title,95) && typeof e.notes==='string' && e.notes.length<=800 && typeof e.done==='boolean' &&
      typeof e.date==='string' && /^\d{4}-\d\d-\d\d$/.test(e.date) && e.date>='1900-01-01' && e.date<='2100-12-31' &&
      Number.isFinite(Date.parse(e.date)) && new Date(e.date).toISOString().startsWith(e.date) &&
      typeof e.time==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(e.time) &&
      typeof e.minutes==='string' && /^\d{1,4}$/.test(e.minutes) && +e.minutes>=1 && +e.minutes<=1440) &&
    unique(events,e=>e.id) && Array.isArray(records) && records.every(r=>r && Object.keys(r).length===5 &&
      Number.isInteger(r.sem) && r.sem>=1 && r.sem<=8 && text(r.title,90) && text(r.code,16) &&
      Number.isInteger(r.credit) && r.credit>=1 && r.credit<=40 &&
      ['A','A−','B+','B','B−','C+','C','D+','D','E'].includes(r.letter)) &&
    unique(records,r=>r.sem+':'+r.code.trim().toUpperCase());
}

function quizValidProgress(data) {
  if (!data || typeof data !== 'object' || !Number.isSafeInteger(data.revision) || data.revision < 0 ||
      !data.sessions || typeof data.sessions !== 'object' || Array.isArray(data.sessions) ||
      !Array.isArray(data.history) || data.history.length > 10) return false;
  return Object.entries(data.sessions).every(([key, entry]) =>
    entry && quizValidPackageVersion(key, entry.version) &&
    (entry.state === null || (typeof entry.state === 'object' && !Array.isArray(entry.state))) &&
    (entry.totalXP === undefined || (Number.isSafeInteger(entry.totalXP) && entry.totalXP >= 0)) &&
    Number.isSafeInteger(entry.updated)) &&
    data.history.every(entry => entry && Number.isSafeInteger(entry.date) && entry.date >= 0 && entry.date < 8.64e15 &&
      typeof entry.packageLabel === 'string' && entry.packageLabel.length <= 150 &&
      ['Latihan', 'Simulasi CBT'].includes(entry.mode) && Number.isInteger(entry.score) && entry.score >= 0 && entry.score <= 100 &&
      typeof entry.weakest === 'string' && entry.weakest.length <= 240);
}

async function studyInbox(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS study_inbox (
    id INTEGER PRIMARY KEY, sender TEXT NOT NULL, kind TEXT NOT NULL,
    title TEXT NOT NULL, details TEXT NOT NULL, created INTEGER NOT NULL
  )`).run();
  await db.prepare('CREATE INDEX IF NOT EXISTS study_inbox_rate ON study_inbox(sender, created)').run();
}

async function submitStudyMessage(request, url, db, account) {
  if (!account) return quizResponse({},401);
  if (!db) return quizResponse({},503);
  if (request.method !== 'POST') return quizResponse({},405);
  if (request.headers.get('Origin') !== url.origin) return quizResponse({},403);
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json' ||
      !(Number(request.headers.get('Content-Length')) > 0 && Number(request.headers.get('Content-Length')) <= 12000))
    return quizResponse({},400);
  const data = await request.json().catch(()=>null);
  if (!['Fitur baru','Materi baru','Kritik dan saran'].includes(data?.kind) ||
      typeof data.title !== 'string' || typeof data.details !== 'string' ||
      !data.title.trim() || !data.details.trim() || data.title.length > 90 || data.details.length > 1500)
    return quizResponse({},400);
  await studyInbox(db);
  const now = Date.now();
  const sender = await quizHash('study-inbox:' + account.user_id);
  const result = await db.prepare(`INSERT INTO study_inbox(sender,kind,title,details,created)
    SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM study_inbox WHERE sender=? AND created>?) < 5`)
    .bind(sender,data.kind,data.title.trim(),data.details.trim(),now,sender,now-3600000).run();
  return result.meta.changes ? quizResponse({ok:true},201) : quizResponse({},429);
}

async function studyVisits(request, db, user, url) {
  const method = request.method;
  let publish;
  if (method === 'PUT') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({},403);
    if (request.headers.get('Content-Type') !== 'application/json' ||
        Number(request.headers.get('Content-Length')) > 256) return quizResponse({},400);
    const reader = request.body?.getReader();
    if (!reader) return quizResponse({},400);
    let size=0, body='';
    const decode=new TextDecoder();
    for (;;) {
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>256){await reader.cancel();return quizResponse({},400);}
      body+=decode.decode(value,{stream:true});
    }
    let payload;
    try { payload=JSON.parse(body+decode.decode()); } catch { return quizResponse({},400); }
    if (typeof payload?.publish !== 'boolean') return quizResponse({},400);
    publish = Number(payload.publish);
  } else if (method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({},403);
  } else return quizResponse({},405);
  await db.prepare(`CREATE TABLE IF NOT EXISTS study_visits (
    user_id TEXT PRIMARY KEY, last_day INTEGER NOT NULL, visits INTEGER NOT NULL,
    streak INTEGER NOT NULL, publish INTEGER NOT NULL DEFAULT 1
  )`).bind().run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS study_visits_order
    ON study_visits(publish,visits DESC,streak DESC,user_id)`).bind().run();
  const today = Math.floor((Date.now()+28800000)/86400000);
  await db.prepare(`INSERT INTO study_visits(user_id,last_day,visits,streak,publish)
    VALUES(?,?,1,1,COALESCE(?,1)) ON CONFLICT(user_id) DO UPDATE SET
    visits=visits+(excluded.last_day>last_day),
    streak=CASE WHEN excluded.last_day=last_day+1 THEN streak+1 WHEN excluded.last_day>last_day THEN 1 ELSE streak END,
    last_day=MAX(last_day,excluded.last_day),publish=COALESCE(?,publish)`)
    .bind(user,today,publish??null,publish??null).run();
  const {results} = await db.prepare(`SELECT v.user_id=? AS self,v.visits,
    CASE WHEN v.last_day>=? THEN v.streak ELSE 0 END AS streak,
    json_extract(d.payload,'$.profile.username') AS name,json_extract(a.payload,'$.picture') AS picture
    FROM study_visits v JOIN quiz_progress d ON d.user_id='dashboard:'||v.user_id
    LEFT JOIN quiz_progress a ON a.user_id='avatar:'||v.user_id
    WHERE v.publish=1 OR v.user_id=? ORDER BY v.visits DESC,streak DESC,v.user_id LIMIT 50`)
    .bind(user,today-1,user).all();
  const self = await db.prepare('SELECT visits,streak,publish FROM study_visits WHERE user_id=?').bind(user).first();
  return quizResponse({rows:results.map(r=>({...r,picture:studyPicture(r.picture)})),self});
}

const v3Banners = new Set(['orbit-bumi','galaksi-nebula','monitor-ekg','anatomi-tengkorak']);
const v3Frames = new Set(['none','api-streak','ki-petir','headphone','telinga-kucing','orbit-saturnus','stetoskop','ekg-maroon','mahkota-koroner']);
const v3Titles = new Set(['Mahasiswa Preklinik','Co-Ass / Koas','Dokter Umum','Pejuang OSCE','Fokus Hunter','Kontributor Komunitas']);
const v3Badges = new Set(['api-7','api-14','api-30','morning','night','fokus-5h','osce-1','contrib-1','contrib-3']);
const v3Categories = new Set(['KSI','KMS','KNP','MP II','Umum']);
const v3CbtBlocks = new Set(['ksi','knp','metpen']);

function validCommunityCbt(d) {
  if (!d || typeof d !== 'object') return null;
  const title = typeof d.title === 'string' ? d.title.trim() : '';
  const block = v3CbtBlocks.has(d.block) ? d.block : '';
  const visibility = d.visibility === 'private' ? 'private' : 'public';
  if (!title || title.length < 3 || title.length > 90 || !block || !Array.isArray(d.questions) || d.questions.length < 1 || d.questions.length > 100) return null;
  const questions = [];
  for (let i = 0; i < d.questions.length; i++) {
    const q = d.questions[i];
    const prompt = typeof q?.question === 'string' ? q.question.trim().slice(0, 800) : '';
    const opts = Array.isArray(q?.options) ? q.options.map(o => typeof o === 'string' ? o.trim().slice(0, 300) : '').filter(Boolean).slice(0, 5) : [];
    const correct = Number(q?.correct);
    const topic = typeof q?.topic === 'string' && q.topic.trim() ? q.topic.trim().slice(0, 80) : 'Umum';
    const explanation = typeof q?.explanation === 'string' && q.explanation.trim() ? q.explanation.trim().slice(0, 1200) : 'Dibuat oleh kontributor komunitas.';
    if (!prompt || opts.length < 2 || !Number.isInteger(correct) || correct < 0 || correct >= opts.length) return null;
    questions.push({ id: i + 1, topic, source: 'Komunitas', question: prompt, options: opts, correct, explanation });
  }
  return { title, block, visibility, questions };
}

async function studyCommunityCbtV3(request, db, user, url) {
  await ensureV3Tables(db);
  const prefix = quizAccountPath + '/community-cbt';
  const itemId = url.pathname.startsWith(prefix + '/') ? decodeURIComponent(url.pathname.slice(prefix.length + 1)) : '';
  if (request.method === 'GET') {
    if (itemId) {
      const row = await db.prepare('SELECT id, owner_id, block, title, questions_json, question_count, visibility, updated_at FROM study_community_cbt WHERE id=?').bind(itemId).first();
      if (!row || (row.visibility !== 'public' && row.owner_id !== user)) return quizResponse({ error: 'not_found' }, 404);
      const authorRow = await db.prepare("SELECT json_extract(payload,'$.profile.username') AS name FROM quiz_progress WHERE user_id=?").bind('dashboard:' + row.owner_id).first();
      return quizResponse({
        id: row.id, block: row.block, title: row.title, visibility: row.visibility,
        author: authorRow?.name || 'Medstud', isOwner: !!user && row.owner_id === user,
        version: 'comm-' + row.updated_at, questions: JSON.parse(row.questions_json),
      });
    }
    const { results } = await db.prepare(`
      SELECT c.id, c.owner_id, c.block, c.title, c.question_count, c.visibility, c.updated_at,
        json_extract(p.payload, '$.profile.username') AS author
      FROM study_community_cbt c
      LEFT JOIN quiz_progress p ON p.user_id = 'dashboard:' || c.owner_id
      WHERE c.visibility = 'public' OR c.owner_id = ?
      ORDER BY c.updated_at DESC LIMIT 80
    `).bind(user || '').all();
    return quizResponse({
      packages: results.map(r => ({
        id: r.id, block: r.block, title: r.title, count: r.question_count,
        visibility: r.visibility, author: r.author || 'Medstud',
        isOwner: !!user && r.owner_id === user, updatedAt: r.updated_at,
      })),
    });
  }
  if (!user) return quizResponse({}, 401);
  if (request.headers.get('Origin') !== url.origin) return quizResponse({}, 403);
  if (request.method === 'DELETE') {
    const targetId = itemId || url.searchParams.get('id') || '';
    if (!targetId) return quizResponse({}, 400);
    const del = await db.prepare('DELETE FROM study_community_cbt WHERE id=? AND owner_id=?').bind(targetId, user).run();
    return del.meta?.changes ? quizResponse({ ok: true }) : quizResponse({ error: 'not_found' }, 404);
  }
  if (request.method === 'POST' || request.method === 'PUT') {
    const parsed = await readJsonBody(request, 256 * 1024);
    if (parsed.error) return quizResponse({}, parsed.error);
    const clean = validCommunityCbt(parsed.data);
    if (!clean) return quizResponse({ error: 'invalid_package' }, 400);
    const reqId = typeof parsed.data?.id === 'string' && /^cbt-[a-z0-9-]{4,40}$/.test(parsed.data.id) ? parsed.data.id : '';
    const pkgId = reqId || ('cbt-' + quizRandom().slice(0, 16));
    const now = Date.now();
    if (reqId) {
      const owned = await db.prepare('SELECT owner_id FROM study_community_cbt WHERE id=?').bind(reqId).first();
      if (owned && owned.owner_id !== user) return quizResponse({ error: 'forbidden' }, 403);
    }
    await db.prepare(`INSERT INTO study_community_cbt(id,owner_id,block,title,questions_json,question_count,visibility,updated_at)
      VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
      block=excluded.block,title=excluded.title,questions_json=excluded.questions_json,
      question_count=excluded.question_count,visibility=excluded.visibility,updated_at=excluded.updated_at`)
      .bind(pkgId, user, clean.block, clean.title, JSON.stringify(clean.questions), clean.questions.length, clean.visibility, now).run();
    const authorRow = await db.prepare("SELECT json_extract(payload,'$.profile.username') AS name FROM quiz_progress WHERE user_id=?").bind('dashboard:' + user).first();
    return quizResponse({ ok: true, id: pkgId, block: clean.block, title: clean.title, count: clean.questions.length, visibility: clean.visibility, author: authorRow?.name || 'Medstud', isOwner: true }, reqId ? 200 : 201);
  }
  return quizResponse({}, 405);
}

async function readJsonBody(request, maxBytes) {
  const ct = (request.headers.get('Content-Type') || '').split(';')[0].trim();
  if (ct !== 'application/json') return { error: 415 };
  if (Number(request.headers.get('Content-Length') || 0) > maxBytes) return { error: 413 };
  const reader = request.body?.getReader();
  if (!reader) return { error: 400 };
  let size = 0, text = '';
  const decode = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); return { error: 413 }; }
    text += decode.decode(value, { stream: true });
  }
  try { return { data: JSON.parse(text + decode.decode()) }; } catch { return { error: 400 }; }
}

async function ensureV3Tables(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS study_visits (
      user_id TEXT PRIMARY KEY, last_day INTEGER NOT NULL, visits INTEGER NOT NULL,
      streak INTEGER NOT NULL, publish INTEGER NOT NULL DEFAULT 1
    )`).bind(),
    db.prepare(`CREATE TABLE IF NOT EXISTS study_profile_custom (
      user_id TEXT PRIMARY KEY, banner TEXT NOT NULL DEFAULT 'orbit-bumi',
      frame TEXT NOT NULL DEFAULT 'none', title TEXT NOT NULL DEFAULT 'Mahasiswa Preklinik',
      bio TEXT NOT NULL DEFAULT '',
      pinned_badges TEXT NOT NULL DEFAULT '[]', updated_at INTEGER NOT NULL
    )`).bind(),
    db.prepare(`CREATE TABLE IF NOT EXISTS study_focus_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, mode TEXT NOT NULL,
      minutes INTEGER NOT NULL, wita_day INTEGER NOT NULL, wita_hour INTEGER NOT NULL,
      block_idx INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
    )`).bind(),
    db.prepare(`CREATE TABLE IF NOT EXISTS study_flashcard_decks (
      id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, title TEXT NOT NULL,
      category TEXT NOT NULL, visibility TEXT NOT NULL DEFAULT 'private',
      cards_json TEXT NOT NULL, card_count INTEGER NOT NULL,
      learners_count INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL
    )`).bind(),
    db.prepare(`CREATE TABLE IF NOT EXISTS study_flashcard_progress (
      user_id TEXT NOT NULL, deck_id TEXT NOT NULL, progress_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL, PRIMARY KEY(user_id, deck_id)
    )`).bind(),
    db.prepare(`CREATE TABLE IF NOT EXISTS study_presence (
      user_id TEXT PRIMARY KEY, mode TEXT NOT NULL DEFAULT 'online',
      last_seen INTEGER NOT NULL DEFAULT 0
    )`).bind(),
    db.prepare(`CREATE TABLE IF NOT EXISTS study_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, thread_key TEXT NOT NULL,
      sender_id TEXT NOT NULL, recipient_id TEXT NOT NULL,
      body TEXT NOT NULL, created_at INTEGER NOT NULL, read_at INTEGER
    )`).bind(),
    db.prepare(`CREATE TABLE IF NOT EXISTS study_community_cbt (
      id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, block TEXT NOT NULL,
      title TEXT NOT NULL, questions_json TEXT NOT NULL,
      question_count INTEGER NOT NULL, visibility TEXT NOT NULL DEFAULT 'public',
      updated_at INTEGER NOT NULL
    )`).bind(),
  ]);
  await db.batch([
    db.prepare(`CREATE INDEX IF NOT EXISTS study_focus_user_day ON study_focus_sessions(user_id, wita_day)`).bind(),
    db.prepare(`CREATE INDEX IF NOT EXISTS study_decks_vis ON study_flashcard_decks(visibility, updated_at DESC)`).bind(),
    db.prepare(`CREATE INDEX IF NOT EXISTS study_msg_thread ON study_messages(thread_key, id DESC)`).bind(),
    db.prepare(`CREATE INDEX IF NOT EXISTS study_msg_recipient ON study_messages(recipient_id, read_at)`).bind(),
    db.prepare(`CREATE INDEX IF NOT EXISTS study_cbt_vis ON study_community_cbt(visibility, updated_at DESC)`).bind(),
  ]);
  try {
    await db.prepare("ALTER TABLE study_profile_custom ADD COLUMN bio TEXT NOT NULL DEFAULT ''").bind().run();
  } catch {}
}

const v3PresenceModes = new Set(['online', 'focus', 'invisible']);

function computePresenceStatus(mode, lastSeen, now = Date.now()) {
  if (mode === 'invisible') return 'offline';
  const age = now - Number(lastSeen || 0);
  if (!lastSeen || age > 10 * 60 * 1000) return 'offline';
  if (age > 3 * 60 * 1000) return 'idle';
  return mode === 'focus' ? 'focus' : 'online';
}

function unlockedFramesFor(stats) {
  const list = ['none', 'telinga-kucing', 'orbit-saturnus', 'stetoskop'];
  if ((stats?.focusMinutes || 0) >= 300) list.push('headphone');
  if ((stats?.streak || 0) >= 30) list.push('api-streak');
  if ((stats?.focusMinutes || 0) >= 600) list.push('ki-petir');
  if ((stats?.publicDecks || 0) >= 3) list.push('ekg-maroon');
  if ((stats?.publicDecks || 0) >= 5) list.push('mahkota-koroner');
  return list;
}

function sanitizeFrameFor(frame, stats) {
  const f = v3Frames.has(frame) ? frame : 'none';
  return unlockedFramesFor(stats).includes(f) ? f : 'none';
}

function witaNow() {
  const shifted = new Date(Date.now() + 28800000);
  return {
    day: Math.floor(shifted.getTime() / 86400000),
    hour: shifted.getUTCHours(),
  };
}

function parseBadgesJson(raw) {
  try {
    const arr = JSON.parse(raw || '[]');
    return Array.isArray(arr) ? arr.filter(b => v3Badges.has(b)).slice(0, 3) : [];
  } catch { return []; }
}

async function computeUserStats(db, targetUserId, today) {
  const [visit, focusAll, focusWeek, focusHours, deckAgg] = await Promise.all([
    db.prepare('SELECT visits, streak, last_day, publish FROM study_visits WHERE user_id=?').bind(targetUserId).first(),
    db.prepare('SELECT COALESCE(SUM(minutes),0) AS mins, COUNT(*) AS sessions FROM study_focus_sessions WHERE user_id=?').bind(targetUserId).first(),
    db.prepare('SELECT COALESCE(SUM(minutes),0) AS mins FROM study_focus_sessions WHERE user_id=? AND wita_day>=?').bind(targetUserId, today - 6).first(),
    db.prepare('SELECT SUM(CASE WHEN wita_hour<6 THEN 1 ELSE 0 END) AS morning, SUM(CASE WHEN wita_hour>=23 THEN 1 ELSE 0 END) AS night FROM study_focus_sessions WHERE user_id=?').bind(targetUserId).first(),
    db.prepare("SELECT COUNT(*) AS decks, COALESCE(SUM(card_count),0) AS cards, COALESCE(SUM(learners_count),0) AS learners FROM study_flashcard_decks WHERE owner_id=? AND visibility='public'").bind(targetUserId).first(),
  ]);
  const streak = visit && visit.last_day >= today - 1 ? visit.streak : 0;
  const visits = visit?.visits || 0;
  const focusMinutes = focusAll?.mins || 0;
  const focusWeekMinutes = focusWeek?.mins || 0;
  const publicDecks = deckAgg?.decks || 0;
  const publicCards = deckAgg?.cards || 0;
  const learners = deckAgg?.learners || 0;
  const morning = focusHours?.morning || 0;
  const night = focusHours?.night || 0;
  const unlockedBadges = [];
  if (streak >= 7) unlockedBadges.push('api-7');
  if (streak >= 14) unlockedBadges.push('api-14');
  if (streak >= 30) unlockedBadges.push('api-30');
  if (morning >= 1) unlockedBadges.push('morning');
  if (night >= 1) unlockedBadges.push('night');
  if (focusMinutes >= 300) unlockedBadges.push('fokus-5h');
  if (visits >= 3) unlockedBadges.push('osce-1');
  if (publicDecks >= 1) unlockedBadges.push('contrib-1');
  if (publicDecks >= 3) unlockedBadges.push('contrib-3');
  const base = { visits, streak, publish: visit ? visit.publish : 1, focusMinutes, focusWeekMinutes, focusSessions: focusAll?.sessions || 0, publicDecks, publicCards, learners, unlockedBadges };
  return { ...base, unlockedFrames: unlockedFramesFor(base) };
}

async function studyLeaderboard(request, db, user, url) {
  if (request.method !== 'GET') return quizResponse({}, 405);
  await ensureV3Tables(db);
  const tab = ['active', 'focus', 'contrib'].includes(url.searchParams.get('tab')) ? url.searchParams.get('tab') : 'active';
  const period = url.searchParams.get('period') === 'all' ? 'all' : 'week';
  const { day: today } = witaNow();
  await db.prepare(`INSERT INTO study_visits(user_id,last_day,visits,streak,publish)
    VALUES(?,?,1,1,1) ON CONFLICT(user_id) DO UPDATE SET
    visits=visits+(excluded.last_day>last_day),
    streak=CASE WHEN excluded.last_day=last_day+1 THEN streak+1 WHEN excluded.last_day>last_day THEN 1 ELSE streak END,
    last_day=MAX(last_day,excluded.last_day)`).bind(user, today).run();
  const focusSince = period === 'week' ? today - 6 : 0;
  const { results } = await db.prepare(`
    SELECT
      v.user_id,
      v.user_id = ? AS self,
      v.visits,
      CASE WHEN v.last_day >= ? THEN v.streak ELSE 0 END AS streak,
      v.publish,
      json_extract(d.payload, '$.profile.username') AS name,
      json_extract(d.payload, '$.profile.uni') AS uni,
      json_extract(a.payload, '$.picture') AS picture,
      COALESCE(c.banner, 'orbit-bumi') AS banner,
      COALESCE(c.frame, 'none') AS frame,
      COALESCE(c.title, 'Mahasiswa Preklinik') AS title,
      COALESCE(c.pinned_badges, '[]') AS pinned_badges,
      COALESCE(pr.mode, 'online') AS presence_mode,
      COALESCE(pr.last_seen, 0) AS last_seen,
      COALESCE((SELECT SUM(minutes) FROM study_focus_sessions fs WHERE fs.user_id = v.user_id AND fs.wita_day >= ?), 0) AS focus_minutes,
      COALESCE((SELECT SUM(minutes) FROM study_focus_sessions fs WHERE fs.user_id = v.user_id), 0) AS focus_total,
      COALESCE((SELECT COUNT(*) FROM study_flashcard_decks fd WHERE fd.owner_id = v.user_id AND fd.visibility = 'public'), 0) AS public_decks,
      COALESCE((SELECT SUM(card_count) FROM study_flashcard_decks fd WHERE fd.owner_id = v.user_id AND fd.visibility = 'public'), 0) AS public_cards,
      COALESCE((SELECT SUM(learners_count) FROM study_flashcard_decks fd WHERE fd.owner_id = v.user_id AND fd.visibility = 'public'), 0) AS learners
    FROM study_visits v
    JOIN quiz_progress d ON d.user_id = 'dashboard:' || v.user_id
    LEFT JOIN quiz_progress a ON a.user_id = 'avatar:' || v.user_id
    LEFT JOIN study_profile_custom c ON c.user_id = v.user_id
    LEFT JOIN study_presence pr ON pr.user_id = v.user_id
    WHERE v.publish = 1 OR v.user_id = ?
    LIMIT 100
  `).bind(user, today - 1, focusSince, user).all();
  const now = Date.now();
  const rows = results
    .filter(r => r.name)
    .map(r => {
      const st = { visits: Number(r.visits || 0), streak: Number(r.streak || 0), focusMinutes: Number(r.focus_total || 0), publicDecks: Number(r.public_decks || 0) };
      return {
        self: !!r.self,
        name: String(r.name),
        uni: String(r.uni || ''),
        picture: studyPicture(r.picture),
        banner: v3Banners.has(r.banner) ? r.banner : 'orbit-bumi',
        frame: sanitizeFrameFor(r.frame, st),
        title: v3Titles.has(r.title) ? r.title : 'Mahasiswa Preklinik',
        badges: parseBadgesJson(r.pinned_badges),
        status: computePresenceStatus(r.presence_mode, r.last_seen, now),
        lastSeen: r.presence_mode === 'invisible' ? 0 : Number(r.last_seen || 0),
        visits: st.visits,
        streak: st.streak,
        focusMinutes: Number(r.focus_minutes || 0),
        publicDecks: st.publicDecks,
        publicCards: Number(r.public_cards || 0),
        learners: Number(r.learners || 0),
      };
    });
  if (tab === 'focus') {
    rows.sort((a, b) => b.focusMinutes - a.focusMinutes || b.streak - a.streak || b.visits - a.visits);
  } else if (tab === 'contrib') {
    rows.sort((a, b) => b.publicDecks - a.publicDecks || b.publicCards - a.publicCards || b.learners - a.learners || b.visits - a.visits);
  } else {
    rows.sort((a, b) => b.visits - a.visits || b.streak - a.streak || b.focusMinutes - a.focusMinutes);
  }
  const selfRow = await db.prepare('SELECT visits, streak, publish FROM study_visits WHERE user_id=?').bind(user).first();
  return quizResponse({ tab, period, rows: rows.slice(0, 50), self: selfRow || { visits: 1, streak: 1, publish: 1 } });
}

async function studyProfileV3(request, db, user, url) {
  await ensureV3Tables(db);
  const { day: today } = witaNow();
  if (request.method === 'GET') {
    const targetUsername = (url.searchParams.get('user') || '').trim();
    let targetUserId = user;
    if (targetUsername) {
      const found = await db.prepare(
        "SELECT substr(user_id, 11) AS uid FROM quiz_progress WHERE user_id LIKE 'dashboard:%' AND lower(json_extract(payload, '$.profile.username')) = lower(?) LIMIT 1"
      ).bind(targetUsername).first();
      if (!found?.uid) return quizResponse({ error: 'not_found' }, 404);
      targetUserId = found.uid;
    }
    const isSelf = targetUserId === user;
    const [dashRow, avatarRow, customRow, presRow, stats] = await Promise.all([
      db.prepare('SELECT payload FROM quiz_progress WHERE user_id=?').bind('dashboard:' + targetUserId).first(),
      db.prepare('SELECT payload FROM quiz_progress WHERE user_id=?').bind('avatar:' + targetUserId).first(),
      db.prepare('SELECT banner, frame, title, bio, pinned_badges FROM study_profile_custom WHERE user_id=?').bind(targetUserId).first(),
      db.prepare('SELECT mode, last_seen FROM study_presence WHERE user_id=?').bind(targetUserId).first(),
      computeUserStats(db, targetUserId, today),
    ]);
    if (!isSelf && stats.publish === 0) return quizResponse({ error: 'private' }, 403);
    const profileData = dashRow ? JSON.parse(dashRow.payload)?.profile : null;
    const avatarData = avatarRow ? JSON.parse(avatarRow.payload) : null;
    const { results: decks } = await db.prepare(
      "SELECT id, title, category, card_count, learners_count, updated_at FROM study_flashcard_decks WHERE owner_id=? AND visibility='public' ORDER BY updated_at DESC LIMIT 20"
    ).bind(targetUserId).all();
    const safeFrame = sanitizeFrameFor(customRow?.frame, stats);
    const safeBadges = parseBadgesJson(customRow?.pinned_badges).filter(b => stats.unlockedBadges.includes(b));
    const pMode = presRow && v3PresenceModes.has(presRow.mode) ? presRow.mode : 'online';
    const pStatus = computePresenceStatus(pMode, presRow?.last_seen);
    return quizResponse({
      isSelf,
      username: profileData?.username || 'Medstud',
      uni: profileData?.uni || '',
      role: profileData?.role || 'Mahasiswa',
      picture: studyPicture(avatarData?.picture),
      banner: customRow && v3Banners.has(customRow.banner) ? customRow.banner : 'orbit-bumi',
      frame: safeFrame,
      title: customRow && v3Titles.has(customRow.title) ? customRow.title : 'Mahasiswa Preklinik',
      bio: typeof customRow?.bio === 'string' ? customRow.bio.trim().slice(0, 160) : '',
      pinnedBadges: safeBadges,
      showInLeaderboard: !!stats.publish,
      presenceMode: isSelf ? pMode : undefined,
      status: pStatus,
      lastSeen: pMode === 'invisible' ? 0 : Number(presRow?.last_seen || 0),
      stats,
      publicDecks: decks.map(d => ({ id: d.id, title: d.title, category: d.category, cardCount: d.card_count, learnersCount: d.learners_count, updatedAt: d.updated_at })),
    });
  }
  if (request.method === 'PUT') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({}, 403);
    const parsed = await readJsonBody(request, 4096);
    if (parsed.error) return quizResponse({}, parsed.error);
    const d = parsed.data || {};
    const [stats, existing] = await Promise.all([
      computeUserStats(db, user, today),
      db.prepare('SELECT banner, frame, title, bio, pinned_badges FROM study_profile_custom WHERE user_id=?').bind(user).first(),
    ]);
    const banner = 'banner' in d
      ? (v3Banners.has(d.banner) ? d.banner : 'orbit-bumi')
      : (existing && v3Banners.has(existing.banner) ? existing.banner : 'orbit-bumi');
    const reqFrame = 'frame' in d
      ? (v3Frames.has(d.frame) ? d.frame : 'none')
      : sanitizeFrameFor(existing?.frame, stats);
    if ('frame' in d && !stats.unlockedFrames.includes(reqFrame)) {
      return quizResponse({ error: 'frame_locked', unlockedFrames: stats.unlockedFrames }, 403);
    }
    const title = 'title' in d
      ? (v3Titles.has(d.title) ? d.title : 'Mahasiswa Preklinik')
      : (existing && v3Titles.has(existing.title) ? existing.title : 'Mahasiswa Preklinik');
    const rawBio = 'bio' in d ? String(d.bio ?? '') : String(existing?.bio ?? '');
    const bio = rawBio.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
    const reqBadges = 'pinnedBadges' in d
      ? (Array.isArray(d.pinnedBadges) ? [...new Set(d.pinnedBadges.filter(b => v3Badges.has(b)))].slice(0, 3) : [])
      : parseBadgesJson(existing?.pinned_badges);
    const pinned = reqBadges.filter(b => stats.unlockedBadges.includes(b));
    const show = typeof d.showInLeaderboard === 'boolean' ? Number(d.showInLeaderboard) : null;
    await db.prepare(`INSERT INTO study_profile_custom(user_id,banner,frame,title,bio,pinned_badges,updated_at)
      VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET
      banner=excluded.banner,frame=excluded.frame,title=excluded.title,bio=excluded.bio,pinned_badges=excluded.pinned_badges,updated_at=excluded.updated_at`)
      .bind(user, banner, reqFrame, title, bio, JSON.stringify(pinned), Date.now()).run();
    if (show !== null) {
      await db.prepare('UPDATE study_visits SET publish=? WHERE user_id=?').bind(show, user).run();
    }
    return quizResponse({ ok: true, banner, frame: reqFrame, title, bio, pinnedBadges: pinned, showInLeaderboard: show !== null ? show !== 0 : !!stats.publish });
  }
  return quizResponse({}, 405);
}

async function studyPresenceV3(request, db, user, url) {
  await ensureV3Tables(db);
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({}, 403);
    let mode = null;
    if ((request.headers.get('Content-Type') || '').startsWith('application/json')) {
      const parsed = await readJsonBody(request, 512);
      if (!parsed.error && parsed.data && v3PresenceModes.has(parsed.data.mode)) mode = parsed.data.mode;
    }
    const now = Date.now();
    if (mode) {
      await db.prepare(`INSERT INTO study_presence(user_id,mode,last_seen) VALUES(?,?,?)
        ON CONFLICT(user_id) DO UPDATE SET mode=excluded.mode,last_seen=excluded.last_seen`).bind(user, mode, now).run();
    } else {
      await db.prepare(`INSERT INTO study_presence(user_id,mode,last_seen) VALUES(?,'online',?)
        ON CONFLICT(user_id) DO UPDATE SET last_seen=excluded.last_seen`).bind(user, now).run();
    }
    const [row, unread] = await Promise.all([
      db.prepare('SELECT mode, last_seen FROM study_presence WHERE user_id=?').bind(user).first(),
      db.prepare('SELECT COUNT(*) AS n FROM study_messages WHERE recipient_id=? AND read_at IS NULL').bind(user).first(),
    ]);
    const effMode = row && v3PresenceModes.has(row.mode) ? row.mode : 'online';
    return quizResponse({ ok: true, mode: effMode, status: computePresenceStatus(effMode, row?.last_seen, now), unreadCount: Number(unread?.n || 0) });
  }
  return quizResponse({}, 405);
}

async function studyMessagesV3(request, db, user, url) {
  await ensureV3Tables(db);
  const threadKeyFor = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  const findUidByName = async username => {
    const found = await db.prepare(
      "SELECT substr(user_id, 11) AS uid, json_extract(payload,'$.profile.username') AS name, json_extract(payload,'$.profile.uni') AS uni FROM quiz_progress WHERE user_id LIKE 'dashboard:%' AND lower(json_extract(payload, '$.profile.username')) = lower(?) LIMIT 1"
    ).bind(username).first();
    return found?.uid ? found : null;
  };
  if (request.method === 'GET') {
    const peerName = (url.searchParams.get('user') || '').trim();
    const now = Date.now();
    if (peerName) {
      const peer = await findUidByName(peerName);
      if (!peer || peer.uid === user) return quizResponse({ error: 'not_found' }, 404);
      const tkey = threadKeyFor(user, peer.uid);
      await db.prepare('UPDATE study_messages SET read_at=? WHERE thread_key=? AND recipient_id=? AND read_at IS NULL')
        .bind(now, tkey, user).run();
      const [msgsRes, avatarRow, customRow, presRow, peerStats] = await Promise.all([
        db.prepare('SELECT id, sender_id, body, created_at, read_at FROM study_messages WHERE thread_key=? ORDER BY id DESC LIMIT 60').bind(tkey).all(),
        db.prepare('SELECT payload FROM quiz_progress WHERE user_id=?').bind('avatar:' + peer.uid).first(),
        db.prepare('SELECT frame, title FROM study_profile_custom WHERE user_id=?').bind(peer.uid).first(),
        db.prepare('SELECT mode, last_seen FROM study_presence WHERE user_id=?').bind(peer.uid).first(),
        computeUserStats(db, peer.uid, witaNow().day),
      ]);
      const pMode = presRow && v3PresenceModes.has(presRow.mode) ? presRow.mode : 'online';
      return quizResponse({
        peer: {
          username: peer.name,
          uni: peer.uni || '',
          title: customRow && v3Titles.has(customRow.title) ? customRow.title : 'Mahasiswa Preklinik',
          picture: studyPicture(avatarRow ? JSON.parse(avatarRow.payload)?.picture : ''),
          frame: sanitizeFrameFor(customRow?.frame, peerStats),
          status: computePresenceStatus(pMode, presRow?.last_seen, now),
          lastSeen: pMode === 'invisible' ? 0 : Number(presRow?.last_seen || 0),
        },
        messages: msgsRes.results.reverse().map(m => ({
          id: m.id,
          fromSelf: m.sender_id === user,
          body: m.body,
          createdAt: m.created_at,
          read: !!m.read_at,
        })),
      });
    }
    const { results } = await db.prepare(`
      SELECT m.thread_key, m.body, m.created_at, m.sender_id, m.recipient_id,
        CASE WHEN m.sender_id = ? THEN m.recipient_id ELSE m.sender_id END AS peer_id,
        (SELECT COUNT(*) FROM study_messages u WHERE u.thread_key = m.thread_key AND u.recipient_id = ? AND u.read_at IS NULL) AS unread
      FROM study_messages m
      WHERE m.id IN (
        SELECT MAX(id) FROM study_messages WHERE sender_id = ? OR recipient_id = ? GROUP BY thread_key
      )
      ORDER BY m.created_at DESC LIMIT 30
    `).bind(user, user, user, user).all();
    const threads = [];
    let totalUnread = 0;
    for (const r of results) {
      const [dashRow, avatarRow, customRow, presRow, peerStats] = await Promise.all([
        db.prepare('SELECT payload FROM quiz_progress WHERE user_id=?').bind('dashboard:' + r.peer_id).first(),
        db.prepare('SELECT payload FROM quiz_progress WHERE user_id=?').bind('avatar:' + r.peer_id).first(),
        db.prepare('SELECT frame FROM study_profile_custom WHERE user_id=?').bind(r.peer_id).first(),
        db.prepare('SELECT mode, last_seen FROM study_presence WHERE user_id=?').bind(r.peer_id).first(),
        computeUserStats(db, r.peer_id, witaNow().day),
      ]);
      const prof = dashRow ? JSON.parse(dashRow.payload)?.profile : null;
      if (!prof?.username) continue;
      const pMode = presRow && v3PresenceModes.has(presRow.mode) ? presRow.mode : 'online';
      const unread = Number(r.unread || 0);
      totalUnread += unread;
      threads.push({
        username: prof.username,
        picture: studyPicture(avatarRow ? JSON.parse(avatarRow.payload)?.picture : ''),
        frame: sanitizeFrameFor(customRow?.frame, peerStats),
        status: computePresenceStatus(pMode, presRow?.last_seen, now),
        lastSeen: pMode === 'invisible' ? 0 : Number(presRow?.last_seen || 0),
        lastBody: r.body,
        fromSelf: r.sender_id === user,
        lastAt: r.created_at,
        unreadCount: unread,
      });
    }
    return quizResponse({ threads, totalUnread });
  }
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({}, 403);
    const parsed = await readJsonBody(request, 2048);
    if (parsed.error) return quizResponse({}, parsed.error);
    const to = typeof parsed.data?.to === 'string' ? parsed.data.to.trim() : '';
    const body = typeof parsed.data?.body === 'string' ? parsed.data.body.trim().slice(0, 600) : '';
    if (!to || !body) return quizResponse({ error: 'invalid_message' }, 400);
    const peer = await findUidByName(to);
    if (!peer || peer.uid === user) return quizResponse({ error: 'not_found' }, 404);
    const now = Date.now();
    const recent = await db.prepare('SELECT COUNT(*) AS n FROM study_messages WHERE sender_id=? AND created_at>?').bind(user, now - 300000).first();
    if ((recent?.n || 0) >= 30) return quizResponse({ error: 'rate_limited' }, 429);
    const tkey = threadKeyFor(user, peer.uid);
    const res = await db.prepare('INSERT INTO study_messages(thread_key,sender_id,recipient_id,body,created_at) VALUES(?,?,?,?,?)')
      .bind(tkey, user, peer.uid, body, now).run();
    await db.prepare(`INSERT INTO study_presence(user_id,mode,last_seen) VALUES(?,'online',?)
      ON CONFLICT(user_id) DO UPDATE SET last_seen=excluded.last_seen`).bind(user, now).run();
    return quizResponse({ ok: true, message: { id: res.meta?.last_row_id || now, fromSelf: true, body, createdAt: now, read: false } }, 201);
  }
  return quizResponse({}, 405);
}

async function studyFocusV3(request, db, user, url) {
  await ensureV3Tables(db);
  const { day: today, hour } = witaNow();
  if (request.method === 'GET') {
    const [todayRow, weekRow, totalRow, rankRow] = await Promise.all([
      db.prepare('SELECT COALESCE(SUM(minutes),0) AS mins, COUNT(*) AS sessions FROM study_focus_sessions WHERE user_id=? AND wita_day=?').bind(user, today).first(),
      db.prepare('SELECT COALESCE(SUM(minutes),0) AS mins FROM study_focus_sessions WHERE user_id=? AND wita_day>=?').bind(user, today - 6).first(),
      db.prepare('SELECT COALESCE(SUM(minutes),0) AS mins FROM study_focus_sessions WHERE user_id=?').bind(user).first(),
      db.prepare(`SELECT COUNT(*)+1 AS rank FROM (
        SELECT user_id, SUM(minutes) AS mins FROM study_focus_sessions WHERE wita_day>=? GROUP BY user_id
      ) WHERE mins > COALESCE((SELECT SUM(minutes) FROM study_focus_sessions WHERE user_id=? AND wita_day>=?), 0)`).bind(today - 6, user, today - 6).first(),
    ]);
    return quizResponse({
      todayMinutes: todayRow?.mins || 0,
      todaySessions: todayRow?.sessions || 0,
      weekMinutes: weekRow?.mins || 0,
      totalMinutes: totalRow?.mins || 0,
      weekRank: rankRow?.rank || 1,
    });
  }
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({}, 403);
    const parsed = await readJsonBody(request, 1024);
    if (parsed.error) return quizResponse({}, parsed.error);
    const mode = ['pomodoro', 'deepwork', 'custom'].includes(parsed.data?.mode) ? parsed.data.mode : 'pomodoro';
    const minutes = Math.round(Number(parsed.data?.minutes));
    const blockIdx = Number.isInteger(parsed.data?.blockIdx) && parsed.data.blockIdx >= 0 && parsed.data.blockIdx <= 3 ? parsed.data.blockIdx : 0;
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 180) return quizResponse({ error: 'invalid_minutes' }, 400);
    await db.prepare('INSERT INTO study_focus_sessions(user_id,mode,minutes,wita_day,wita_hour,block_idx,created_at) VALUES(?,?,?,?,?,?,?)')
      .bind(user, mode, minutes, today, hour, blockIdx, Date.now()).run();
    const todayRow = await db.prepare('SELECT COALESCE(SUM(minutes),0) AS mins, COUNT(*) AS sessions FROM study_focus_sessions WHERE user_id=? AND wita_day=?').bind(user, today).first();
    const weekRow = await db.prepare('SELECT COALESCE(SUM(minutes),0) AS mins FROM study_focus_sessions WHERE user_id=? AND wita_day>=?').bind(user, today - 6).first();
    return quizResponse({ ok: true, todayMinutes: todayRow?.mins || 0, todaySessions: todayRow?.sessions || 0, weekMinutes: weekRow?.mins || 0 });
  }
  return quizResponse({}, 405);
}

function validFlashcardDeck(d) {
  if (!d || typeof d !== 'object') return null;
  const title = typeof d.title === 'string' ? d.title.trim() : '';
  const category = v3Categories.has(d.category) ? d.category : 'KSI';
  const visibility = d.visibility === 'public' ? 'public' : 'private';
  if (!title || title.length > 90 || !Array.isArray(d.cards) || d.cards.length > 200) return null;
  const cards = [];
  for (const c of d.cards) {
    const front = typeof c?.front === 'string' ? c.front.trim().slice(0, 500) : '';
    const back = typeof c?.back === 'string' ? c.back.trim().slice(0, 500) : '';
    if (front && back) cards.push({ front, back });
  }
  return { title, category, visibility, cards };
}

async function studyFlashcardsV3(request, db, user, url) {
  await ensureV3Tables(db);
  if (url.pathname.endsWith('/review') && request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({}, 403);
    const parsed = await readJsonBody(request, 32768);
    if (parsed.error) return quizResponse({}, parsed.error);
    const deckId = typeof parsed.data?.deckId === 'string' ? parsed.data.deckId.slice(0, 64) : '';
    const progress = parsed.data?.progress && typeof parsed.data.progress === 'object' ? parsed.data.progress : {};
    if (!deckId) return quizResponse({}, 400);
    await db.prepare(`INSERT INTO study_flashcard_progress(user_id,deck_id,progress_json,updated_at) VALUES(?,?,?,?)
      ON CONFLICT(user_id,deck_id) DO UPDATE SET progress_json=excluded.progress_json,updated_at=excluded.updated_at`)
      .bind(user, deckId, JSON.stringify(progress).slice(0, 24000), Date.now()).run();
    if (!deckId.startsWith('admin-')) {
      await db.prepare("UPDATE study_flashcard_decks SET learners_count = (SELECT COUNT(*) FROM study_flashcard_progress p WHERE p.deck_id = study_flashcard_decks.id) WHERE id=?").bind(deckId).run();
    }
    return quizResponse({ ok: true });
  }
  if (request.method === 'GET') {
    const id = url.searchParams.get('id');
    if (id) {
      const row = await db.prepare('SELECT id, owner_id, title, category, visibility, cards_json, card_count, learners_count, updated_at FROM study_flashcard_decks WHERE id=?').bind(id).first();
      if (!row || (row.visibility !== 'public' && row.owner_id !== user)) return quizResponse({}, 404);
      const author = await db.prepare("SELECT json_extract(payload,'$.profile.username') AS name FROM quiz_progress WHERE user_id=?").bind('dashboard:' + row.owner_id).first();
      return quizResponse({ id: row.id, isOwner: row.owner_id === user, author: author?.name || 'Medstud', title: row.title, category: row.category, visibility: row.visibility, cards: JSON.parse(row.cards_json), cardCount: row.card_count, learnersCount: row.learners_count, updatedAt: row.updated_at });
    }
    const tab = url.searchParams.get('tab') || 'mine';
    const sql = tab === 'community'
      ? `SELECT d.id, d.owner_id, d.title, d.category, d.visibility, d.cards_json, d.card_count, d.learners_count, d.updated_at, json_extract(p.payload,'$.profile.username') AS author
         FROM study_flashcard_decks d LEFT JOIN quiz_progress p ON p.user_id='dashboard:'||d.owner_id
         WHERE d.visibility='public' ORDER BY d.learners_count DESC, d.updated_at DESC LIMIT 60`
      : `SELECT id, owner_id, title, category, visibility, cards_json, card_count, learners_count, updated_at, '' AS author
         FROM study_flashcard_decks WHERE owner_id=? ORDER BY updated_at DESC LIMIT 60`;
    const { results } = await (tab === 'community' ? db.prepare(sql) : db.prepare(sql).bind(user)).all();
    return quizResponse({
      decks: results.map(r => ({
        id: r.id, isOwner: r.owner_id === user, author: r.author || '',
        title: r.title, category: r.category, visibility: r.visibility,
        cards: JSON.parse(r.cards_json), cardCount: r.card_count,
        learnersCount: r.learners_count, updatedAt: r.updated_at,
      })),
    });
  }
  if (request.headers.get('Origin') !== url.origin) return quizResponse({}, 403);
  if (request.method === 'POST' || request.method === 'PUT') {
    const parsed = await readJsonBody(request, 128 * 1024);
    if (parsed.error) return quizResponse({}, parsed.error);
    const clean = validFlashcardDeck(parsed.data);
    if (!clean) return quizResponse({ error: 'invalid_deck' }, 400);
    const deckId = typeof parsed.data?.id === 'string' && /^fc-[a-z0-9-]{4,40}$/.test(parsed.data.id) ? parsed.data.id : 'fc-' + quizRandom().slice(0, 16);
    if (request.method === 'PUT') {
      const existing = await db.prepare('SELECT owner_id FROM study_flashcard_decks WHERE id=?').bind(deckId).first();
      if (existing && existing.owner_id !== user) return quizResponse({}, 403);
    }
    const now = Date.now();
    await db.prepare(`INSERT INTO study_flashcard_decks(id,owner_id,title,category,visibility,cards_json,card_count,learners_count,updated_at)
      VALUES(?,?,?,?,?,?,?,0,?) ON CONFLICT(id) DO UPDATE SET
      title=excluded.title,category=excluded.category,visibility=excluded.visibility,
      cards_json=excluded.cards_json,card_count=excluded.card_count,updated_at=excluded.updated_at
      WHERE owner_id=excluded.owner_id`)
      .bind(deckId, user, clean.title, clean.category, clean.visibility, JSON.stringify(clean.cards), clean.cards.length, now).run();
    return quizResponse({ ok: true, id: deckId, cardCount: clean.cards.length, updatedAt: now });
  }
  if (request.method === 'DELETE') {
    const id = url.searchParams.get('id') || '';
    if (!id) return quizResponse({}, 400);
    await db.prepare('DELETE FROM study_flashcard_decks WHERE id=? AND owner_id=?').bind(id, user).run();
    return quizResponse({ ok: true });
  }
  return quizResponse({}, 405);
}

function studyPicture(value) {
  if (typeof value !== 'string' || value.length>1024) return '';
  try {
    const url=new URL(value);
    return url.protocol==='https:' && /^lh\d+\.googleusercontent\.com$/.test(url.hostname) &&
      !url.username && !url.password && !url.port ? url.href : '';
  } catch { return ''; }
}

async function handleQuizAccount(request, env, url) {
  const adminPreviewPath = quizAccountPath + '/admin-preview';
  if (url.pathname === adminPreviewPath || url.pathname.startsWith(adminPreviewPath + '/')) {
    return handleAdminPreviewAccount(request, env, url, adminPreviewPath);
  }
  if (url.pathname===packageApi || url.pathname.startsWith(packageApi+'/')) {
    const content=adminContentEnv(env,url);
    return content && request.method==='GET' ? publicPackages(content,url.pathname) : quizResponse({},404);
  }
  const bank = quizBankPaths.has(url.pathname);
  // Account authentication protects saved progress. Guests can use the public quiz banks.
  const contentEnv = adminContentEnv(env, url);
  if (bank) return contentEnv ? servePreviewBank(request, contentEnv, url) : env.ASSETS.fetch(request);
  if (request.method === 'GET' && url.pathname === quizAccountPath + '/callback' && contentEnv?.adminLive) {
    const state = url.searchParams.get('state');
    if (state && state === quizCookie(request, adminSiteFlowCookie).split('.')[0]) {
      return quizSignIn(request, adminOAuthSettings(contentEnv, url, adminPreviewPath), url);
    }
  }
  // The admin preview has its own Google session. Visitors can try the published quiz as guests.
  if (url.pathname === quizAccountPath && request.method === 'GET' && adminPreviewConfigured(env, url)) {
    return quizResponse({mode:'local'});
  }
  if (env.STUDY_ACCOUNTS_ENABLED !== '1') {
    return url.pathname === quizAccountPath && request.method === 'GET'
      ? quizResponse({ mode: 'local' }) : quizResponse({ error: 'unavailable' }, 404);
  }
  if (!env.STUDY_ACCOUNTS_DB || !env.STUDY_GOOGLE_CLIENT_ID || !env.STUDY_GOOGLE_CLIENT_SECRET ||
      env.STUDY_GOOGLE_ORIGIN !== url.origin || url.protocol !== 'https:') {
    return quizResponse({ error: 'unavailable' }, 503);
  }
  if (request.method === 'GET' && [quizAccountPath + '/login', quizAccountPath + '/callback'].includes(url.pathname)) {
    return quizSignIn(request, env, url);
  }
  const db = env.STUDY_ACCOUNTS_DB;
  if ([quizAccountPath + '/admin', quizAccountPath + '/admin/items'].includes(url.pathname)) return adminAccess(request, env, url);
  const account = await quizUser(request, db);
  if (url.pathname === quizAccountPath + '/inbox')
    return submitStudyMessage(request,url,contentEnv?.ADMIN_PREVIEW_DB,account);
  if(url.pathname===quizAccountPath+'/calendar')
    return account?studyCalendar(request,env,url,account.user_id):quizResponse({},401);
  if (url.pathname === quizAccountPath + '/visits')
    return account ? studyVisits(request,db,account.user_id,url) : quizResponse({},401);
  if (url.pathname === quizAccountPath + '/leaderboard')
    return account ? studyLeaderboard(request,db,account.user_id,url) : quizResponse({},401);
  if (url.pathname === quizAccountPath + '/profile')
    return account ? studyProfileV3(request,db,account.user_id,url) : quizResponse({},401);
  if (url.pathname === quizAccountPath + '/presence')
    return account ? studyPresenceV3(request,db,account.user_id,url) : quizResponse({},401);
  if (url.pathname === quizAccountPath + '/messages')
    return account ? studyMessagesV3(request,db,account.user_id,url) : quizResponse({},401);
  if (url.pathname === quizAccountPath + '/focus')
    return account ? studyFocusV3(request,db,account.user_id,url) : quizResponse({},401);
  if (url.pathname === quizAccountPath + '/flashcards' || url.pathname === quizAccountPath + '/flashcards/review')
    return account ? studyFlashcardsV3(request,db,account.user_id,url) : quizResponse({},401);
  if (url.pathname === quizAccountPath + '/community-cbt' || url.pathname.startsWith(quizAccountPath + '/community-cbt/'))
    return studyCommunityCbtV3(request,db,account?.user_id||null,url);
  // Google user IDs are hashes. A fixed prefix gives dashboard saves their own
  // revision without changing the quiz schema or accepting a client-supplied key.
  const dashboard = url.searchParams.get('scope') === 'dashboard';
  const planner = url.searchParams.get('scope') === 'planner';
  const plannerKey = 'planner:' + account?.user_id;
  const storageKey = planner ? plannerKey : dashboard ? 'dashboard:' + account?.user_id : account?.user_id;
  if (url.pathname === quizAccountPath && request.method === 'GET') {
    if (!account) return quizResponse({ mode: 'guest' });
    const read = key=>db.prepare('SELECT revision, payload FROM quiz_progress WHERE user_id = ?').bind(key).first();
    const [row,plan,avatar,calendar] = await Promise.all([
      read(storageKey), dashboard ? read(plannerKey) : null, dashboard ? read('avatar:'+account.user_id) : null, dashboard ? read('calendar:'+account.user_id) : null
    ]);
    const unpack = record => ({revision:record?.revision??0,...(record?JSON.parse(record.payload):{events:[],records:[]})});
    return quizResponse({ mode: 'account', accountRef: account.user_id, accountHint: account.account_hint ?? account.user_id.slice(0, 8),
      ...(dashboard ? {planner:unpack(plan),calendarConnected:!!(calendar&&JSON.parse(calendar.payload).ciphertext),picture:studyPicture(avatar&&JSON.parse(avatar.payload).picture)} : {}),
      revision: row?.revision ?? 0, ...(planner ? unpack(row) : row ? JSON.parse(row.payload) : dashboard ? {profile:null,grades:{}} : { sessions: {}, history: [] }) });
  }
  if (!account) return quizResponse({ error: 'sign_in_required' }, 401);
  if (request.headers.get('Origin') !== url.origin) return quizResponse({ error: 'origin' }, 403);
  if (url.pathname === quizAccountPath + '/logout' && request.method === 'POST') {
    await db.prepare('DELETE FROM quiz_login WHERE token_hash = ?')
      .bind(await quizHash(quizCookie(request, quizSessionCookie))).run();
    return quizRedirect(quizReturn(url.searchParams.get('return')), [quizCookieHeader(quizSessionCookie, '', 0)]);
  }
  if (url.pathname !== quizAccountPath || request.method !== 'PUT') return quizResponse({ error: 'not_found' }, 404);
  if (request.headers.get('Content-Type') !== 'application/json') return quizResponse({ error: 'media_type' }, 415);
  const maximum = (dashboard ? 96 : 512) * 1024;
  const reader = request.body?.getReader();
  if (!reader) return quizResponse({ error: 'invalid_progress' }, 400);
  const decoder = new TextDecoder();
  let input = '', length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maximum) {
      await reader.cancel();
      return quizResponse({ error: 'too_large' }, 413);
    }
    input += decoder.decode(value, { stream: true });
  }
  let data;
  try { data = JSON.parse(input + decoder.decode()); } catch { return quizResponse({ error: 'bad_json' }, 400); }
  if (data?.accountRef !== account.user_id) return quizResponse({ error: 'account_changed' }, 409);
  if (planner ? !validPlanner(data) : dashboard ? !validDashboard(data) : !quizValidProgress(data)) return quizResponse({ error: 'invalid_progress' }, 400);
  const payload = JSON.stringify(planner ? {events:data.events,records:data.records} : dashboard ? {profile:data.profile, grades:data.grades} : { sessions: data.sessions, history: data.history });
  // Do not overwrite a newer snapshot that was written by another device.
  const change = data.revision === 0
    ? await db.prepare('INSERT INTO quiz_progress (user_id, revision, payload) VALUES (?, 1, ?) ON CONFLICT(user_id) DO NOTHING')
      .bind(storageKey, payload).run()
    : await db.prepare('UPDATE quiz_progress SET revision = revision + 1, payload = ? WHERE user_id = ? AND revision = ?')
      .bind(payload, storageKey, data.revision).run();
  if (!change.meta.changes) return quizResponse({ error: 'conflict' }, 409);
  return quizResponse({ revision: data.revision + 1 });
}


function adminGmail(input) {
  const email = typeof input === 'string' ? input.trim().toLowerCase() : '';
  return /^[a-z0-9][a-z0-9.]{0,62}[a-z0-9]@gmail\.com$/.test(email) ? email : '';
}

async function adminAccess(request, env, url, ownerOnly = false) {
  const ownerEmail = adminGmail(env.STUDY_ADMIN_OWNER);
  if (!ownerEmail) return quizResponse({error:'not_configured'}, 503);
  const db = env.STUDY_ACCOUNTS_DB;
  const token = quizCookie(request, env.sessionCookieName ?? quizSessionCookie);
  const session = token && await db.prepare(
    'SELECT admin_email_hash FROM quiz_login WHERE token_hash=? AND expires>?'
  ).bind(await quizHash(token), Date.now()).first();
  if (!session?.admin_email_hash) return quizResponse({error:'login'}, 401);
  const owner = session.admin_email_hash === await quizHash(ownerEmail);
  if (ownerOnly) return quizResponse({owner}, owner ? 200 : 403);
  if (url.pathname.endsWith('/items') || (env.adminLoginPath && url.pathname.endsWith('/activity'))) {
    const row = !owner && await db.prepare('SELECT permissions FROM study_admin_access WHERE email_hash=?')
      .bind(session.admin_email_hash).first();
    if (!owner && !row) return quizResponse({error:'forbidden'}, 403);
    const permissions = owner ? null : JSON.parse(row.permissions);
    if (url.pathname.endsWith('/activity')) {
      if (request.method !== 'GET') return quizResponse({error:'method'},405);
      const hours = new Map([['hour',1],['day',24],['week',168],['month',720]])
        .get(url.searchParams.get('range') ?? 'week');
      if (!hours) return quizResponse({error:'invalid_range'},400);
      const visible = ['recipes','cbt'].filter(name=>!permissions || permissions[name]);
      const since = new Date(Date.now()-hours*3600000).toISOString();
      const entries = await db.prepare(
        'SELECT time,actor,feature,action,title FROM study_admin_activity WHERE feature IN (?,?) AND time>=? ORDER BY id DESC LIMIT 100'
      ).bind(visible[0]??null,visible[1] ?? null,since).all();
      await collectionRows(db);
      const events=await db.prepare('SELECT * FROM admin_events WHERE time>=? AND feature IN (SELECT value FROM json_each(?)) ORDER BY time DESC LIMIT 100')
        .bind(since,JSON.stringify(permissions?Object.keys(permissions):Object.keys(collectionPaths))).all();
      await avatarStore(db);
      const changes=await db.prepare(`SELECT c.*, a.image AS avatar FROM admin_changes c
        LEFT JOIN admin_avatars a ON a.identity=json_extract(c.after,'$._actorIdentity')
        WHERE c.time>=? AND c.feature IN (SELECT value FROM json_each(?)) ORDER BY c.seq DESC LIMIT 100`)
        .bind(since,JSON.stringify(permissions?Object.keys(permissions):['cbt','recipes',...Object.keys(collectionPaths)])).all();
      const legacy=entries.results.concat(events.results).filter(r=>!changes.results.some(c=>c.actor===r.actor && c.feature===r.feature && c.action===r.action && c.title===r.title && Math.abs(Date.parse(c.time)-Date.parse(r.time))<2000));
      for (const change of changes.results) {
        const data = JSON.parse(change.after);
        if (data && Object.hasOwn(data,'_actorIdentity')) {
          delete data._actorIdentity;
          change.after = JSON.stringify(data);
        }
      }
      return quizResponse(changes.results.concat(legacy).sort((a,b)=>b.time.localeCompare(a.time)).slice(0,100));
    }
    let actor;
    if (env.adminLoginPath) {
      const member = owner ? null : await db.prepare('SELECT email FROM study_admin_access WHERE email_hash=?')
        .bind(session.admin_email_hash).first();
      actor = await profileName(db,session.admin_email_hash,owner?'Pemilik':'Anggota');
    }
    return adminItems(request, url, db, permissions, session.admin_email_hash, actor);
  }
  if (!owner) {
    if (request.method !== 'GET') return quizResponse({error:'forbidden'}, 403);
    const row = await db.prepare('SELECT permissions FROM study_admin_access WHERE email_hash=?')
      .bind(session.admin_email_hash).first();
    return row ? quizResponse({owner, permissions:JSON.parse(row.permissions)})
      : quizResponse({error:'forbidden'}, 403);
  }
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({error:'origin'}, 403);
    if (request.headers.get('Content-Type') !== 'application/json') return quizResponse({error:'format'}, 415);
    const body = await request.json().catch(() => null);
    const email = adminGmail(body?.email);
    const permissions = body?.permissions;
    if (!email || email === ownerEmail || !permissions || typeof permissions !== 'object' ||
        Array.isArray(permissions) || !Object.entries(permissions).every(([feature, actions]) =>
          (['recipes','cbt'].includes(feature) || (env.adminLoginPath && Object.hasOwn(collectionPaths,feature))) && Array.isArray(actions) && actions.length &&
          actions.length <= 4 && new Set(actions).size === actions.length &&
          actions.every(action => ['add','edit','delete','publish'].includes(action)))) {
      return quizResponse({error:'invalid'}, 400);
    }
    const hash = await quizHash(email);
    if (Object.keys(permissions).length) {
      await db.prepare(`INSERT INTO study_admin_access(email_hash,email,permissions) VALUES (?,?,?)
        ON CONFLICT(email_hash) DO UPDATE SET permissions=excluded.permissions`)
        .bind(hash, email, JSON.stringify(permissions)).run();
    } else {
      await db.prepare('DELETE FROM study_admin_access WHERE email_hash=?').bind(hash).run();
    }
  } else if (request.method !== 'GET') return quizResponse({error:'method'}, 405);
  const rows = await db.prepare('SELECT email, permissions FROM study_admin_access WHERE email<>? ORDER BY email')
    .bind(ownerEmail).all();
  return quizResponse({owner, accounts:rows.results.map(row => ({
    email:row.email, permissions:JSON.parse(row.permissions)
  }))});
}

async function adminItems(request, url, db, permissions, identity, actor) {
  if (request.method === 'GET') {
    const visible = ['recipes','cbt'].filter(name=>!permissions || permissions[name]);
    const rows = await db.prepare('SELECT * FROM study_admin_items WHERE feature IN (?,?) ORDER BY title')
      .bind(visible[0]??null, visible[1] ?? null).all();
    return quizResponse({items:rows.results.map(row => ({...row,published:JSON.parse(row.published)}))});
  }
  if (request.method !== 'POST') return quizResponse({error:'method'},405);
  if (request.headers.get('Origin') !== url.origin) return quizResponse({error:'origin'},403);
  if (request.headers.get('Content-Type') !== 'application/json') return quizResponse({error:'format'},415);
  const {feature,action,id,revision,title,content} = await request.json().catch(() => null) ?? {};
  if (!['recipes','cbt'].includes(feature) || !['add','edit','delete','publish'].includes(action) ||
      (permissions && !permissions[feature]?.includes(action))) return quizResponse({error:'forbidden'},403);
  if (['add','edit'].includes(action) && (typeof title !== 'string' || !title.trim() || title.length > (feature === 'cbt' ? 16000 : 160) ||
      typeof content !== 'string' || !content.trim() || content.length > 64000)) return quizResponse({error:'invalid'},400);
  if (action === 'add' || action === 'edit') {
    let data;
    try { data = JSON.parse(content); } catch { return quizResponse({error:'invalid'},400); }
    if (!data || typeof data !== 'object' || Array.isArray(data) ||
        (feature === 'recipes' ? !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(data.id ?? '') :
          typeof data.bank !== 'string' || !['questions','recall'].includes(data.section) ||
          !Number.isSafeInteger(data.id) || data.id < 1)) return quizResponse({error:'invalid'},400);
    if(feature==='cbt' && data.removed!==undefined)return quizResponse({},403);
    if (action === 'edit') {
      const old = await db.prepare('SELECT content FROM study_admin_items WHERE id=? AND feature=?')
        .bind(id,feature).first();
      if (!old) return quizResponse({error:'conflict'},409);
      const previous = JSON.parse(old.content);
      if (['id','bank','section'].some(key => data[key] !== previous[key])) return quizResponse({error:'identity'},400);
    }
  }
  // Check the current grant in the same statement that changes the record.
  const guard = permissions ? 'EXISTS (SELECT 1 FROM study_admin_access WHERE email_hash=? AND permissions=?)' : '1';
  const args = permissions ? [identity, JSON.stringify(permissions)] : [];
  async function save(statement, label, key=id) {
    if (!actor) return statement.run();
    const activity = db.prepare(
      'INSERT INTO study_admin_activity(time,actor,feature,action,title) SELECT ?,?,?,?,? WHERE changes()>0'
    ).bind(new Date().toISOString(),actor,feature,action,label);
    const log=[statement,activity];
    if (feature==='recipes' && ['add','edit'].includes(action)) {
      const prior=action==='edit'?await db.prepare('SELECT content,title FROM study_admin_items WHERE id=?').bind(id).first():null;
      log.push(auditChange(db,{owner:!permissions,actor,identity},key,feature,action,label,
        prior?{...JSON.parse(prior.content),title:prior.title}:null,{...JSON.parse(content),title:label}));
    }
    const [result] = await db.batch(log);
    return result;
  }
  if (action === 'add') {
    const key = crypto.randomUUID();
    const result = await save(db.prepare('INSERT INTO study_admin_items(id,feature,title,content) SELECT ?,?,?,? WHERE '+guard)
      .bind(key,feature,title.trim(),content,...args), title.trim(),key);
    return result.meta.changes ? quizResponse({id:key}) : quizResponse({error:'forbidden'},403);
  }
  if (typeof id !== 'string' || !Number.isSafeInteger(revision)) return quizResponse({error:'invalid'},400);
  if (action === 'delete' && permissions && !permissions[feature].includes('publish')) {
    const row = await db.prepare('SELECT published FROM study_admin_items WHERE id=? AND feature=?')
      .bind(id,feature).first();
    if (row?.published) return quizResponse({error:'forbidden'},403);
  }
  const operation = {
    edit:'UPDATE study_admin_items SET title=?, content=?, revision=revision+1',
    publish:"UPDATE study_admin_items SET published=json_object('title',title,'content',content), revision=revision+1",
    delete:'DELETE FROM study_admin_items'
  }[action];
  const fields = action === 'edit' ? [title.trim(),content] : [];
  const previous = actor && action !== 'edit' && await db.prepare('SELECT title FROM study_admin_items WHERE id=? AND feature=?')
    .bind(id,feature).first();
  const result = await save(db.prepare(operation+' WHERE id=? AND feature=? AND revision=? AND '+guard)
    .bind(...fields,id,feature,revision,...args), action === 'edit' ? title.trim() : previous?.title ?? id);
  return result.meta.changes ? quizResponse({id}) : quizResponse({error:'conflict'},409);
}


function adminPreviewConfigured(env, url) {
  return !((env.ADMIN_PREVIEW_ENABLED ?? (url.origin === 'https://codex-admin-access.abanggfaisall.pages.dev' ? '1' : '0')) !== '1' || env.ADMIN_PREVIEW_ORIGIN !== url.origin ||
      url.protocol !== 'https:' || url.origin === env.STUDY_GOOGLE_ORIGIN ||
      !env.ADMIN_PREVIEW_DB || !env.ADMIN_PREVIEW_GOOGLE_CLIENT_ID ||
      !env.ADMIN_PREVIEW_GOOGLE_CLIENT_SECRET || !adminGmail(env.ADMIN_PREVIEW_OWNER));
}

function adminContentEnv(env, url) {
  if (url.origin === adminSiteOrigin && env.STUDY_GOOGLE_ORIGIN === url.origin &&
      env.ADMIN_SITE_DB && env.ADMIN_SITE_IMAGES && adminGmail(env.ADMIN_SITE_OWNER) &&
      env.STUDY_GOOGLE_CLIENT_ID && env.STUDY_GOOGLE_CLIENT_SECRET) {
    return {
      ASSETS: env.ASSETS,
      adminLive: true, ADMIN_COLLECTION_HOOK:env.ADMIN_COLLECTION_HOOK,
      ADMIN_PREVIEW_DB: env.ADMIN_SITE_DB,
      ADMIN_PREVIEW_IMAGES: env.ADMIN_SITE_IMAGES,
      ADMIN_PREVIEW_OWNER: env.ADMIN_SITE_OWNER,
      ADMIN_PREVIEW_GOOGLE_CLIENT_ID: env.STUDY_GOOGLE_CLIENT_ID,
      ADMIN_PREVIEW_GOOGLE_CLIENT_SECRET: env.STUDY_GOOGLE_CLIENT_SECRET,
    };
  }
  return adminPreviewConfigured(env, url) ? env : null;
}

function adminOAuthSettings(env, url, path) {
  return {
    adminLoginPath: path,
    adminCallbackPath: env.adminLive ? quizAccountPath + '/callback' : undefined,
    flowCookieName: env.adminLive ? adminSiteFlowCookie : quizFlowCookie,
    sessionCookieName: env.adminLive ? adminSiteSessionCookie : quizSessionCookie,
    STUDY_GOOGLE_ORIGIN: url.origin,
    STUDY_GOOGLE_CLIENT_ID: env.ADMIN_PREVIEW_GOOGLE_CLIENT_ID.trim(),
    STUDY_GOOGLE_CLIENT_SECRET: env.ADMIN_PREVIEW_GOOGLE_CLIENT_SECRET.trim(),
    STUDY_ADMIN_OWNER: env.ADMIN_PREVIEW_OWNER,
    STUDY_ACCOUNTS_DB: env.ADMIN_PREVIEW_DB
  };
}

async function handleAdminPreviewAccount(request, env, url, path) {
  env = adminContentEnv(env, url);
  if (!env) return quizResponse({error:'admin_unavailable'},404);
  const settings = adminOAuthSettings(env, url, path);
  const operation = url.pathname.slice(path.length);
  if (operation === '/inbox') {
    if (request.method !== 'GET') return quizResponse({},405);
    const profile = await collectionUser(request,settings,url,path);
    if (profile instanceof Response) return profile;
    if (!profile.owner) return quizResponse({},403);
    const db=env.ADMIN_PREVIEW_DB;
    await studyInbox(db);
    const before=Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
    const {results}=await db.prepare('SELECT id,kind,title,details,created FROM study_inbox WHERE id < ? ORDER BY id DESC LIMIT 30').bind(before).all();
    return quizResponse({messages:results});
  }
  if (operation === '/voice-access' && request.method === 'GET') return adminAccess(request, settings, url, true);
  if (['/package','/bank','/discard','/catalog','/pending','/decap','/config.yml','/release','/activity','/links'].includes(operation)) {
    const user=await collectionUser(request,settings,url,path);
    if (user instanceof Response) return user;
    const db=env.ADMIN_PREVIEW_DB;
    await changeStore(db);
    if(operation==='/catalog' && request.method==='GET') {
      const blocks=liveBlocks();
      const pending=await collectionRows(db);
      for (const b of blocks) {
        const edit=pending.find(r=>r.path===contentRoot+'study-blocks/'+b.id+'.json' && r.revision!==appliedVersions[r.path]);
        if(edit) {
          const value=JSON.parse(edit.draft);
          b.draft=true;
          if(value) b.title=value.title;
          else b.removed=true;
        }
      }
      for(const r of pending.filter(r=>r.feature==='study_blocks' && appliedVersions[r.path]!==r.revision)) {
        const b=JSON.parse(r.draft);
        if(b && !blocks.some(v=>v.id===b.id))blocks.push({id:b.id,title:b.title,code:blockCode(b.id),draft:true,newBlock:true});
      }
      const recipes=user.allowed('recipes')?(await db.prepare(`SELECT title,json_extract(content,'$.id') id,json_extract(content,'$.system') system,json_extract(content,'$.archived') archived,
        published IS NULL OR content<>json_extract(published,'$.content') OR title<>json_extract(published,'$.title') AS draft FROM study_admin_items WHERE feature='recipes'`).bind().all()).results:[];
      const collections={};
      for(const feature of ['journal','products','study-osce-materials','study_lectures','study_tutorials']){
        if(!user.allowed(feature))continue;
        const changes=new Map(pending.filter(row=>row.feature===feature && appliedVersions[row.path]!==row.revision).map(row=>[row.path,row]));
        const paths=new Set([...Object.keys(collectionSources).filter(path=>collectionFor(path)===feature),...changes.keys()]);
        collections[feature]=[...paths].flatMap(path=>{
          const row=changes.get(path);
          const item=row?JSON.parse(row.draft):collectionSources[path];
          if(!item)return [];
          return [{id:item.id,title:item.title||item.name||item.id,path,category:item.category,updated:item.date||item.lecture_date,
            archived:item.status==='archived',draft:!!row||item.status==='draft',revision:String(row?.revision||appliedVersions[path]||0)}];
        });
      }
      return quizResponse({blocks,recipes,collections,banks:user.allowed('cbt')?await bankIndex(env,url):[]});
    }
    if(operation==='/links' && user.allowed('study_blocks','delete')) return quizResponse(await blockLinks(env,url,url.searchParams.get('id')));
    if (['/bank','/discard'].includes(operation) || (operation==='/release' && request.method==='POST')) {
      if(request.method!=='POST'||request.headers.get('Origin')!==url.origin) return quizResponse({},403);
      const body=await request.clone().json().catch(()=>null);
      if(typeof body?.id==='string' && body.id.startsWith('bank:')) return changeBank(env,url,user,{...body,
        action:operation==='/bank'?(body.remove?'delete':['archive','restore'].includes(body.lifecycle)?body.lifecycle:'edit'):operation==='/discard'?'discard':'publish'});
      if(operation==='/discard' && typeof body?.id==='string') return discardChange(db,user,body);
      if(operation==='/bank'||operation==='/discard') return failChange('Pilih draf.');
    }
  }
  if (operation==='/profile' || operation==='/package') {
    if (request.method!=='POST' || request.headers.get('Origin')!==url.origin) return quizResponse({},403);
    const user=await collectionUser(request,settings,url,path);
    if (user instanceof Response) return user;
    const body=await request.json().catch(()=>({}));
    if (operation==='/package') return packageAction(request,env,user,{...body,action:'add'});
    const name=typeof body.name==='string'?body.name.trim():'';
    if (!name || name.length>40 || /[\x00-\x1f]/.test(name)) return quizResponse({},422);
    const db = env.ADMIN_PREVIEW_DB;
    if (body.theme !== undefined && !['light','dark','system'].includes(body.theme)) {
      return quizResponse({error:'Tema tidak valid.'},422);
    }
    const theme = await profileTheme(db,user.identity);
    const avatar = body.avatar;
    if (avatar !== undefined && (typeof avatar !== 'string' || avatar.length > 24000 ||
        !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(avatar))) {
      return quizResponse({error:'Foto profil tidak valid.'},422);
    }
    await avatarStore(db);
    const updates = [db.prepare('INSERT OR REPLACE INTO admin_names(identity,name) VALUES(?,?)').bind(user.identity,name)];
    if (body.theme !== undefined) updates.push(db.prepare('INSERT OR REPLACE INTO admin_themes(identity,theme) VALUES(?,?)').bind(user.identity,body.theme));
    if (avatar) updates.push(db.prepare('INSERT OR REPLACE INTO admin_avatars(identity,image) VALUES(?,?)').bind(user.identity,avatar));
    await db.batch(updates);
    return quizResponse({displayName:name,theme:body.theme ?? theme,avatar:await profileAvatar(db,user.identity)});
  }
  if (operation === '/collection-build') {
    if (!env.ADMIN_COLLECTION_HOOK) return quizResponse({error:'hook_missing'},503);
    if (request.headers.get('Authorization') !== 'Bearer '+await quizHash(env.ADMIN_COLLECTION_HOOK)) {
      return quizResponse({error:'forbidden'},403);
    }
    if (request.method === 'POST') {
      const report = await request.json().catch(() => null);
      if (!Array.isArray(report?.attempts) || typeof report.reason !== 'string' ||
          !report.reason || report.reason.length > 240) return quizResponse({},400);
      const db = env.ADMIN_PREVIEW_DB;
      for (const {path,queued,started} of report.attempts) {
        if (!started || appliedVersions[path] === queued) continue;
        await db.prepare('UPDATE admin_builds SET failure=? WHERE path=? AND revision=? AND started=?')
          .bind(report.reason,path,queued,started).run();
      }
      return quizResponse({ok:true});
    }
    const image=url.searchParams.get('image');
    if (image && uploadName.test(image)) {
      const object=await env.ADMIN_PREVIEW_IMAGES.get('collections/'+image);
      return object ? new Response(object.body,{headers:{'Cache-Control':'no-store'}}) : quizResponse({},404);
    }
    const rows = await collectionRows(env.ADMIN_PREVIEW_DB);
    return quizResponse(rows.filter(row=>row.queued).map(({path,queued,snapshot,started})=>({path,queued,snapshot,started:appliedVersions[path] === queued ? null : started})));
  }
  if (operation==='/release' && request.method==='POST') {
    const input=await request.clone().json().catch(()=>null);
    if (packagePattern.test(input?.id)) {
      if (request.headers.get('Origin')!==url.origin) return quizResponse({},403);
      const user=await collectionUser(request,settings,url,path);
      return user instanceof Response ? user : packageAction(request,env,user,{...input,action:'publish'});
    }
    if (collectionFor(input?.id)) {
      if (request.headers.get('Origin')!==url.origin) return quizResponse({error:'origin'},403);
      const user=await collectionUser(request,settings,url,path);
      if (user instanceof Response) return user;
      if(collectionFor(input.id)==='study_blocks') {
        const row=(await collectionRows(env.ADMIN_PREVIEW_DB)).find(r=>r.path===input.id);
        if(row?.draft==='null' && (await blockLinks(env,url,input.id.split('/').pop().slice(0,-5))).blocked)
          return failChange('Blok masih terhubung dengan paket, materi, atau resep.');
      }
      return queueCollection(env,user,user.allowed,input.id,input.revision);
    }
  }
  if (request.method === 'GET' && (operation === '/login' || (operation === '/callback' && !env.adminLive))) {
    return quizSignIn(request, settings, url);
  }
  if (operation === '/logout' && request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({error:'origin'}, 403);
    const token = quizCookie(request, settings.sessionCookieName);
    if (token) await env.ADMIN_PREVIEW_DB.prepare('DELETE FROM quiz_login WHERE token_hash = ?')
      .bind(await quizHash(token)).run();
    return quizRedirect('/admin/', [quizCookieHeader(settings.sessionCookieName, '', 0)]);
  }
  if (operation === '/items' && request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return quizResponse({error:'origin'},403);
    const profile = await adminAccess(new Request(url, {headers: request.headers}), settings, new URL(path,url));
    if (!profile.ok) return profile;
    const input = await request.clone().json().catch(() => null);
    // Publication requires validation and a release record.
    if(input?.feature==='cbt') {
      let data;
      try {data=JSON.parse(input.content);} catch {return quizResponse({},400);}
      if(data?.removed!==undefined)return quizResponse({},403);
    }
    if (input?.action === 'publish' || input?.action === 'delete') {
      return quizResponse({error:'preview_release_required'},409);
    }
  }
  if (operation==='/items') await changeStore(env.ADMIN_PREVIEW_DB);
  if (operation === '' || operation === '/items' || operation === '/activity') return adminAccess(request, settings, url);
  if (operation === '/account-activity' && request.method === 'GET') {
    const user = await collectionUser(request,settings,url,path);
    if (user instanceof Response) return user;
    if (!user.owner) return quizResponse({},403);
    const db = env.ADMIN_PREVIEW_DB;
    await adminLoginStore(db);
    const {results} = await db.prepare(`SELECT COALESCE(n.name,'Anggota') name, a.email, l.time
      FROM study_admin_access a LEFT JOIN admin_names n ON n.identity=a.email_hash
      LEFT JOIN admin_last_login l ON l.identity=a.email_hash ORDER BY a.email`).bind().all();
    const ownerLogin = await db.prepare('SELECT time FROM admin_last_login WHERE identity=?').bind(user.identity).first();
    return quizResponse([{name:user.actor,role:'Pemilik',time:ownerLogin?.time ?? null},
      ...results.filter(member=>member.email!==user.email).map(member=>({...member,role:'Anggota'}))]);
  }
  if (operation === '/session' && request.method === 'GET') {
    const profile = await adminAccess(new Request(url,{headers:request.headers}),settings,url);
    if (!profile.ok) return profile;
    const user = await collectionUser(request,settings,url,path);
    if (user instanceof Response) return user;
    return quizResponse({mode:'local',memberStorage:true,displayName:user.actor,email:user.email,theme:await profileTheme(env.ADMIN_PREVIEW_DB,user.identity),avatar:await profileAvatar(env.ADMIN_PREVIEW_DB,user.identity)});
  }
  if (request.method==='GET' && ['/pending','/release'].includes(operation)) {
    const profileUrl=new URL(path,url);
    const profile=await adminAccess(new Request(profileUrl,{headers:request.headers}),settings,profileUrl);
    if(!profile.ok) return profile;
    const {owner,permissions}=await profile.json();
    if(operation==='/release'){
      const row=await env.ADMIN_PREVIEW_DB.prepare('SELECT feature,state FROM study_admin_preview_release WHERE id=?')
        .bind(url.searchParams.get('id')).first();
      return row && (owner || permissions[row.feature]) ? quizResponse({state:row.state}) : quizResponse({error:'not_found'},404);
    }
    const allowed = collectionPermission(owner,permissions);
    if (url.searchParams.get('count') === '1') {
      const db = env.ADMIN_PREVIEW_DB;
      const collections = await collectionRows(db, true);
      let count = collections.filter(row => allowed(row.feature) && appliedVersions[row.path] !== row.revision).length;
      if (allowed('cbt')) {
        const store = await packageStore(db);
        const banks = await store.prepare('SELECT count(*) AS count FROM admin_bank_names WHERE revision<>released').bind().first();
        const packages = await store.prepare('SELECT count(*) AS count FROM admin_packages WHERE revision<>released').bind().first();
        count += banks.count + packages.count;
      }
      const visible = ['recipes', 'cbt'].filter(feature => allowed(feature));
      if (visible.length) {
        const items = await db.prepare(`SELECT count(*) AS count FROM study_admin_items
          WHERE feature IN (?,?) AND (published IS NULL OR json_extract(published,'$.content')<>content
            OR json_extract(published,'$.title')<>title)`).bind(visible[0], visible[1] ?? null).first();
        count += items.count;
      }
      return quizResponse({ count });
    }
    const history=await env.ADMIN_PREVIEW_DB.prepare('SELECT item,actor,role,time FROM admin_changes WHERE seq IN (SELECT max(seq) FROM admin_changes GROUP BY item)').bind().all();
    const edits=new Map(history.results.map(row=>[row.item,row]));
    const pendingResponse=rows=>quizResponse(rows.map(row=>({...row,...edits.get(row.id),canDiscard:!row.queued && allowed(row.feature,'delete')})));
    const other = pendingCollectionRows(await collectionRows(env.ADMIN_PREVIEW_DB),allowed);
    const visible=['recipes','cbt'].filter(name=>allowed(name));
    if (allowed('cbt')) {
      const db=await packageStore(env.ADMIN_PREVIEW_DB);
      const names=await db.prepare('SELECT * FROM admin_bank_names WHERE revision<>released').bind().all();
      for(const r of names.results) other.push({id:'bank:'+r.id,feature:'cbt',revision:r.revision,title:r.title,previous:{title:r.live,status:r.hidden===2?'archived':'published'},
        data:{bank:r.id,title:r.title,removed:r.removed===1,status:r.removed===2?'archived':'published'},canPublish:allowed('cbt','publish')});
      const pending=await db.prepare('SELECT * FROM admin_packages WHERE revision<>released').bind().all();
      for (const row of pending.results) other.push({id:row.id,feature:'cbt',revision:row.revision,title:row.title,
        previous:row.published?{questions:JSON.parse(row.published)}:null,data:{bank:row.id,questions:JSON.parse(row.draft)},canPublish:allowed('cbt','publish')});
    }
    if (!visible.length) return pendingResponse(other);
    const rows=await env.ADMIN_PREVIEW_DB.prepare(`SELECT i.id,i.feature,i.title,i.content,i.published,i.revision,r.state,r.id job
      FROM study_admin_items i LEFT JOIN study_admin_preview_release r ON r.item_id=i.id AND r.revision=i.revision
      WHERE i.feature IN (?,?) AND (i.published IS NULL OR json_extract(i.published,'$.content')<>i.content
        OR json_extract(i.published,'$.title')<>i.title) ORDER BY i.title`).bind(visible[0]??null,visible[1]??null).all();
    return pendingResponse(other.concat(rows.results.map(({content,published,...row})=>({...row,previous:published?{...JSON.parse(JSON.parse(published).content),title:JSON.parse(published).title}:null,data:{...JSON.parse(content),title:row.title},
      canPublish:owner||permissions[row.feature].includes('publish')}))));
  }
  if (operation === '/release') {
    return publishAdminPreview(request, settings, env, url, path);
  }
  if (operation === '/decap' || operation === '/config.yml') {
    return handleAdminPreviewDecap(request, settings, env, url, path);
  }
  if (operation === '/images' || operation.startsWith('/images/')) {
    return handleAdminPreviewImage(request, env.ADMIN_PREVIEW_IMAGES, settings, url, path);
  }
  return quizResponse({error:'not_found'}, 404);
}


async function handleAdminPreviewImage(request, bucket, settings, url, path) {
  if (!bucket) return quizResponse({error:'image_storage_unavailable'}, 503);
  const profile = await adminAccess(new Request(url, {headers:request.headers}), settings, url);
  if (!profile.ok) return profile;
  const {owner, permissions} = await profile.json();
  const grants = permissions?.cbt ?? [];
  if (!owner && !grants.length) return quizResponse({error:'forbidden'}, 403);

  const imagePath = path + '/images';
  if (request.method === 'GET') {
    const key = url.pathname.slice(imagePath.length + 1);
    if (!/^[a-f0-9]{64}\.(?:jpg|png|webp)$/.test(key)) return quizResponse({error:'not_found'}, 404);
    const image = await bucket.get(key);
    if (!image) return quizResponse({error:'not_found'}, 404);
    return new Response(image.body, {headers:{
      'Content-Type': image.httpMetadata.contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store'
    }});
  }
  if (request.method !== 'POST' || url.pathname !== imagePath) return quizResponse({error:'method'}, 405);
  if (request.headers.get('Origin') !== url.origin ||
      (!owner && !grants.some(grant => grant === 'add' || grant === 'edit'))) {
    return quizResponse({error:'forbidden'}, 403);
  }

  const max = 1024 * 1024;
  const reader = request.body?.getReader();
  if (!reader) return quizResponse({error:'invalid_image'}, 422);
  let size = 0;
  const chunks = [];
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return quizResponse({error:'image_too_large'}, 413);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const hex = buffer => Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2,'0')).join('');
  const signature = hex(bytes.slice(0,12));
  let extension, contentType;
  if (signature.startsWith('89504e470d0a1a0a')) [extension,contentType] = ['png','image/png'];
  else if (signature.startsWith('ffd8ff')) [extension,contentType] = ['jpg','image/jpeg'];
  else if (signature.startsWith('52494646') && signature.endsWith('57454250')) [extension,contentType] = ['webp','image/webp'];
  else return quizResponse({error:'invalid_image'}, 422);

  const hash = hex(await crypto.subtle.digest('SHA-256',bytes));
  const key = hash + '.' + extension;
  await bucket.put(key, bytes, {httpMetadata:{contentType}});
  return quizResponse({path:imagePath+'/'+key});
}


async function handleAdminPreviewLanding(request, env, url) {
  const contentEnv = adminContentEnv(env, url);
  if (!contentEnv) {
    return url.pathname === '/admin/' ? env.ASSETS.fetch(request) : quizResponse({error:'not_found'},404);
  }
  const path = quizAccountPath + '/admin-preview';
  const profileUrl = new URL(path, url);
  const profile = await handleAdminPreviewAccount(new Request(profileUrl, {headers:request.headers}), env, profileUrl, path);
  if (profile.status >= 500) return quizResponse({error:'admin_preview_unavailable'},503);
  if (profile.ok) {
    const editor = await env.ASSETS.fetch(new Request(new URL(contentEnv.adminLive ? '/admin/site-editor' : '/admin/preview-editor',url)));
    if (!editor.ok) return quizResponse({error:'preview_editor_missing'},503);
    const headers = new Headers(editor.headers);
    headers.set('Cache-Control','private, no-store');
    headers.set('Content-Security-Policy', "frame-ancestors 'self'");
    headers.set('X-Frame-Options', 'SAMEORIGIN');
    return new Response(editor.body,{status:200,headers});
  }
  const message = profile.status === 403 ? 'Akun ini belum diberi izin. Hubungi pemilik admin.'
    : url.searchParams.has('login') ? 'Login gagal. Coba masuk lagi.' : 'Masuk menggunakan akun Google yang diberi akses.';
  return new Response(`<!doctype html><html lang="id"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Ruang admin · abanggfaisal</title>
<link rel="stylesheet" href="/design-tokens.css"><link rel="stylesheet" href="/admin/access/access.css">
<body data-admin-foundation class="admin-login"><main><h1>Ruang admin</h1><p>${message}</p>
<a href="${path}/login">${profile.ok ? 'Ganti akun Google' : 'Masuk dengan Google'}</a></main></html>`,
    {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store',
      'Content-Security-Policy': "frame-ancestors 'none'", 'X-Frame-Options':'DENY'}});
}


async function handleAdminPreviewDecap(request, settings, env, url, apiPath) {
  const assets=env.ASSETS;
  const api = new URL(apiPath, url);
  const profile = await adminAccess(new Request(api, {headers: request.headers}), settings, api);
  if (!profile.ok) return profile;
  const { owner, permissions } = await profile.json();
  const allowed = collectionPermission(owner,permissions);

  const configResponse = await assets.fetch(new Request(new URL('/admin/config.yml',url)));
  if (!configResponse.ok) return quizResponse({error:'configuration_unavailable'},503);
  const source = (await configResponse.text()).replaceAll('\r','');
  const [header,...sections] = source.split(/^  - name: /m);
  const features = {'study-quiz-banks':'cbt','study-prescriptions':'recipes'};
  const sectionsForUser = sections.filter(section => {
    const feature = features[section.split('\n',1)[0]];
    return allowed(feature ?? section.split('\n',1)[0]);
  });
  const packageIndex=sectionsForUser.findIndex(section=>section.startsWith('study-quiz-banks\n'));
  if (packageIndex>=0) {
    const db=await packageStore(env.ADMIN_PREVIEW_DB);

    const packages=await db.prepare('SELECT id,title,block FROM admin_packages ORDER BY title').bind().all();
    for (const pkg of packages.results) {
      const label=JSON.stringify(pkg.block.toUpperCase()+' · '+pkg.title);
      sectionsForUser[packageIndex]+=`      - name: ${pkg.id}
        label: ${label}
        file: faisal-site/public/${pkg.id}-questions.json
        fields:
          - label: Soal pilihan ganda
            name: questions
            widget: quiz-questions
            allow_add: ${allowed('cbt','add')}
            allow_edit: ${allowed('cbt','edit')}
            allow_remove: ${allowed('cbt','delete')}
`;
    }
  }
  if(packageIndex>=0) {
    const rows=await env.ADMIN_PREVIEW_DB.prepare('SELECT id,title FROM admin_bank_names').bind().all();
    const names=new Map(rows.results.map(r=>[r.id,r.title]));
    sectionsForUser[packageIndex]=sectionsForUser[packageIndex].replace(/(      - name: ([\w-]+)\n        label: ).+/g,
      (line,start,id)=>names.has(id)?start+JSON.stringify(names.get(id)):line);
  }
  if (url.pathname.endsWith('/config.yml') && request.method === 'GET') {
    const cleaned = header.replace(/^locale: .+$/m,'locale: admin-local').replace(/^backend:\n(?:[ \t]+[^\n]*\n)+/m,
      'backend:\n  name: proxy\n  proxy_url: '+url.origin+apiPath+'/decap\n')
      .replace(/^site_url: .+$/m,'site_url: '+url.origin);
    return new Response(cleaned+sectionsForUser.map(section=>{
      const name=section.split('\n',1)[0];
      if (Object.hasOwn(collectionPaths,name)) {
        const configured=section.replace(/widget: relation\n +collection: (\w+)\n +search_fields: .*\n +display_fields: .*\n +value_field: id/g,
          (original,related)=>{
            if (allowed(related)) return original;
            const options=Object.entries(collectionSources)
              .filter(([path,item])=>collectionFor(path)===related && item.status!=='draft')
              .map(([,item])=>({label:item.title,value:item.id}));
            return 'widget: select\n        options: '+JSON.stringify(options);
          });
        return '  - name: '+configured.replace(/^    delete: (?:false|true)\n/m,'').replace('create: true','create: '+allowed(name,'add')+'\n    delete: '+(name!=='study_blocks'&&allowed(name,'delete')));
      }
      return '  - name: '+section
      .replace('name: block, widget: string, default: ksi','name: block, widget: select, default: ksi, options: '+JSON.stringify(liveBlocks().map(b=>({label:b.title,value:b.code}))))
      .replace(/(name: (?:questions|recall)\n)( +)widget: list/g,(_,name,indent)=>name+indent+'widget: quiz-questions\n'+indent+'allow_edit: '+(owner||permissions.cbt?.includes('edit')||false))
      .replaceAll('allow_add: false','allow_add: '+allowed('cbt','add'))
      .replaceAll('allow_remove: false','allow_remove: '+allowed('cbt','delete'))
      .replace('create: true','create: '+allowed('recipes','add')+'\n    delete: false')
      .replace(/      - \{label: Status, name: status,.+/, '      - {name: status, widget: hidden, default: draft}'); }).join(''),{
      headers:{'Content-Type':'text/yaml; charset=utf-8','Cache-Control':'private, no-store'}
    });
  }
  if (request.method !== 'POST' || !url.pathname.endsWith('/decap')) return quizResponse({error:'method'},405);
  if (request.headers.get('Origin') !== url.origin) return quizResponse({error:'origin'},403);
  const payload = await request.json().catch(()=>null);
  const {action,params={}} = payload ?? {};
  if (action === 'info') return quizResponse({repo:'Ruang admin',publish_modes:['simple'],type:'local_fs'});
  if (['getMedia','persistMedia','getMediaFile'].includes(action)) {
    const mediaFeatures=['journal','products','about_archive'];
    if (!mediaFeatures.some(name=>allowed(name))) return action==='getMedia'?quizResponse([]):quizResponse({},403);
    if (action==='getMedia') {
      // Decap proxy decodes each list item just like a getMediaFile response.
      const files=await Promise.all(mediaNames.map(name=>readCollectionMedia(env,url,uploadPrefix+name)));
      return quizResponse(files.filter(Boolean));
    }
    if (action==='persistMedia' && !mediaFeatures.some(name=>allowed(name,'edit')||allowed(name,'add'))) return quizResponse({},403);
    const media = action==='persistMedia' ? await collectionMedia(env,params.asset) :
      await readCollectionMedia(env,url,params.path);
    return media?quizResponse(media):quizResponse({error:'Gunakan nama gambar baru dan ukuran maksimal 1 MB.'},422);
  }
  if (action === 'getDeployPreview') return quizResponse(null);

  const file=params.dataFiles?.[0]?.path ?? params.entry?.path ?? params.path ?? params.paths?.[0] ?? params.files?.[0]?.path;
  if (collectionFor(file) || (params.folder && params.folder!==contentRoot+'study-prescriptions')) {
    const user=await collectionUser(request,settings,url,apiPath);
    if (user instanceof Response) return user;
    if (collectionFor(file)==='study_blocks' && ['deleteFile','deleteFiles'].includes(action)) {
      const links=await blockLinks(env,url,file.split('/').pop().slice(0,-5));
      if(links.blocked) return failChange('Blok masih terhubung dengan paket, materi, atau resep.');
    }
    return collectionDecap(env,user,user.allowed,action,params);
  }
  const target = new URL(apiPath+'/items',url);
  const result = await adminAccess(new Request(target,{headers:request.headers}),settings,target);
  if (!result.ok) return result;
  const {items} = await result.json();
  const bankFiles = new Map([...sectionsForUser.join('').matchAll(/^        file: faisal-site\/public\/([a-z0-9-]+)-questions\.json$/gm)]
    .map(([,bank])=>['faisal-site/public/'+bank+'-questions.json',bank]));
  const folder = 'faisal-site/content/study-prescriptions';
  function recipePath(row) { return folder+'/'+JSON.parse(row.content).id+'.json'; }
  async function entry(file,label) {
    let value;
    if (bankFiles.has(file)) {
      const bank = bankFiles.get(file);
      if(await env.ADMIN_PREVIEW_DB.prepare('SELECT 1 FROM admin_bank_names WHERE id=? AND removed=1').bind(bank).first()) return null;
      if (packagePattern.test(bank)) return packageEntry(env.ADMIN_PREVIEW_DB,bank,label);
      const prefix = '/'+bank+'-questions';
      const bankAsset = [...quizBankPaths].find(assetPath => assetPath.startsWith(prefix+'.')) ?? prefix+'.json';
      const baseline = await assets.fetch(new Request(new URL(bankAsset,url)));
      if (!baseline.ok) return null;
      value = await baseline.json();
      value._nextIds={};
      for (const section of ['questions','recall']) {
        if (!Object.hasOwn(value,section)) continue;
        value._nextIds[section]=1+Math.max(0,...items.filter(r=>r.id.startsWith(bank+':'+section+':')).map(r=>Number(r.id.split(':').pop())));
        value[section] = items.filter(row=>row.feature==='cbt').map(row=>({...row,data:JSON.parse(row.content)}))
          .filter(row=>row.data.bank===bank && row.data.section===section && !row.data.removed)
          .sort((a,b)=>a.data.id-b.data.id)
          .map(({data:{bank,section,...data},title})=>({...data,question:title}));
      }
    } else if (allowed('recipes')) {
      const row = items.find(item=>item.feature==='recipes' && recipePath(item)===file);
      if (row) value = {...JSON.parse(row.content),title:row.title,
        status:row.published?.title===row.title && row.published?.content===row.content?'published':'draft'};
    }
    if (!value) return null;
    const id = await quizHash(JSON.stringify(value));
    return {data:JSON.stringify({...value,_previewRevision:id}),file:{path:file,label,id}};
  }
  if (action === 'entriesByFolder' && allowed('recipes') && params.folder === folder) {
    return quizResponse(await Promise.all(items.filter(row=>row.feature==='recipes').map(row=>entry(recipePath(row)))));
  }
  if (action === 'entriesByFiles' && Array.isArray(params.files) && params.files.length<=500 &&
      params.files.every(file=>bankFiles.has(file?.path))) {
    return quizResponse((await Promise.all(params.files.map(file=>entry(file.path,file.label)))).filter(Boolean));
  }
  if (action === 'getEntry') {
    const value = await entry(params.path);
    return value ? quizResponse(value) : quizResponse({error:'entry_not_found'},404);
  }
  if (action === 'persistEntry') {
    const batch = params.dataFiles ?? [params.entry];
    if (!Array.isArray(batch) || batch.length !== 1 || params.assets?.length) return quizResponse({error:'invalid_entry'},422);
    const {path:file,raw,newPath} = batch[0] ?? {};
    if (typeof raw !== 'string' || raw.length > 500000 || (newPath && newPath !== file)) {
      return quizResponse({error:'invalid_entry'},422);
    }
    let value;
    try { value = JSON.parse(raw); } catch { return quizResponse({error:'invalid_entry'},422); }
    if (!value || typeof value !== 'object' || Array.isArray(value)) return quizResponse({error:'invalid_entry'},422);

    const saved = await entry(file);
    if (!saved && allowed('recipes','add') && file===folder+'/'+value.id+'.json') {
      const {title,status,_previewRevision,...fields}=value;
      const headers=new Headers(request.headers);
      headers.set('Content-Type','application/json');
      return adminAccess(new Request(target,{method:'POST',headers,body:JSON.stringify({
        action:'add',feature:'recipes',title,content:JSON.stringify(fields)})}),settings,target);
    }
    if (!saved) return quizResponse({error:'entry_not_found'},404);
    const previous = JSON.parse(saved.data);
    if (value._previewRevision !== saved.file.id) return quizResponse({error:'Muat ulang paket sebelum menyimpan perubahan baru.'},409);
    delete value._previewRevision;
    const sorted = (_,v)=>v && typeof v==='object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v;
    let change;
    if (bankFiles.has(file)) {
      const bank = bankFiles.get(file);
      if (packagePattern.test(bank)) {
        const user=await collectionUser(request,settings,url,apiPath);
        return user instanceof Response ? user : savePackage(env.ADMIN_PREVIEW_DB,user,bank,value,saved.file.id);
      }
      const user=await collectionUser(request,settings,url,apiPath);
      return user instanceof Response ? user : saveLegacyBank(env.ADMIN_PREVIEW_DB,user,bank,items,previous,value,sorted);
    } else {
      const row = items.find(item=>item.feature==='recipes' && recipePath(item)===file);
      if (!row || value.id!==previous.id) return quizResponse({error:'invalid_recipe_id'},422);
      const {title,status,...fields} = value;
      change = {feature:'recipes',id:row.id,revision:row.revision,title,content:JSON.stringify(fields)};
    }
    const headers = new Headers(request.headers);
    headers.set('Content-Type','application/json');
    const response = await adminAccess(new Request(target,{method:'POST',headers,
      body:JSON.stringify({...change,action:'edit'})}),settings,target);
    return response.ok ? quizResponse({message:'Draf tersimpan'}) : response;
  }
  return quizResponse({error:'preview_editor_write_unavailable'},409);
}


async function publishAdminPreview(request, settings, env, url, path) {
  if (request.method !== 'POST') return quizResponse({error:'method'},405);
  if (request.headers.get('Origin') !== url.origin) return quizResponse({error:'origin'},403);
  const profileUrl = new URL(path,url);
  const profile = await adminAccess(new Request(profileUrl,{headers:request.headers}),settings,profileUrl);
  if (!profile.ok) return profile;
  const {owner,permissions} = await profile.json();
  const input = await request.json().catch(()=>null);
  if (typeof input?.id !== 'string' || input.id.length > 200 || !Number.isSafeInteger(input.revision)) {
    return quizResponse({error:'invalid_revision'},400);
  }
  const db = settings.STUDY_ACCOUNTS_DB;
  const token = quizCookie(request,settings.sessionCookieName);
  const session = await db.prepare('SELECT admin_email_hash FROM quiz_login WHERE token_hash=? AND expires>?')
    .bind(await quizHash(token),Date.now()).first();
  if (!session) return quizResponse({error:'login'},401);
  const authorized = owner ? ['recipes','cbt'] : ['recipes','cbt'].filter(feature=>permissions[feature]?.includes('publish'));
  if (!authorized.length) return quizResponse({error:'forbidden'},403);

  const draft = await db.prepare('SELECT feature,title,content,published,revision FROM study_admin_items WHERE id=?')
    .bind(input.id).first();
  if (!draft || !authorized.includes(draft.feature)) return quizResponse({error:'forbidden'},403);
  if (draft.revision !== input.revision) return quizResponse({error:'release_conflict'},409);
  const data = JSON.parse(draft.content);
  const contentError = message => quizResponse({error:message},422);
  let quota = '';
  let uniqueDraft;
  let uniqueParams;
  const quotaParams = [];
  if (draft.feature === 'recipes') {
    const error = previewRecipeError(data, previewRecipeBlocks);
    if (error) return contentError('Resep ' + data.id + '. ' + error);
    uniqueDraft = "json_extract(json_extract(other.published,'$.content'),'$.id')=?";
    uniqueParams = [data.id];
  } else {
    const bankAsset = [...quizBankPaths].find(asset => quizBankName(asset) === data.bank);
    if (!bankAsset && quizBankPaths.size) return contentError('Paket soal tidak ditemukan.');
    const file = await env.ASSETS.fetch(new Request(new URL(bankAsset ?? ('/'+data.bank+'-questions.json'),url)));
    if (!file.ok) return contentError('Paket soal tidak ditemukan.');
    const bank = await file.json();
    if (data.removed===true) {
      const user=await collectionUser(request,settings,url,path);
      return user instanceof Response?user:publishRemoval(db,user,input,draft,data,bank);
    }
    if (!Number.isSafeInteger(data.id) || !['questions','recall'].includes(data.section) ||
        !Array.isArray(bank[data.section]) || (data.topic!=null && typeof data.topic!=='string')) {
      return contentError('Periksa paket, jenis soal, dan topik.');
    }
    if (data.section === 'questions' && (!Array.isArray(data.options) || data.options.length < 2 ||
        data.options.length > 5 || !data.options.every(previewText) || !Number.isInteger(data.correct) ||
        data.correct < 0 || data.correct >= data.options.length || !previewText(data.explanation))) {
      return contentError('Periksa pilihan jawaban, kunci, dan pembahasan.');
    }
    if (data.section === 'recall' && !previewText(data.answer)) return contentError('Isi jawaban singkat.');
    if (typeof data.image === 'string' && data.image.startsWith(adminImagePath)) {
      const key = data.image.slice(adminImagePath.length);
      if (!previewImageKey.test(key) || !env.ADMIN_PREVIEW_IMAGES || !await env.ADMIN_PREVIEW_IMAGES.get(key)) {
        return contentError('Gambar tidak ditemukan. Unggah ulang gambar soal.');
      }
    } else if (data.image && (typeof data.image !== 'string' ||
        !/^\/quiz-images\/[A-Za-z0-9_./-]+\.(?:jpe?g|png|webp|gif|avif)$/i.test(data.image) ||
        data.image.split('/').includes('..'))) {
      return contentError('Unggah gambar soal dari editor.');
    }
    uniqueDraft = `json_extract(json_extract(other.published,'$.content'),'$.bank')=?
      AND json_extract(json_extract(other.published,'$.content'),'$.section')=?
      AND json_extract(json_extract(other.published,'$.content'),'$.id')=?`;
    uniqueParams = [data.bank,data.section,data.id];
    const previous = draft.published && JSON.parse(JSON.parse(draft.published).content);
    const priorTopic=previous?.topic||previous?.quotaTopic;
    const minimum = bank.quota?.[priorTopic];
    if (data.section === 'questions' && priorTopic !== (data.topic||data.quotaTopic) && Number.isInteger(minimum) && minimum > 0) {
      quota = `AND (SELECT COUNT(*) FROM study_admin_items other
        WHERE other.feature='cbt' AND other.id<>i.id AND other.published IS NOT NULL
          AND json_extract(json_extract(other.published,'$.content'),'$.bank')=?
          AND json_extract(json_extract(other.published,'$.content'),'$.section')='questions'
          AND coalesce(nullif(json_extract(json_extract(other.published,'$.content'),'$.topic'),''),json_extract(json_extract(other.published,'$.content'),'$.quotaTopic'))=?) >= ?`;
      quotaParams.push(data.bank, priorTopic, minimum);
    }
  }
  const member = owner ? null : await db.prepare('SELECT email FROM study_admin_access WHERE email_hash=?')
    .bind(session.admin_email_hash).first();
  const id = crypto.randomUUID();
  const grantCheck = owner ? '1' : `EXISTS (
    SELECT 1 FROM study_admin_access a, json_each(a.permissions, '$.' || i.feature) permission
    WHERE a.email_hash=? AND permission.value='publish'
  )`;
  const params = [id, await profileName(db,session.admin_email_hash,owner?'Pemilik':'Anggota'),
    new Date().toISOString(),input.id,input.revision,authorized[0],authorized[1] ?? null];
  if (!owner) params.push(session.admin_email_hash);
  const prepare = db.prepare(`INSERT INTO study_admin_preview_release(id,item_id,revision,feature,actor,title,content,created_at,state)
    SELECT ?,i.id,i.revision,i.feature,?,i.title,i.content,?,'building' FROM study_admin_items i
    WHERE i.id=? AND i.revision=? AND i.feature IN (?,?) AND ${grantCheck}
      AND EXISTS (SELECT 1 FROM quiz_login WHERE token_hash=? AND expires>?)
      AND (i.published IS NULL OR json_extract(i.published,'$.content') <> i.content OR json_extract(i.published,'$.title') <> i.title)
      AND NOT EXISTS (SELECT 1 FROM study_admin_items other WHERE other.feature=i.feature
        AND other.id<>i.id AND other.published IS NOT NULL AND ${uniqueDraft})
      ${quota}
    ON CONFLICT(item_id,revision) DO UPDATE SET id=excluded.id,actor=excluded.actor,created_at=excluded.created_at,state='building'
      WHERE study_admin_preview_release.state IN ('queued','failed')`).bind(...params, await quizHash(token), Date.now(), ...uniqueParams, ...quotaParams);
  // The database trigger saves the exact revision and records the publication in the same transaction.
  const finish = db.prepare("UPDATE study_admin_preview_release SET state='deployed' WHERE id=? AND state='building'").bind(id);
  const [, result] = await db.batch([prepare,finish,auditChange(db,{owner,actor:params[1],identity:session.admin_email_hash},input.id,draft.feature,'publish',draft.title,
    draft.published?JSON.parse(JSON.parse(draft.published).content):null,data)]);
  return result.meta.changes ? quizResponse({id,state:'deployed'}) :
    quota ? contentError('Kuota soal untuk topik sebelumnya belum terpenuhi, atau draf sudah berubah.') :
    quizResponse({error:'release_conflict'},409);
}
