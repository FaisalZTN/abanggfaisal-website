const packagePrefix = 'faisal-site/public/';
const packagePattern = /^[a-z0-9-]+-paket-[a-f0-9-]{36}$/;
const packageApi = '/api/study-account/packages';

async function avatarStore(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS admin_avatars (identity TEXT PRIMARY KEY, image TEXT NOT NULL)').bind().run();
}
async function profileAvatar(db, identity) {
  await avatarStore(db);
  return (await db.prepare('SELECT image FROM admin_avatars WHERE identity=?').bind(identity).first())?.image ?? null;
}
async function adminLoginStore(db) {
  await db.prepare('CREATE TABLE IF NOT EXISTS admin_last_login (identity TEXT PRIMARY KEY, time TEXT NOT NULL)').bind().run();
}
async function profileTheme(db, identity) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_themes (
    identity TEXT PRIMARY KEY, theme TEXT NOT NULL CHECK(theme IN ('light','dark','system'))
  )`).bind().run();
  return (await db.prepare('SELECT theme FROM admin_themes WHERE identity=?').bind(identity).first())?.theme ?? 'dark';
}
async function profileName(db,identity,fallback) {
  await db.prepare('CREATE TABLE IF NOT EXISTS admin_names (identity TEXT PRIMARY KEY,name TEXT NOT NULL)').bind().run();
  const row=await db.prepare('SELECT name FROM admin_names WHERE identity=?').bind(identity).first();
  return row?.name || fallback;
}

async function packageStore(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_packages (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, block TEXT NOT NULL, draft TEXT NOT NULL,
    revision INTEGER DEFAULT 1, published TEXT, version TEXT, released INTEGER DEFAULT 0)`).bind().run();
  return db;
}

async function publicPackages(env,path) {
  const db=env.ADMIN_PREVIEW_DB;
  await changeStore(db);
  const names=(await db.prepare('SELECT id,live,hidden FROM admin_bank_names WHERE released>0').bind().all()).results;
  if (path===packageApi) {
    const rows=await db.prepare(`SELECT id,title,block,json_array_length(published) AS count
      FROM admin_packages WHERE published IS NOT NULL ORDER BY title`).bind().all();
    const packages=rows.results.filter(r=>!names.some(n=>n.id===r.id&&n.hidden));
    for (const pkg of packages) pkg.title=names.find(n=>n.id===pkg.id)?.live||pkg.title;
    return quizResponse({blocks:liveBlocks(),names:names.map(n=>n.hidden?{id:n.id,hidden:true}:n),packages});
  }
  if(names.some(n=>n.hidden && path===packageApi+'/'+n.id)) return quizResponse({},404);
  const row=await db.prepare('SELECT published,version FROM admin_packages WHERE id=?')
    .bind(path.slice(packageApi.length+1)).first();
  if (!row?.published) return quizResponse({},404);
  const questions=JSON.parse(row.published);
  for (const q of questions) if(q.image?.startsWith(adminImagePath)) {
    q.image=previewImagePath+q.image.slice(adminImagePath.length);
  }
  return quizResponse({questions,version:row.version});
}

async function packageWrite(db,user,action,id,title,statement,before,after) {
  if (!user.allowed('cbt',action)) return quizResponse({error:'forbidden'},403);
  const activity=db.prepare('INSERT INTO study_admin_activity(time,actor,feature,action,title) SELECT ?,?,?,?,? WHERE changes()>0')
    .bind(new Date().toISOString(),user.actor,'cbt',action,title);
  const [saved]=await db.batch([statement,activity,auditChange(db,user,id,"cbt",action,title,before,after||{title})]);
  return saved.meta.changes ? quizResponse({id,state:action==='publish'?'deployed':'draft'}) :
    quizResponse({error:'Muat ulang paket sebelum menyimpan.'},409);
}

