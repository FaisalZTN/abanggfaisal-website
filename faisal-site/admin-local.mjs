import {database, quizHash, quizSignIn, adminAccess, quizCookie} from './admin-db.mjs';
import {decap} from './admin-decap.mjs';
import {seed,snapshot} from './admin-content.mjs';

export const base='http://127.0.0.1:8202';
const account='/api/study-account';
const admin=account+'/admin';
const session='__Host-study-session';
const flow='__Host-study-login';
const denied=(status=403)=>Response.json({error:'Akses ditolak.'},{status});
const redirect=path=>new Response(null,{status:303,headers:{Location:path}});
const page=message=>new Response(`<!doctype html><html lang="id"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Admin lokal</title>
<style>body{margin:12vh auto;padding:24px;max-width:440px;color:#111e49;font:16px/1.6 system-ui}a{display:inline-block;background:#1b409c;color:white;border-radius:10px;padding:10px 18px;text-decoration:none}</style>
<img src="/favicon.svg" width="44" alt=""><h1>Ruang kerja</h1><p>${message}</p>
<a href="/api/study-account/login">Masuk dengan Google</a></html>`,{headers:{'Content-Type':'text/html; charset=utf-8'}});

export function createAdmin(settings, path, publish) {
  const {sql,db}=database(path);
  if (!sql.prepare("SELECT name FROM pragma_table_info('quiz_login') WHERE name='display_name'").get()) {
    sql.exec('ALTER TABLE quiz_login ADD COLUMN display_name TEXT');
  }
  const env={STUDY_ADMIN_OWNER:settings.owner,STUDY_ACCOUNTS_DB:db,STUDY_GOOGLE_ORIGIN:base,
    STUDY_GOOGLE_CLIENT_ID:settings.client,STUDY_GOOGLE_CLIENT_SECRET:settings.secret,
    recordLocalAdminName: (hash,name) => sql.prepare('UPDATE quiz_login SET display_name=? WHERE token_hash=?').run(name,hash)
  };
  sql.exec(`CREATE TABLE IF NOT EXISTS local_activity (
    id INTEGER PRIMARY KEY, time TEXT NOT NULL, actor TEXT NOT NULL, feature TEXT NOT NULL,
    action TEXT NOT NULL, title TEXT NOT NULL
  )`);
  sql.exec('CREATE TABLE IF NOT EXISTS local_release (id INTEGER PRIMARY KEY)');
  if (!sql.prepare('SELECT 1 FROM study_admin_items LIMIT 1').get()) {
    sql.exec('BEGIN');
    try { seed(sql); sql.exec('COMMIT'); }
    catch(error) { sql.exec('ROLLBACK'); throw error; }
  } else if(sql.prepare('SELECT 1 FROM local_release').get()) {
    publish(snapshot(sql));
  }
  const states=new Map();
  async function route(req) {
    const url=new URL(req.url);
    const p=url.pathname;
    if(url.origin!==base || !['POST','GET'].includes(req.method)) return denied();
    if(req.method==='POST' && req.headers.get('origin')!==base) return denied();
    if(p==='/owner'||p==='/editor') return denied(404);
    if(p===account+'/login' && req.method==='GET') {
      const result=await quizSignIn(req,env,url);
      for(const [key,expiry] of states) if(expiry<Date.now()) states.delete(key);
      states.set(new URL(result.headers.get('location')).searchParams.get('state'),Date.now()+600000);
      return result;
    }
    if(p===account+'/callback' && req.method==='GET') {
      const state=url.searchParams.get('state');
      if(!(states.get(state)>Date.now()) || !quizCookie(req,flow).startsWith(state+'.')) return denied();
      states.delete(state);
      const result=await quizSignIn(req,env,url);
      result.headers.set('Location',result.headers.get('location').includes('login=failed')?'/admin/?failed=1':'/admin/');
      return result;
    }
    if(p===account+'/logout' && req.method==='POST') {
      sql.prepare('DELETE FROM quiz_login WHERE token_hash=?').run(await quizHash(quizCookie(req,session)));
      const response=redirect('/admin/');
      response.headers.set('Set-Cookie',session+'=; HttpOnly; Secure; Path=/; Max-Age=0; SameSite=Lax');
      response.headers.set('Clear-Site-Data','"storage"');
      return response;
    }
    if(p==='/admin') return redirect('/admin/');
    if(p===admin) return adminAccess(req,env,url);
    if(!p.startsWith('/admin/') && !p.startsWith('/api/')) return null;
    const profile=await adminAccess(new Request(base+admin,{headers:req.headers}),env,new URL(base+admin));
    if(!profile.ok) {
      if(p==='/admin/' || p==='/admin/index.html') return page(profile.status===403?
        'Akun ini belum diberi izin. Pilih Gmail lain atau hubungi pemilik.':
        url.searchParams.has('failed')?'Login gagal. Silakan coba lagi.':'Gunakan Gmail yang terdaftar sebagai anggota.');
      return denied(profile.status);
    }
    const user=await profile.json();
    if(p===account) {
      const hash=await quizHash(quizCookie(req,session));
      const name=sql.prepare('SELECT display_name FROM quiz_login WHERE token_hash=?').get(hash)?.display_name;
      return Response.json({mode:'local',memberStorage:true,displayName:name ?? (user.owner ? 'Pemilik' : 'Anggota')});
    }
    if(p==='/api/v1'||p==='/admin/config.yml'||['/pending','/publish','/discard','/activity'].some(suffix=>p===admin+suffix)) {
      const items=async change=>{
        const target=new URL(base+admin+'/items');
        const headers=new Headers({Cookie:req.headers.get('cookie')||'',Origin:base,'Content-Type':'application/json'});
        return adminAccess(new Request(target,{method:change?'POST':'GET',headers,body:JSON.stringify(change)}),env,target);
      };
      const hash=await quizHash(quizCookie(req,session));
      const actor=sql.prepare('SELECT display_name FROM quiz_login WHERE token_hash=?').get(hash)?.display_name
        ?? (user.owner ? 'Pemilik' : 'Anggota');
      return decap({req,p,sql,user,items,publish,actor});
    }
    if(p.startsWith('/api/') || p.startsWith('/admin/access/') && p!=='/admin/access/permissions.js') return denied();
    return null;
  }
  // Serialize checks with mutations, including revocation and rollback.
  let queue=Promise.resolve();
  return req=>{
    const result=queue.then(()=>route(req));
    queue=result.catch(()=>{});
    return result;
  };
}
