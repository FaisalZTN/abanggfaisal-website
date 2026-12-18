import { features, actions, button, memberForm } from './permissions.js';
let profile, records, editing;
const byId = id => document.getElementById(id);
async function api(path, body) {
  const response = await fetch('/api/study-account/admin' + path, body ? {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  } : {});
  if (response.status === 401 || response.status === 403) {
    byId('owner').hidden = byId('workspace').hidden = true;
    byId('collections').replaceChildren();
    byId('login').hidden = false;
    throw Error(response.status === 401 ? 'Masuk dengan akun Google yang diberi akses.' : 'Akun ini tidak memiliki izin.');
  }
  if (response.status === 409) throw Error('Data berubah. Muat ulang halaman sebelum menyimpan.');
  if (response.status === 503) throw Error('Layanan admin belum tersedia.');
  if (response.status === 422) throw Error((await response.json()).error);
  if (!response.ok) throw Error('Periksa Gmail dan isian formulir.');
  return response.json();
}

const showAccounts = memberForm(refresh, byId('status'));

let data;
const parse = item => JSON.parse(item.content);
function field(key,label,value,choices) {
  const wrapper = document.createElement('label');
  const input = document.createElement(choices ? 'select' : 'textarea');
  if (choices) {
    for (const [id,name] of Object.entries(choices)) input.add(new Option(name,id));
  } else {
    input.rows = Math.min(15,Math.max(2,String(value ?? '').split('\n').length));
  }
  input.name = key;
  input.value = value ?? '';
  wrapper.append(label,input);
  byId('fields').append(wrapper);
  return input;
}
function edit(record,section='questions') {
  editing = record;
  byId('items').hidden = true;
  const recipes = byId('feature').value==='recipes';
  const bank = byId('bank').value;
  const ids = records.filter(row=>row.feature==='cbt').map(parse).filter(q=>q.bank===bank).map(q=>q.id);
  data = record ? parse(record) : recipes ? {block:'ksi',system:'mata',review_status:'perlu-dicek'} :
    {bank,section,id:Math.max(0,...ids)+1};
  byId('draft').hidden = false;
  byId('error').textContent='';
  byId('fields').replaceChildren();
  byId('heading').textContent = recipes ? 'Nama penyakit' : 'Pertanyaan';
  byId('title').value = record?.title ?? '';
  if (recipes) {
    field('id','ID resep (huruf kecil dan tanda hubung)',data.id).readOnly=!!record;
    field('system','Sistem',data.system,{mata:'Mata',tht:'THT',kulit:'Kulit'});
    for (const [key,label] of Object.entries({summary:'Ringkasan',definition:'Definisi',diagnosis:'Manifestasi klinis',
      non_drug:'Terapi non-obat',notes:'Catatan',reviewed_on:'Tanggal tinjauan (YYYY-MM-DD)'})) field(key,label,data[key]);
    field('review_status','Tinjauan',data.review_status,{'perlu-dicek':'Perlu dicek',berlaku:'Berlaku',digantikan:'Digantikan'});
    field('regimens','Regimen, obat dan resep (JSON)',JSON.stringify(data.regimens ?? [{title:'',drugs:[{name:'',dose:''}],prescriptions:[]}],null,2));
    field('sources','Sumber (JSON)',JSON.stringify(data.sources ?? [{label:'',url:''}],null,2));
  } else {
    field('topic','Topik',data.topic);
    field('source','Sumber',data.source);
    if (data.section==='recall') {
      field('answer','Jawaban',data.answer);
      field('note','Catatan',data.note);
    } else {
      for (let i=0;i<5;i++) field('opt'+i,'Opsi '+'ABCDE'[i],data.options?.[i]);
      field('correct','Kunci',data.correct ?? '',{'':'Pilih kunci',0:'A',1:'B',2:'C',3:'D',4:'E'});
      field('explanation','Pembahasan',data.explanation);
    }
  }
  byId('draft').scrollIntoView();
  byId('title').focus();
}
function render() {
  byId('owner').hidden = true;
  byId('workspace').hidden = false;
  byId('items').hidden = false;
  byId('collection-title').textContent = features[byId('feature').value];
  for (const control of byId('collections').children) {
    control.setAttribute('aria-pressed',String(control.dataset.collection === byId('feature').value));
  }
  byId('draft').hidden = true;
  const feature = byId('feature').value;
  const quiz = feature==='cbt';
  byId('package').hidden = !quiz;
  const allowed = action => profile.owner || profile.permissions[feature]?.includes(action);
  const list = byId('items');
  list.replaceChildren();
  if (allowed('add')) {
    button(list,'Tambah',()=>edit(null));
    if (quiz) button(list,'Tambah recall',()=>edit(null,'recall'));
  }
  const filtered = records.filter(item=>item.feature===feature && (!quiz || parse(item).bank===byId('bank').value)
    && item.title.toLowerCase().includes(byId('search').value.toLowerCase()));
  if (quiz) filtered.sort((a,b)=>parse(a).id-parse(b).id);
  for (const item of filtered) {
    const row = document.createElement('article');
    const live = item.published;
    const current = live && live.title===item.title && live.content===item.content;
    const detail = document.createElement('details');
    const summary = document.createElement('summary');
    const entry = parse(item);
    summary.textContent = (quiz ? (entry.section==='recall'?'Recall ':'Soal ')+entry.id+' · ' : '')+
      item.title+(current?' · Terbit':' · Draf');
    detail.append(summary);
    for (const version of live && !current ? [item,live] : [item]) {
      const body = document.createElement('pre');
      body.textContent = (version===live?'Versi terbit\n'+version.title+'\n':'')+version.content;
      detail.append(body);
    }
    row.append(detail);
    if (allowed('edit')) button(row,'Edit',()=>edit(item));
    for (const action of ['publish','delete']) {
      if (!allowed(action) || (action==='publish' && current) || (action==='delete' && live && !allowed('publish'))) continue;
      button(row,actions[action],()=>{
        if (confirm(actions[action]+' “'+item.title+'”?')) refresh(null,{feature,action,id:item.id,revision:item.revision});
      });
    }
    list.append(row);
  }
}
byId('feature').onchange = byId('bank').onchange = () => { byId('search').value=''; render(); };
byId('search').oninput = render;
byId('cancel').onclick = render;
byId('draft').onsubmit = event => {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target));
  try {
    if (data.section==='questions') {
      form.options = Array.from({length:5},(_,i)=>form['opt'+i]);
      for (let i=0;i<5;i++) delete form['opt'+i];
      while (form.options.length && !form.options.at(-1).trim()) form.options.pop();
      form.correct = form.correct==='' ? null : Number(form.correct);
    } else if (!data.section) {
      form.sources=JSON.parse(form.sources);
      form.regimens=JSON.parse(form.regimens);
    }
  } catch {
    byId('error').textContent='Periksa format JSON regimen dan sumber.';
    return;
  }
  refresh(null,{feature:byId('feature').value,action:editing?'edit':'add',
    id:editing?.id,revision:editing?.revision,title:byId('title').value,content:JSON.stringify({...data,...form},null,2)});
};
async function refresh(grant,change) {
  const previous = byId('feature').value;
  document.querySelector('main').inert = true;
  try {
    if (change) {
      byId('status').textContent = ['publish','delete'].includes(change.action)
        ? 'Menyiapkan ulang preview lokal…' : 'Menyimpan draf…';
      byId('status').scrollIntoView();
    }
    if (change) await api('/items',change);
    if (change?.action==='add') byId('search').value='';
    profile = await api('',grant);
    byId('logout').hidden = false;
    byId('owner').hidden = !profile.owner;
    if (profile.owner) showAccounts(profile.accounts);
    byId('grant').reset();
    records = (await api('/items')).items;
    const bank = byId('bank').value;
    byId('bank').replaceChildren();
    const banks = new Set(records.filter(item=>item.feature==='cbt').map(item=>parse(item).bank));
    for (const name of [...banks].sort()) byId('bank').add(new Option(name,name,false,name===bank));
    byId('feature').replaceChildren();
    for (const [key,name] of Object.entries(features)) {
      if (profile.owner || profile.permissions[key]) byId('feature').add(new Option(name,key,false,key===previous));
    }
    const nav = byId('collections');
    const manage = profile.owner && (grant || nav.lastElementChild?.getAttribute('aria-pressed') === 'true');
    nav.replaceChildren();
    for (const option of byId('feature').options) {
      button(nav,option.text,()=>{
        byId('feature').value = option.value;
        byId('feature').onchange();
      });
      nav.lastElementChild.dataset.collection = option.value;
    }
    if (profile.owner) button(nav,'Kelola akun',()=>{
      byId('workspace').hidden = true;
      byId('owner').hidden = false;
      for (const control of nav.children) control.setAttribute('aria-pressed',String(control===nav.lastElementChild));
    });
    render();
    if (manage) nav.lastElementChild.click();
    byId('status').textContent = grant ? 'Akses diperbarui.' : change ? 'Perubahan tersimpan.' : profile.owner ? 'Pemilik' : 'Editor';
  } catch (error) {
    byId('status').textContent = error.message;
    byId('error').textContent = error.message;
    byId('status').scrollIntoView();
  } finally {
    document.querySelector('main').inert = false;
  }
}
refresh();
