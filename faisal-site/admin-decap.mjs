import {readFileSync,readdirSync,existsSync,writeFileSync,unlinkSync,mkdirSync} from 'node:fs';
import {isDeepStrictEqual as equal} from 'node:util';
import {createHash} from 'node:crypto';
import {banks,snapshot} from './admin-content.mjs';

const config=readFileSync('public/admin/config.yml','utf8').replaceAll('\r','');
const recipes='faisal-site/content/study-prescriptions';
const bankPaths=new Map([...banks.keys()].map(key=>['faisal-site/public/'+key+'-questions.json',key]));
const folders=new Set([...config.matchAll(/^    folder: (faisal-site\/content\/[\w-]+)$/gm)].map(m=>m[1]));
const files=new Set([...config.matchAll(/^        file: (faisal-site\/content\/[\w-]+\.json)$/gm)].map(m=>m[1]));
const sha=s=>createHash('sha256').update(s).digest('hex');
const fail=(status=403,error='Akses ditolak.')=>{throw Response.json({error},{status})};
const json=Response.json.bind(Response);
const safeId=id=>typeof id==='string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id);
const recipePath=id=>recipes+'/'+id+'.json';
// Media belongs to the owner. Members never get a generic filesystem API.
const uploads='faisal-site/public/uploads/';
const image=path=>typeof path==='string' && path.startsWith(uploads) &&
  /^[a-z0-9_-][a-z0-9_.-]*\.(?:png|jpe?g|gif|avif|webp)$/i.test(path.slice(uploads.length));
