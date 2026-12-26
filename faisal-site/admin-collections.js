const collectionSources = /* BUILD_COLLECTIONS */ {};
const appliedVersions = /* BUILD_VERSIONS */ {};
const collectionPaths = {
  'study-osce-materials':'study-osce-materials/', journal:'journal/', products:'products/',
  about_archive:'about-archive.json', settings:'profile.json', study_blocks:'study-blocks/',
  study_teachers:'study-teachers/', study_lectures:'study-lectures/', study_comments:'study-comments.json',
  study_guidelines:'study-guidelines.json', study_tutorials:'study-tutorials/'
};
const contentRoot = 'faisal-site/content/';
function collectionFor(file) {
  if (typeof file !== 'string') return;
  return Object.keys(collectionPaths).find(name => {
    const path = contentRoot + collectionPaths[name];
    return path.endsWith('/') ? file.startsWith(path) && /^[a-z0-9_-]+\.json$/i.test(file.slice(path.length)) : path === file;
  });
}
async function collectionRows(db, metadataOnly = false) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_collections (
    path TEXT PRIMARY KEY, feature TEXT NOT NULL, revision INTEGER NOT NULL,
    title TEXT NOT NULL, draft TEXT NOT NULL, queued INTEGER, snapshot TEXT)`).bind().run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_events (
    time TEXT, actor TEXT, feature TEXT, action TEXT, title TEXT)`).bind().run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS admin_builds (
    path TEXT PRIMARY KEY, revision INTEGER NOT NULL, started INTEGER NOT NULL, failure TEXT)`).bind().run();
  if (metadataOnly) return (await db.prepare("SELECT path, feature, revision FROM admin_collections").bind().all()).results;
  return (await db.prepare(`SELECT c.*, b.started, b.failure FROM admin_collections c
    LEFT JOIN admin_builds b ON c.path=b.path AND c.revision=b.revision`).bind().all()).results;
}

const buildWait = 15 * 60 * 1000;
function retryReason(row) {
  if (row.failure) return row.failure;
  if (row.queued === row.revision && (!row.started || Date.now() - row.started >= buildWait)) {
    return 'Hasil penerbitan belum diterima. Periksa halaman situs sebelum mencoba lagi.';
  }
  return null;
}
function pendingCollectionRows(rows, allowed) {
  return rows.filter(row => allowed(row.feature) && appliedVersions[row.path] !== row.revision)
    .map(row => ({
      id:row.path, revision:row.revision, title:row.title, feature:row.feature,
      previous:collectionSources[row.path], data:JSON.parse(row.draft) ?? {removed:true}, canPublish:allowed(row.feature,'publish'),
      queued:row.queued === row.revision, retryReason:retryReason(row)
    }));
}
async function saveCollection(db, profile, file, value, expected, action) {
  const feature = collectionFor(file);
  const title = String(value?.title || value?.name || file.split('/').pop()).slice(0,200);

  const guard = profile.owner ? '1' : `EXISTS(SELECT 1 FROM study_admin_access a, json_each(a.permissions, ?) p
    WHERE email_hash=? AND p.value=?)`;
  const args = profile.owner ? [] : ['$."' + feature + '"',profile.identity,action];
  const change = expected
    ? db.prepare(`UPDATE admin_collections SET draft=?,title=?,revision=revision+1
        WHERE path=? AND revision=? AND ${guard}`).bind(JSON.stringify(value),title,file,expected,...args)
    : db.prepare(`INSERT OR IGNORE INTO admin_collections(path,feature,revision,title,draft)
        SELECT ?,?,1,?,? WHERE ${guard}`).bind(file,feature,title,JSON.stringify(value),...args);
  const [saved] = await db.batch([change,collectionEvent(db,profile,feature,action,title),auditChange(db,profile,file,feature,action,title,collectionSources[file],value??{removed:true})]);
  return saved.meta.changes ? quizResponse({message:'Draf tersimpan'}) : quizResponse({error:'Muat ulang koleksi.'},409);
}
function collectionEvent(db,profile,feature,action,title) {
  return db.prepare('INSERT INTO admin_events SELECT ?,?,?,?,? WHERE changes()>0')
    .bind(new Date().toISOString(),profile.actor,feature,action,title);
}
async function collectionDecap(env,profile,allowed,action,params) {
  const db=env.ADMIN_PREVIEW_DB;
  const forbidden = () => quizResponse({error:'Akses ditolak.'},403);
  const rows = new Map((await collectionRows(db)).map(row=>[row.path,row]));
  function read(file,label) {
    const row = rows.get(file);
    const value = row && appliedVersions[file]!==row.revision ? JSON.parse(row.draft) : collectionSources[file];
    if (!value) return null;
    const id = String(row?.revision ?? 0);
    return {file:{path:file,label,id},data:JSON.stringify({...value,_previewRevision:id})};
  }
  if (action === 'entriesByFolder') {
    const prefix = params.folder+'/';
    const paths = new Set([...Object.keys(collectionSources),...rows.keys()]);
    return quizResponse([...paths].filter(file=>file.startsWith(prefix) && allowed(collectionFor(file)))
      .map(file=>read(file)).filter(Boolean));
  }
  if (action === 'entriesByFiles') {
    if (!params.files.every(f=>allowed(collectionFor(f.path)))) return forbidden();
    return quizResponse(params.files.map(f=>read(f.path,f.label)).filter(Boolean));
  }
  const entry = params.dataFiles?.[0] ?? params.entry;
  const file = entry?.path ?? params.path ?? params.paths?.[0];
  const feature = collectionFor(file);
  if (!feature || !allowed(feature)) return forbidden();
  if (action === 'getEntry') return quizResponse(read(file) ?? {error:'not_found'},read(file)?200:404);
  const row = rows.get(file);
  if (action === 'deleteFile' || action === 'deleteFiles') {
    if (!allowed(feature,'delete') || !collectionPaths[feature].endsWith('/')) return forbidden();
    if (!read(file) || params.paths?.length>1) return quizResponse({error:'invalid_delete'},409);
    return saveCollection(db,profile,file,null,row?.revision,'delete');
  }
  if (action !== 'persistEntry' || params.dataFiles?.length>1 || entry.newPath && entry.newPath!==file) return forbidden();
  const previous = read(file);
  let value;
  try { value=JSON.parse(entry.raw); } catch { return quizResponse({error:'invalid_json'},422); }
  if (!value || Array.isArray(value) || typeof value!=='object' || entry.raw.length>500000) return forbidden();
  let operation = previous?'edit':'add';
  if (['about_archive','study_comments','study_guidelines'].includes(feature)) {
    const before = JSON.parse(previous.data).entries ?? [];
    const after = Array.isArray(value.entries) ? value.entries : null;
    if (!after) return forbidden();
    if (feature === 'about_archive' && value.layout !== undefined) {
      const layout = value.layout;
      const ids = new Set(after.map(item=>item?.id));
      if (!layout || typeof layout!=='object' || Array.isArray(layout) ||
          Object.entries(layout).some(([id,offset])=>!ids.has(id) || !Array.isArray(offset) ||
            offset.length!==2 || offset.some(n=>!Number.isInteger(n) || n < -12 || n > 12))) {
        return quizResponse({error:'Posisi foto tidak valid. Atur ulang tata letak.'},422);
      }
    }
    const missing = before.filter(old=>!after.some(item=>JSON.stringify(item)===JSON.stringify(old)));
    if (after.length>before.length) {
      operation='add';
      if (missing.length && !allowed(feature,'edit')) return forbidden();
    } else if (after.length<before.length) {
      operation='delete';
      if (missing.length>before.length-after.length && !allowed(feature,'edit')) return forbidden();
    }
  }
  if (feature==='journal' && previous && value._previewRevision==null) return quizResponse({error:'Alamat sudah digunakan. Ubah judul tulisan.'},409);
  if (!allowed(feature,operation)) return forbidden();
  if (previous && String(value._previewRevision)!==previous.file.id) return quizResponse({error:'Muat ulang koleksi.'},409);
  delete value._previewRevision;
  if (collectionPaths[feature].endsWith('/') && file!==contentRoot+collectionPaths[feature]+value.id+'.json') return forbidden();
  for (const asset of params.assets ?? []) {
    if (!['journal','products','about_archive'].includes(feature) || !await collectionMedia(env,asset)) {
      return quizResponse({error:'Gunakan nama gambar baru dan ukuran maksimal 1 MB.'},422);
    }
  }
  return saveCollection(db,profile,file,value,row?.revision,operation);
}
async function queueCollection(env,profile,allowed,id,revision) {
  const db = env.ADMIN_PREVIEW_DB;
  const feature = collectionFor(id);
  if (!allowed(feature,'publish')) return quizResponse({error:'forbidden'},403);
  const row = (await collectionRows(db)).find(r=>r.path===id && r.revision===revision);
  if (!row) return quizResponse({error:'conflict'},409);
  if (appliedVersions[id]===revision) return quizResponse({state:'deployed'});
  if (row.queued===revision && !retryReason(row)) return quizResponse({state:'queued'},202);
  const hook = env.ADMIN_COLLECTION_HOOK;
  if (!hook) return quizResponse({error:'hook_missing'},503);
  const approved=JSON.parse(row.draft);
  if (approved && ['journal','products','study-osce-materials','study_lectures','study_tutorials'].includes(feature)) {
    if(approved.status!=='archived')approved.status='published';
  }
  const started = Math.max(Date.now(), (row.started || 0) + 1);
  // Compare the attempt as well as the revision so two retries cannot start two builds.
  const [result] = await db.batch([
    db.prepare(`UPDATE admin_collections SET queued=revision,snapshot=? WHERE path=? AND revision=?
      AND (SELECT started FROM admin_builds WHERE path=? AND revision=?) IS ?
      AND (? OR EXISTS(SELECT 1 FROM study_admin_access a,json_each(a.permissions,?) p
        WHERE email_hash=? AND p.value='publish'))`)
      .bind(JSON.stringify(approved),id,revision,id,revision,row.started ?? null,Number(profile.owner),
        '$."'+feature+'"',profile.identity),
    db.prepare(`INSERT OR REPLACE INTO admin_builds(path,revision,started)
      SELECT ?,?,? WHERE changes()>0`).bind(id,revision,started)
  ]);
  if (!result.meta.changes) return quizResponse({error:'conflict'},409);
  const response=await fetch(hook,{method:'POST',redirect:'manual'}).catch(()=>null);
  if (!response?.ok) {
    const reason = response ? 'Cloudflare menolak permintaan (HTTP '+response.status+').' :
      'Koneksi ke Cloudflare gagal. Periksa kembali status penerbitan.';
    await db.batch([
      db.prepare('UPDATE admin_builds SET failure=? WHERE path=? AND revision=? AND started=?')
        .bind(reason,id,revision,started),
      db.prepare('UPDATE admin_collections SET queued=?,snapshot=? WHERE path=? AND queued=? AND changes()>0')
        .bind(row.queued,row.snapshot,id,revision)
    ]);
    return quizResponse({error:'hook_failed',reason},503);
  }
  await db.batch([
    db.prepare('INSERT INTO admin_events VALUES(?,?,?,?,?)').bind(new Date().toISOString(),profile.actor,feature,'queued',row.title),
    auditChange(db,profile,id,feature,'queued',row.title,collectionSources[id],approved??{removed:true})
  ]);
  return quizResponse({state:'queued'},202);
}

function collectionPermission(owner,permissions) {
  return (feature,action) => Boolean(feature && (owner || (action
    ? permissions[feature]?.includes(action) : permissions[feature])));
}
async function collectionUser(request,settings,url,path) {
  const api = new URL(path,url);
  const response = await adminAccess(new Request(api,{headers:request.headers}),settings,api);
  if (!response.ok) return response;
  const {owner,permissions}=await response.json();
  const token=quizCookie(request,settings.sessionCookieName);
  const row=await settings.STUDY_ACCOUNTS_DB.prepare(
    'SELECT admin_email_hash AS identity,email FROM quiz_login LEFT JOIN study_admin_access ON email_hash=admin_email_hash WHERE token_hash=?')
    .bind(await quizHash(token)).first();
  if (!row || (!owner && !row.email)) return quizResponse({error:'forbidden'},403);
  return {owner,identity:row.identity,email:owner?adminGmail(settings.STUDY_ADMIN_OWNER):row.email,actor:await profileName(settings.STUDY_ACCOUNTS_DB,row.identity,owner?'Pemilik':'Anggota'),
    allowed:collectionPermission(owner,permissions)};
}

const uploadName = /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.(?:jpg|jpeg|png|webp|gif|avif)$/i;
const uploadPrefix = 'faisal-site/public/uploads/';
const mediaNames = /* BUILD_MEDIA */ [];
async function collectionMedia(env,asset) {
  const name=asset?.path?.slice(uploadPrefix.length);
  if (!uploadName.test(name) || asset.path!==uploadPrefix+name || asset.encoding!=='base64') return null;
  const bytes=Uint8Array.from(atob(asset.content),c=>c.charCodeAt(0));
  if (!bytes.length || bytes.length>1048576 || mediaNames.includes(name)) return null;
  const stored=await env.ADMIN_PREVIEW_IMAGES.put('collections/'+name,bytes,{onlyIf:{etagDoesNotMatch:'*'}});
  if (!stored) {
    const existing=await env.ADMIN_PREVIEW_IMAGES.head('collections/'+name);
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const original=await env.ADMIN_PREVIEW_IMAGES.get('collections/'+name);
    if (!existing || !original || existing.size!==bytes.length ||
        String(new Uint8Array(digest))!==String(new Uint8Array(await crypto.subtle.digest('SHA-256',await original.arrayBuffer())))) return null;
  }
  return {...asset,name,id:name,size:bytes.length};
}
async function readCollectionMedia(env,url,path) {
  const name=path.slice(uploadPrefix.length);
  if (!uploadName.test(name) || path!==uploadPrefix+name) return null;
  const object=mediaNames.includes(name)
    ? await env.ASSETS.fetch(new Request(new URL('/uploads/'+name,url)))
    : await env.ADMIN_PREVIEW_IMAGES.get('collections/'+name);
  if (!object || object.ok===false) return null;
  const bytes=new Uint8Array(await object.arrayBuffer());
  // Multiples of three keep padding confined to the last base64 chunk.
  const chunks=[];
  for(let i=0;i<bytes.length;i+=12288){
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+12288))));
  }
  return {path,name,id:name,size:bytes.length,encoding:'base64',content:chunks.join('')};
}
