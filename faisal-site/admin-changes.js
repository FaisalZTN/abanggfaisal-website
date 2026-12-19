// Stable block IDs differ from the public quiz selector for two legacy blocks.
const blockCode=id=>({'neuropsikiatri':'knp','metodologi-riset-ii':'metpen'})[id] || id;
const bankBlock=id=>id.split('-')[0];
const failChange=(error,status=422)=>quizResponse({error},status);
async function changeStore(db) {
  await packageStore(db);
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_bank_names(
    id TEXT PRIMARY KEY,title TEXT NOT NULL,removed INTEGER DEFAULT 0,revision INTEGER NOT NULL,
    live TEXT,hidden INTEGER DEFAULT 0,released INTEGER DEFAULT 0)`).bind().run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_changes(
    seq INTEGER PRIMARY KEY, item TEXT, feature TEXT, actor TEXT, role TEXT, time TEXT,
    action TEXT, title TEXT, before TEXT, after TEXT)`).bind().run();
}
function auditChange(db,user,item,feature,action,title,before,after) {
  return db.prepare(`INSERT INTO admin_changes(item,feature,actor,role,time,action,title,before,after)
    SELECT ?,?,?,?,?,?,?,?,? WHERE changes()>0`).bind(item,feature,user.actor,user.owner?'Pemilik':'Anggota',
    new Date().toISOString(),action,title,JSON.stringify(before??null),JSON.stringify(user.identity ? { ...after, _actorIdentity:user.identity } : after??null));
}
async function bankIndex(env,url) {
  const db=env.ADMIN_PREVIEW_DB;
  const config=await env.ASSETS.fetch(new Request(new URL('/admin/config.yml',url)));
  const banks=new Map();
  for (const [,id,title] of (await config.text()).replaceAll('\r','').matchAll(/^      - name: ([\w-]+)\n        label: ['"]?(.+?)['"]?\n        file: faisal-site\/public\//gm)) {
    banks.set(id,{id,title:title.replace(/^(KSI|KNP) · /,''),block:bankBlock(id),count:0,draft:false});
  }
  const stats=await db.prepare(`SELECT json_extract(content,'$.bank') AS bank,
    sum(CASE WHEN json_extract(content,'$.removed') IS NULL THEN 1 ELSE 0 END) AS total,
    max(published IS NULL OR json_extract(published,'$.content')<>content OR json_extract(published,'$.title')<>title) AS draft
    FROM study_admin_items WHERE feature='cbt' GROUP BY bank`).bind().all();
  for(const row of stats.results) if(banks.has(row.bank)) Object.assign(banks.get(row.bank),{count:row.total,draft:!!row.draft});
  for(const row of (await db.prepare('SELECT id,title,block,json_array_length(draft) AS count,revision<>released AS draft FROM admin_packages').bind().all()).results) banks.set(row.id,row);
  for(const row of (await db.prepare('SELECT * FROM admin_bank_names').bind().all()).results) {
    const bank=banks.get(row.id);
    if (!bank) continue;
    if(row.hidden===1) banks.delete(row.id);
    else Object.assign(bank,{title:row.title,archived:row.hidden===2,removed:row.removed===1,revision:row.revision,draft:!!bank.draft || row.revision!==row.released});
  }
  const updates=await db.prepare("SELECT item,max(time) AS time FROM admin_changes WHERE feature='cbt' GROUP BY item").bind().all();
  for (const {item,time} of updates.results) {
    const bank=banks.get(item.replace(/^bank:/,'').split(':')[0]);
    if(bank && (!bank.updated || bank.updated<time)) bank.updated=time;
  }
  return [...banks.values()];
}
function liveBlocks() {
  const list=Object.entries(collectionSources).filter(([path])=>collectionFor(path)==='study_blocks')
    .map(([,b])=>({id:b.id,code:blockCode(b.id),title:b.title}));
  return list.length?list:['ksi','metpen','knp'].map(code=>({id:code,code,title:code.toUpperCase()}));
}
async function blockLinks(env,url,id) {
  const code=blockCode(id);
  const count=(await bankIndex(env,url)).filter(b=>b.block===code).length;
  const linked=Object.values(collectionSources).some(v=>v?.block===id || v?.blocks?.includes?.(id));
  const drafts=await collectionRows(env.ADMIN_PREVIEW_DB);
  const recipe=await env.ADMIN_PREVIEW_DB.prepare("SELECT 1 FROM study_admin_items WHERE feature='recipes' AND (json_extract(content,'$.block')=? OR json_extract(json_extract(published,'$.content'),'$.block')=?) LIMIT 1").bind(id,id).first();
  return {count,blocked:!!(count || linked || recipe || drafts.some(r=>JSON.parse(r.draft)?.block===id))};
}
async function changeBank(env,url,user,input) {
  const db=env.ADMIN_PREVIEW_DB;
  const {action,id,revision}=input;
  // Existing marker columns: 0 visible, 1 deleted, 2 archived (restorable).
  const lifecycle=['archive','restore'].includes(action);
  const key=id.replace(/^bank:/,'');
  if((!lifecycle&&!['edit','delete','publish','discard'].includes(action)) || !user.allowed('cbt',lifecycle?'edit':action==='discard'?'delete':action)) return failChange('Izin tidak tersedia.',403);
  const bank=(await bankIndex(env,url)).find(b=>b.id===key);
  if(!bank || (bank.revision||0)!==revision) return failChange('Paket berubah. Muat ulang halaman.',409);
  const current=await db.prepare('SELECT * FROM admin_bank_names WHERE id=?').bind(key).first();
  let statement;
  if(action==='publish' || action==='discard') {
    if(current?.removed && action==='publish') {
      const pending=await db.prepare(`SELECT 1 FROM admin_packages WHERE id=? AND revision<>released
        UNION ALL SELECT 1 FROM study_admin_items WHERE feature='cbt' AND json_extract(content,'$.bank')=?
          AND (published IS NULL OR json_extract(published,'$.content')<>content OR json_extract(published,'$.title')<>title) LIMIT 1`).bind(key,key).first();
      if(pending)return failChange('Masih ada draf soal di paket ini.');
    }
    if(!current || current.revision===current.released) return failChange('Draf sudah berubah.',409);
    statement=db.prepare(action==='publish'
      ? 'UPDATE admin_bank_names SET live=title,hidden=removed,released=revision WHERE id=? AND revision=? AND released<>revision'
      : 'UPDATE admin_bank_names SET title=live,removed=hidden,revision=revision+1,released=revision+1 WHERE id=? AND revision=? AND released<>revision').bind(key,revision);
  } else {
    if((lifecycle&&bank.draft)||!!bank.archived!==(action==='restore'))return failChange('Periksa status dan draf paket terlebih dahulu.');
    if(bank.removed) return failChange('Buang draf penghapusan terlebih dahulu.');
    if(action==='delete' && bank.draft) return failChange('Terbitkan atau buang perubahan paket ini terlebih dahulu.');
    const title=action==='edit' && typeof input.title==='string'?input.title.trim():bank.title;
    if(!title || title.length>100 || /[\x00-\x1f]/.test(title)) return failChange('Isi nama paket yang valid.');
    statement=db.prepare(`INSERT INTO admin_bank_names(id,title,removed,revision,live) VALUES(?,?,?,1,?)
      ON CONFLICT(id) DO UPDATE SET title=excluded.title,removed=excluded.removed,revision=revision+1 WHERE revision=?`)
      .bind(key,title,action==='archive'?2:Number(action==='delete'),bank.title,revision);
  }
  const [saved]=await db.batch([statement,auditChange(db,user,'bank:'+key,'cbt',action,bank.title,
    {title:current?.live||bank.title,status:bank.archived?'archived':'published'},action==='delete'||(action==='publish'&&bank.removed)?{removed:true}:{status:action==='archive'||(action==='publish'&&current?.removed===2)||(action==='discard'&&bank.archived)?'archived':'published',title:action==='discard'?current.live:input.title||bank.title})]);
  return saved.meta.changes?quizResponse({state:action==='publish'?'deployed':'draft'}):failChange('Paket berubah.',409);
}
async function discardChange(db,user,{id,revision}) {
  const feature=collectionFor(id);
  let statement,kind,title;
  if(feature) {
    const row=(await collectionRows(db)).find(r=>r.path===id && r.revision===revision);
    if(!row || row.queued===revision || appliedVersions[id]===revision) return failChange('Draf ini sedang diproses atau sudah berubah.',409);
    kind=feature; title=row.title;
    statement=db.prepare('DELETE FROM admin_collections WHERE path=? AND revision=? AND queued IS NOT revision').bind(id,revision);
    if (row.queued) statement=db.prepare('UPDATE admin_collections SET draft=snapshot,revision=queued,title=? WHERE path=? AND revision=? AND queued IS NOT revision').bind(collectionSources[id]?.title||title,id,revision);
  } else if(packagePattern.test(id)) {
    const row=await db.prepare('SELECT title,published FROM admin_packages WHERE id=? AND revision=? AND revision<>released').bind(id,revision).first();
    if(!row) return failChange('Draf berubah.',409);
    kind='cbt'; title=row.title;
    statement=db.prepare(row.published?'UPDATE admin_packages SET draft=published,revision=revision+1,released=revision+1 WHERE id=? AND revision=? AND revision<>released':
      'DELETE FROM admin_packages WHERE id=? AND revision=? AND published IS NULL').bind(id,revision);
  } else {
    const row=await db.prepare("SELECT feature,title,published FROM study_admin_items WHERE id=? AND revision=? AND (published IS NULL OR content<>json_extract(published,'$.content') OR title<>json_extract(published,'$.title'))").bind(id,revision).first();
    if(!row) return failChange('Draf berubah.',409);
    kind=row.feature; title=row.title;
    statement=db.prepare(row.published?"UPDATE study_admin_items SET title=json_extract(published,'$.title'),content=json_extract(published,'$.content'),revision=revision+1 WHERE id=? AND revision=?":
      'DELETE FROM study_admin_items WHERE id=? AND revision=? AND published IS NULL').bind(id,revision);
  }
  if(kind==='cbt' && packagePattern.test(id) && await db.prepare('SELECT 1 FROM admin_bank_names WHERE id=? AND revision<>released').bind(id).first())
    return failChange('Selesaikan draf nama paket terlebih dahulu.');
  if(!user.allowed(kind,'delete')) return failChange('Izin hapus diperlukan.',403);
  const [saved]=await db.batch([statement,auditChange(db,user,id,kind,'discard',title,{title},{removed:true})]);
  return saved.meta.changes?quizResponse({}):failChange('Draf berubah.',409);
}

// Compare by immutable question ID. The displayed number is its position only.
async function saveLegacyBank(db,user,bank,items,previous,value,sorted) {
  const changes=[];
  for(const section of ['questions','recall']) {
    const old=previous[section],next=value[section];
    if (!old && !next) continue;
    if(!Array.isArray(old)||!Array.isArray(next)||next.some(q=>!Number.isSafeInteger(q?.id)||q.id<1)||
      new Set(next.map(q=>q.id)).size!==next.length) return failChange('Nomor soal tidak valid.');
    const before=new Map(old.map(q=>[q.id,q]));
    const after=new Map(next.map(q=>[q.id,q]));
    for(const id of new Set([...before.keys(),...after.keys()])) {
      const from=before.get(id),to=after.get(id);
      if(JSON.stringify(from,sorted)===JSON.stringify(to,sorted)) continue;
      const action=!from?'add':!to?'delete':'edit';
      if(!user.allowed('cbt',action)) return failChange('Izin tidak tersedia.',403);
      const key=bank+':'+section+':'+id;
      const row=items.find(item=>item.id===key);
      if(!from && row) return failChange('Nomor masih dipakai draf. Muat ulang.',409);
      const {question,...fields}=to||from;
      if(typeof question!=='string'||!question.trim()||question.length>4000||'removed' in fields) return failChange('Periksa pertanyaan.');

      // Preserve blueprint membership independently of the optional display label.
      delete fields.quotaTopic;
      if(!fields.topic && (from?.topic||from?.quotaTopic))fields.quotaTopic=from.topic||from.quotaTopic;
      const raw=JSON.stringify({...fields,bank,section,...(!to?{removed:true}:{})});
      if(raw.length>64000) return failChange('Soal terlalu panjang.');
      changes.push({key,action,question,raw,row,from,to});
    }
  }
  if(!changes.length) return quizResponse({message:'Tidak ada perubahan'});
  if(changes.length>40) return failChange('Simpan maksimal 40 perubahan sekaligus.');
  // One failed constraint rolls back the entire D1 batch, including its activity records.
  const statements=[];
  for(const {key,action,question,raw,row,from,to} of changes) {
    if(row) statements.push(db.prepare(`UPDATE study_admin_items SET title=CASE WHEN revision=? THEN ? ELSE NULL END,
      content=?,revision=revision+1 WHERE id=? AND feature='cbt'`).bind(row.revision,question,raw,key));
    else statements.push(db.prepare("INSERT INTO study_admin_items(id,feature,title,content) VALUES(?,'cbt',?,?)").bind(key,question,raw));
    statements.push(auditChange(db,user,key,'cbt',action,question,from,to||{removed:true}));
  }
  try { await db.batch(statements); }
  catch(error) { if(!/constraint/i.test(error.message)) throw error; return failChange('Paket sudah berubah. Muat ulang.',409); }
  return quizResponse({id:changes[0].key,message:'Draf tersimpan'});
}
async function publishRemoval(db,user,input,row,data,bank) {
  if (!user.allowed('cbt','publish')) return failChange('Izin terbit diperlukan.',403);
  const minimum=data.section==='questions'?bank.quota?.[data.topic||data.quotaTopic]||0:0;
  const statement=db.prepare(`DELETE FROM study_admin_items WHERE id=? AND revision=? AND feature='cbt'
    AND (SELECT count(*) FROM study_admin_items WHERE id<>? AND feature='cbt'
    AND json_extract(json_extract(published,'$.content'),'$.bank')=?
    AND json_extract(json_extract(published,'$.content'),'$.section')=?
    AND (?=0 OR coalesce(nullif(json_extract(json_extract(published,'$.content'),'$.topic'),''),json_extract(json_extract(published,'$.content'),'$.quotaTopic'))=?))>=?`)
    .bind(input.id,input.revision,input.id,data.bank,data.section,minimum,data.topic||data.quotaTopic||'',Math.max(minimum,data.section==='questions'?1:0));
  const [saved]=await db.batch([statement,auditChange(db,user,input.id,'cbt','publish',row.title||input.id,data,{removed:true})]);
  return saved.meta.changes?quizResponse({state:'deployed'}):failChange('Sisakan minimal satu soal dan penuhi kuota topik sebelum menerbitkan.');
}