async function packageAction(request,env,user,input) {
  const db=await packageStore(env.ADMIN_PREVIEW_DB);
  if (input.action==='add') {
    const title=typeof input.title==='string'?input.title.trim():'';
    const block=liveBlocks().find(b=>b.code===input.block);
    if (!block || !/^[a-z0-9-]{1,70}$/.test(input.block) || !title || title.length>100 || /[\x00-\x1f]/.test(title)) return quizResponse({},422);
    const deleted=(await collectionRows(db)).find(r=>r.path===contentRoot+'study-blocks/'+block.id+'.json' && r.draft==='null');
    if(deleted) return failChange('Blok sedang dihapus.');
    const id=input.block+'-paket-'+crypto.randomUUID();
    return packageWrite(db,user,'add',id,title,db.prepare(
      "INSERT INTO admin_packages(id,title,block,draft) VALUES(?,?,?,'[]')").bind(id,title,input.block));
  }
  if (!user.allowed('cbt','publish')) return quizResponse({error:'forbidden'},403);
  const row=await db.prepare('SELECT * FROM admin_packages WHERE id=?').bind(input.id).first();
  if (!row || row.revision!==input.revision) return quizResponse({},409);
  const questions=JSON.parse(row.draft);
  const invalid=message=>quizResponse({error:message},422);
  if (!questions.length) return invalid('Tambahkan minimal satu soal sebelum menerbitkan paket.');
  for (const [i,q] of questions.entries()) {
    if (typeof q.question!=='string' || !q.question.trim() || typeof q.explanation!=='string' || !q.explanation.trim() || !Array.isArray(q.options) ||
        q.options.length<2 || q.options.length>5 || !q.options.every(t=>typeof t==='string' && t.trim()) ||
        !Number.isInteger(q.correct) || !q.options[q.correct]) return invalid('Lengkapi pertanyaan, pilihan, kunci, dan pembahasan soal '+(i+1)+'.');
    if (q.image && (typeof q.image!=='string' || !q.image.startsWith(adminImagePath) || !previewImageKey.test(q.image.slice(adminImagePath.length)) ||
        !await env.ADMIN_PREVIEW_IMAGES.head(q.image.slice(adminImagePath.length)))) return invalid('Unggah ulang gambar soal '+(i+1)+'.');
    questions[i]={id:q.id,question:q.question,options:q.options,correct:q.correct,explanation:q.explanation,
      topic:typeof q.topic==='string'?q.topic.trim():''};
    for (const key of ['image','imageCaption','source','note']) if (typeof q[key]==='string') questions[i][key]=q[key];
  }
  return packageWrite(db,user,'publish',row.id,row.title,db.prepare(
    'UPDATE admin_packages SET published=?,version=?,released=revision WHERE id=? AND revision=? AND released<>revision')
    .bind(JSON.stringify(questions),crypto.randomUUID(),row.id,row.revision),{questions:JSON.parse(row.published||'[]')},{questions});
}

async function packageEntry(db,id,label) {
  const row=await db.prepare('SELECT draft,revision FROM admin_packages WHERE id=?').bind(id).first();
  if (!row) return null;
  return {data:JSON.stringify({questions:JSON.parse(row.draft),_previewRevision:String(row.revision)}),
    file:{path:packagePrefix+id+'-questions.json',label,id:String(row.revision)}};
}

async function savePackage(db,user,id,value,revision) {
  const row=await db.prepare('SELECT * FROM admin_packages WHERE id=?').bind(id).first();
  if (!row || String(row.revision)!==revision) return quizResponse({},409);
  const before=JSON.parse(row.draft);
  const next=value.questions;
  if (!Array.isArray(next) || next.some(q=>!Number.isSafeInteger(q?.id)||q.id<1) ||
      new Set(next.map(q=>q.id)).size!==next.length) return quizResponse({},422);
  const old=new Map(before.map(q=>[q.id,q]));
  const action=next.some(q=>old.has(q.id) && JSON.stringify(old.get(q.id))!==JSON.stringify(q))?'edit':
    next.some(q=>!old.has(q.id))?'add':next.length<before.length?'delete':'edit';
  if (before.some(q=>!next.some(n=>n.id===q.id)) && !user.allowed('cbt','delete')) return quizResponse({},403);
  if (next.some(q=>!before.some(n=>n.id===q.id)) && !user.allowed('cbt','add')) return quizResponse({},403);
  return packageWrite(db,user,action,id,row.title,db.prepare(
    'UPDATE admin_packages SET draft=?,revision=revision+1 WHERE id=? AND revision=?')
    .bind(JSON.stringify(next),id,row.revision),{questions:before},{questions:next});
}