function media(path) {
  if(!image(path)) fail();
  const bytes=readFileSync(path.slice('faisal-site/'.length));
  return {id:sha(bytes),path,name:path.slice(uploads.length),size:bytes.length,encoding:'base64',content:bytes.toString('base64')};
}
function upload(asset) {
  if(!image(asset.path)||asset.encoding!=='base64'||typeof asset.content!=='string') fail();
  const bytes=Buffer.from(asset.content,'base64');
  if(bytes.length>10*1024*1024) fail(413);
  writeFileSync(asset.path.slice('faisal-site/'.length),bytes);
}
function settings(user,allowed,origin) {
  const [header,...sections]=config.split(/^  - name: /m);
  const groups=sections.flatMap(section=>{
    const name=section.split('\n')[0];
    const feature={'study-prescriptions':'recipes','study-quiz-banks':'cbt'}[name];
    if (!feature && !user.owner || feature && !allowed(feature)) return [];
    if(feature==='recipes') {
      section=section.replace('create: true','create: '+allowed(feature,'add')+'\n    delete: '+allowed(feature,'delete'))
        .replace(/      - \{label: Status, name: status,.+/, '      - {name: status, widget: hidden, default: draft}');
    }
    if(feature==='cbt') {
      section=section.replace(/(name: (?:questions|recall)\n)( +)widget: list/g, (_,name,indent)=>
        name + indent + 'widget: quiz-questions\n' + indent + 'allow_edit: ' + allowed(feature,'edit'))
        .replaceAll('allow_add: false','allow_add: '+allowed(feature,'add'))
        .replaceAll('allow_remove: false','allow_remove: '+allowed(feature,'delete'));
    }
    return ['  - name: '+section];
  });
  const head=header.replace(/^backend:\n(?:[ \t]+[^\n]*\n)+/m,
    'backend:\n  name: proxy\n  proxy_url: '+origin+'/api/v1\n').replace(/^site_url: .+$/m,'site_url: '+origin).replace('locale: id','locale: admin-local');
  return new Response(head+groups.join(''),{headers:{'Content-Type':'text/yaml; charset=utf-8'}});
}

export async function decap({req,p,sql,user,items,publish,actor}) {
  const allowed=(feature,action)=>user.owner || (action?user.permissions[feature]?.includes(action):!!user.permissions[feature]) || false;
  if(p==='/admin/config.yml') return settings(user,allowed,new URL(req.url).origin);
  const pending=p.endsWith('/pending');
  const activity=p.endsWith('/activity');
  const reading=pending || activity;
  const discarding=p.endsWith('/discard');
  if(req.method!==(reading?'GET':'POST')) return json({error:'method'},{status:405});
  if(!reading && req.headers.get('content-type')?.split(';')[0]!=='application/json') return json({error:'format'},{status:415});
  const input=reading?{}:await req.json();
  const {action,params={}}=input;
  const publishing=p.endsWith('/publish');
  if (!publishing && action==='info') return json({repo:'Admin lokal',publish_modes:['simple'],type:'local_fs'});
  if (p === '/api/v1' && action === 'uploadQuizImage') {
    if (!allowed('cbt','add') && !allowed('cbt','edit')) return json({error:'Perlu izin tambah atau edit soal.'},{status:403});
    if (typeof params.content !== 'string' || params.content.length > 7_000_000 ||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(params.content)) return json({error:'Pilih gambar JPG, PNG, atau WebP maksimal 5 MB.'},{status:422});
    const bytes=Buffer.from(params.content,'base64');
    const signature=bytes.subarray(0,12).toString('hex');
    const extension=signature.startsWith('89504e470d0a1a0a') ? 'png' :
      signature.startsWith('ffd8ff') ? 'jpg' :
      signature.startsWith('52494646') && signature.endsWith('57454250') ? 'webp' : '';
    if (!extension || bytes.length > 5*1024*1024) return json({error:'Pilih gambar JPG, PNG, atau WebP maksimal 5 MB.'},{status:422});
    const path='/quiz-images/local/'+sha(bytes)+'.'+extension;
    mkdirSync('public/quiz-images/local',{recursive:true});
    writeFileSync('public'+path,bytes);
    return json({path});
  }
  if (activity) {
    const scope = user.owner ? ['recipes','cbt'] : Object.keys(user.permissions);
    const range = new URL(req.url).searchParams.get('range') ?? 'week';
    const hours = new Map([['hour',1],['day',24],['week',168],['month',720]]).get(range);
    if (!hours) return json({error:'Rentang waktu tidak valid.'},{status:400});
    const since = new Date(Date.now()-hours*3600000).toISOString();
    return json(sql.prepare('SELECT time, actor, feature, action, title FROM local_activity WHERE feature IN (?,?) AND time>=? ORDER BY id DESC LIMIT 100')
      .all(scope[0] ?? null, scope[1] ?? null, since));
  }
  const record = (feature, action, title) => sql.prepare('INSERT INTO local_activity(time,actor,feature,action,title) VALUES(?,?,?,?,?)')
    .run(new Date().toISOString(), actor, feature, action, title);
  const result=await items();
  if (!result.ok) return result;
  const rows=(await result.json()).items.map(row=>({...row,data:JSON.parse(row.content)}));
  const drafts=rows.filter(row=>!row.published||row.published.title!==row.title||row.published.content!==row.content);
  if(pending) return json(drafts.map(({id,revision,feature,title,data,published})=>({
    id,revision,feature,title,data,canPublish:allowed(feature,'publish'),
    canDiscard:allowed(feature,published?'edit':'delete')
  })));

  let rebuild=false;
  async function change(feature,action,row,title,data) {
    if(!allowed(feature,action)) fail();
    const response=await items({feature,action,id:row?.id,revision:row?.revision,title,content:JSON.stringify(data,null,2)});
    if(!response.ok) throw response;
    record(feature, action, title ?? row.title);
    if(action==='publish'||(action==='delete'&&row.published)) rebuild=true;
  }
  function entry(path,label) {
    let value;
    const bank=bankPaths.get(path);
    if(bank) {
      if (!allowed('cbt')) fail(403, 'Akun ini belum punya akses Bank Soal Latihan & CBT. Minta pemilik memeriksa izin di Ruang kerja → Kelola anggota, lalu muat ulang admin.');
      value={...banks.get(bank)};
      for(const section of ['questions','recall']) if(value[section]) {
        value[section]=rows.filter(r=>r.feature==='cbt'&&r.data.bank===bank&&r.data.section===section)
          .sort((a,b)=>a.data.id-b.data.id).map(({data:{bank,section,...q},title})=>({...q,question:title}));
      }
    } else if(typeof path==='string' && path.startsWith(recipes+'/') && allowed('recipes')) {
      const row=rows.find(r=>r.feature==='recipes'&&recipePath(r.data.id)===path);
      if(row) value={...row.data,title:row.title,status:drafts.includes(row)?'draft':'published'};
      else if(!safeId(path.slice(recipes.length+1,-5))||!path.endsWith('.json')) fail();
    } else if(user.owner && ownerPath(path)) {
      const file=path.slice('faisal-site/'.length);
      if(existsSync(file)) value=JSON.parse(readFileSync(file,'utf8'));
    } else if (typeof path === 'string' && path.startsWith(recipes+'/')) {
      fail(403, 'Akun ini belum punya akses Resep Penyakit.');
    } else if (ownerPath(path)) {
      fail(403, 'Koleksi ini hanya bisa dibuka oleh pemilik.');
    } else {
      console.warn('Decap entry path not mapped');
      fail(404, 'Entri tidak ditemukan di koleksi admin lokal. Kembali ke daftar koleksi dan buka paket dari sana.');
    }
    const data=value?JSON.stringify(value):null;
    return {data,file:{path,label,id:data?sha(data):null}};
  }
  function ownerPath(path) {
    if(typeof path!=='string'||!path.startsWith('faisal-site/content/')) return false;
    const folder=path.slice(0,path.lastIndexOf('/'));
    return files.has(path) || (folder!==recipes && folders.has(folder) && /^[\w-]+\.json$/.test(path.slice(folder.length+1)));
  }
  async function save({path,raw,newPath}) {
    if(newPath && newPath!==path) {
      if(path.startsWith(recipes+'/') && allowed('recipes','edit')) {
        fail(422,'ID resep yang sudah ada tidak bisa diubah. Kembalikan ID ke '+path.slice(recipes.length+1,-5)+' lalu simpan lagi.');
      }
      fail();
    }
    const previous=JSON.parse(entry(path).data);
    const value=JSON.parse(raw);
    const bank=bankPaths.get(path);
    if(bank) {
      if(!equal(value.quota,previous.quota)||Object.keys(value).some(k=>!Object.hasOwn(previous,k))) fail();
      for(const section of ['questions','recall']) if(previous[section]) {
        if(!Array.isArray(value[section])) fail(400);
        const existing=rows.filter(r=>r.feature==='cbt'&&r.data.bank===bank&&r.data.section===section);
        const seen=new Set();
        for(const {question,...q} of value[section]) {
          if(!Number.isSafeInteger(q.id)||q.id<1||seen.has(q.id)||'bank' in q||'section' in q) fail(400);
          seen.add(q.id);
          const row=existing.find(r=>r.data.id===q.id);
          const data={bank,section,...q};
          if(!row || row.title!==question || !equal(data,row.data)) await change('cbt',row?'edit':'add',row,question,data);
        }
        for(const row of existing) if(!seen.has(row.data.id)) await change('cbt','delete',row);
      }
    } else if(path.startsWith(recipes+'/')) {
      const {title,status,...data}=value;
      if(!safeId(data.id)||path!==recipePath(data.id)) {
        fail(422,'ID harus sesuai dengan entri resep. Untuk entri ini gunakan '+path.slice(recipes.length+1,-5)+'.');
      }
      if(status==='published'&&previous?.status!=='published'&&!allowed('recipes','publish')) fail();
      const row=rows.find(r=>r.feature==='recipes'&&r.data.id===data.id);
      await change('recipes',row?'edit':'add',row,title,{...data,status:'draft'});
    } else if(user.owner && ownerPath(path)) {
      writeFileSync(path.slice('faisal-site/'.length),JSON.stringify(value,null,2)+'\n');
    } else fail();
  }
  sql.exec('BEGIN IMMEDIATE');
  try {
    let response;
    if(publishing || discarding) {
      const row=drafts.find(r=>r.id===input.id && r.revision===input.revision);
      if(!row) fail(409,'Draf berubah. Muat ulang.');
      if (discarding) {
        if (row.published) {
          if (!allowed(row.feature,'edit')) fail();
          sql.prepare('UPDATE study_admin_items SET title=?, content=?, revision=revision+1 WHERE id=?')
            .run(row.published.title,row.published.content,row.id);
        } else {
          if (!allowed(row.feature,'delete')) fail();
          sql.prepare('DELETE FROM study_admin_items WHERE id=?').run(row.id);
        }
        record(row.feature,'discard',row.title);
      } else {
        await change(row.feature,'publish',row);
      }
      response=json({ok:true});
    } else if(action==='getEntry') response=json(entry(params.path));
    else if(action==='entriesByFiles') response=json(params.files.map(f=>entry(f.path,f.label)));
    else if(action==='entriesByFolder') {
      const folder=params.folder;
      if(folder===recipes && allowed('recipes')) response=json(rows.filter(r=>r.feature==='recipes').map(r=>entry(recipePath(r.data.id))));
      else if(user.owner && folders.has(folder)) response=json(readdirSync(folder.slice('faisal-site/'.length))
        .filter(name=>name.endsWith('.json')).map(name=>entry(folder+'/'+name)));
      else fail();
    } else if(action==='persistEntry') {
      const batch=params.dataFiles??[params.entry];
      if(!Array.isArray(batch)||batch.length!==1) fail();
      if(params.assets?.length) {
        if(!user.owner || !ownerPath(batch[0].path)) fail();
        params.assets.forEach(upload);
      }
      await save(batch[0]);
      response=json({message:'Draf tersimpan'});
    } else if(action==='deleteFile'||action==='deleteFiles') {
      const paths=action==='deleteFile'?[params.path]:params.paths;
      if(!Array.isArray(paths)||paths.length!==1) fail();
      const path=paths[0];
      const row=rows.find(r=>r.feature==='recipes'&&recipePath(r.data.id)===path);
      if(row) await change('recipes','delete',row);
      else if(user.owner&&(ownerPath(path)||image(path))) unlinkSync(path.slice('faisal-site/'.length));
      else fail();
      response=json({message:'Dihapus'});
    } else if(action==='getMedia') {
      // Decap loads the media list when opening the editor, even for text-only collections.
      response=json(user.owner ? readdirSync('public/uploads').map(name=>uploads+name).filter(image).map(media) : []);
    } else if(action==='getMediaFile' && user.owner) response=json(media(params.path));
    else if(action==='persistMedia' && user.owner) {
      upload(params.asset);
      response=json(media(params.asset.path));
    }
    else if(action==='getDeployPreview') response=json(null);
    else {
      console.warn('Unsupported Decap action:', typeof action === 'string' && /^[A-Za-z]{1,40}$/.test(action) ? action : '(invalid)');
      fail();
    }
    if(rebuild) {
      sql.exec('INSERT OR IGNORE INTO local_release(id) VALUES(1)');
      await publish(snapshot(sql));
    }
    sql.exec('COMMIT');
    return response;
  } catch(error) {
    sql.exec('ROLLBACK');
    return error instanceof Response?error:json({error:'Periksa data dan sumber. Perubahan dibatalkan.'},{status:422});
  }
}
