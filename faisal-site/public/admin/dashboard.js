const api='/api/study-account/admin-preview';
export function el(tag,text,cls) {
  const n=document.createElement(tag);
  if(text!=null)n.textContent=text;
  if(cls)n.className=cls;
  return n;
}
export function button(text,fn,cls='quiet') {
  const n=el('button',text,cls);
  n.type='button';
  n.onclick=fn;
  return n;
}
export function select(label,options,fn) {
  const n=el('select');
  n.setAttribute('aria-label',label);
  for(const [key,value] of options)n.add(new Option(value,key));
  n.onchange=fn;
  return n;
}
const date=t=>t?new Date(t).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'}):'';
export async function request(route,body) {
  const r=await fetch(api+route,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  const data=await r.json();
  if(!r.ok)throw Error(r.status===403?'Akunmu tidak punya izin ini.':data.error||'Perubahan gagal disimpan.');
  return data;
}
export function confirmAction(title,message,label='Hapus',initial=null,locked=false) {
  return new Promise(resolve=>{
    const dialog=el('dialog',null,'review-confirm');
    const form=el('form');
    form.method='dialog';
    const input=el('input');
    input.value=initial??'';
    input.maxLength=100;
    input.required=true;
    input.setAttribute('aria-label',title);
    const footer=el('footer');
    const cancel=button(locked?'Tutup':'Batal',()=>dialog.close());
    const ok=el('button',label,initial==null?'danger':'admin-create');
    ok.value='ok';
    footer.append(cancel);
    if(!locked)footer.append(ok);
    form.append(el('h2',title),el('p',message));
    if(initial!=null)form.append(input);
    form.append(footer);
    dialog.append(form);
    dialog.setAttribute('aria-label',title);
    dialog.onclose=()=>{
      resolve(dialog.returnValue==='ok'?(initial==null?true:input.value.trim()):false);
      dialog.remove();
    };
    document.body.append(dialog);
    dialog.showModal();
    if(initial!=null)input.select();
    else cancel.focus();
  });
}
window.adminConfirm=confirmAction;

const labels={title:'Judul',question:'Pertanyaan',correct:'Jawaban benar',options:'Pilihan',answer:'Jawaban',explanation:'Pembahasan',topic:'Topik',image:'Gambar',imageCaption:'Deskripsi gambar',summary:'Ringkasan',questions:'Soal',source:'Sumber',notes:'Catatan',diagnosis:'Diagnosis',regimens:'Terapi',name:'Nama',date:'Tanggal',description:'Keterangan',removed:'Penghapusan',status:'Status',block:'Blok',system:'Kategori',body:'Isi',semester:'Semester',period:'Periode'};
export function differences(previous,data) {
  const box=el('div',null,'diff-view');
  function diff(old,value,path='',key='') {
    if(old===value)return;
    if(old && typeof old==='object'||value && typeof value==='object') {
      if(Array.isArray(old||value)&&key==='questions') {
        const a=new Map((old||[]).map(q=>[q.id,q])),b=new Map((value||[]).map(q=>[q.id,q]));
        for(const id of new Set([...a.keys(),...b.keys()]))diff(a.get(id),b.get(id),'Soal #'+id);
        return;
      }
      for(const field of new Set([...Object.keys(old||{}),...Object.keys(value||{})])) {
        if(field.startsWith('_')||['bank','id','section'].includes(field))continue;
        const part=Array.isArray(old||value)?(key==='options'?String.fromCharCode(65+Number(field)):Number(field)+1):labels[field]||field.replaceAll('_',' ');
        diff(old?.[field],value?.[field],(path+' '+part).trim(),field);
      }
      return;
    }
    if(!old && !value && old!==0 && value!==0)return;
    const fmt=v=>v==null||v===''?'Kosong':key==='correct'?String.fromCharCode(65+Number(v)):v===true?'Ya':v===false?'Tidak':v==='published'?'Terbit':String(v);
    const line=el('div',null,'change-line');
    line.append(el('strong',path||'Isi'),el('del',fmt(old)),el('ins',fmt(value)));
    box.append(line);
  }
  diff(previous,data);
  if(!box.childElementCount)box.append(el('p','Rincian perubahan tidak tersedia untuk catatan ini.'));
  return box;
}

export function dashboard(profile,preview,profileLink,create,category,refreshCount) {
  const can=(feature,action)=>profile.owner||profile.permissions?.[feature]?.includes(action);
  const account=el('div',null,'account-menu');
  const toggle=button('',()=>menu.togglePopover());
  const menu=el('div',null,'account-pop');
  menu.popover='auto';
  const role=profile.owner?'Pemilik':'Anggota';
  menu.append(el('strong',role),profileLink,document.getElementById('admin-logout'));
  account.append(toggle,menu);
  menu.querySelector('strong').textContent=role;
  const importer=document.getElementById('cbt-import');
  importer.remove();
  importer.target='_blank';
  importer.rel='noopener';
  const panel=el('section',null,'admin-catalog');
  const actions=el('div',null,'title-actions');
  const toolbar=el('div',null,'admin-toolbar');
  const search=el('input');
  search.type='search';
  search.oninput=render;
  const sort=select('Urutkan',[['name','Urutkan · A–Z'],['reverse','Urutkan · Z–A'],['recent','Terbaru']],render);
  const list=el('div',null,'catalog-list');
  const views=el('div',null,'view-mode');
  for(const [name,icon] of [['Daftar','☰'],['Kisi','⊞']]) {
    const choice=button(icon,()=>{
      list.classList.toggle('grid',name==='Kisi');
      for(const b of views.children)b.setAttribute('aria-pressed',String(choice===b));
    });
    choice.title=name;
    choice.setAttribute('aria-label',name);
    choice.setAttribute('aria-pressed',String(name==='Daftar'));
    views.append(choice);
  }
  const manage=button('Kelola blok',()=>location.hash='/collections/study_blocks');
  const blockTools=el('div',null,'row-meta');
  const newBlock=button('+ Blok',()=>location.hash='/collections/study_blocks/new');
  const group=select('Kategori',[['','Semua kategori'],['mata','Mata'],['kulit','Kulit'],['tht','THT']],render);
  const error=el('p');
  error.setAttribute('role','alert');
  panel.append(toolbar,error,list);
  let catalog={blocks:[],banks:[],recipes:[]},active='',serial=0;
  async function refresh() {
    const current=++serial;
    try {
      const next=await request('/catalog');
      if(current!==serial)return;
      catalog=next;
      window.adminCatalog=next;
      const chosen=category.value;
      category.replaceChildren(new Option('Semua blok',''));
      const block=document.querySelector('#admin-form [name=block]');
      if(!block.closest('dialog').open) block.replaceChildren();
      for(const b of catalog.blocks.filter(b=>!b.removed&&!b.newBlock)) {
        const name=b.code.toUpperCase()+' · '+b.title;
        category.add(new Option(name,b.code));
        if(!block.closest('dialog').open)block.add(new Option(name,b.code));
      }
      if([...category.options].some(o=>o.value===chosen))category.value=chosen;
      render();
      sync();
    } catch(e) {error.textContent='Daftar belum bisa dimuat. '+e.message;}
  }
  async function change(item,remove,blocks=false) {
    try {
      if(blocks) {
        const linked=remove?await request('/links?id='+encodeURIComponent(item.id)):null;
        const path='faisal-site/content/study-blocks/'+item.id+'.json';
        const result=await confirmAction(remove?'Hapus blok '+item.title+'?':'Ubah nama blok',
          remove?linked.count+' paket terhubung. '+(linked.blocked?'Blok masih dipakai. Pindahkan paket, materi, atau resep terlebih dahulu.':'Penghapusan disimpan sebagai draf.'):'Alamat dan jadwal blok tetap sama.',
          remove?'Hapus':'Simpan draf',remove?null:item.title,linked?.blocked);
        if(!result)return;
        if(remove)await request('/decap',{action:'deleteFile',params:{path}});
        else {
          const entry=await request('/decap',{action:'getEntry',params:{path}});
          const data=JSON.parse(entry.data);
          await request('/decap',{action:'persistEntry',params:{entry:{path,raw:JSON.stringify({...data,title:result})}}});
        }
      } else {
        const name=await confirmAction(remove?'Hapus paket '+item.title+'?':'Ubah nama paket',
          remove?item.count+' soal. '+(item.draft?'Terbitkan atau buang draf paket ini dahulu.':'Paket dan soalnya hilang dari latihan setelah draf penghapusan diterbitkan.'):'Tautan paket tetap sama. Nama baru tampil di situs setelah diterbitkan.',
          remove?'Hapus':'Simpan draf',remove?null:item.title,remove&&item.draft);
        if(!name)return;
        await request('/bank',{id:'bank:'+item.id,revision:item.revision||0,title:name,remove});
      }
      await refresh();
      refreshCount();
      document.getElementById('draft-saved').hidden=false;
      document.getElementById('drafts-dialog').dataset.saved=item.id;
    } catch(e) {await confirmAction('Belum tersimpan',e.message,'',null,true);}
  }
  function options(item,blocks=false) {
    const feature=blocks?'study_blocks':'cbt';
    const more=el('div',null,'row-more');
    const choices=el('div',null,'account-pop');
    choices.popover='auto';
    for(const [permission,text] of [['edit','Ubah nama'],['delete','Hapus']]) if(can(feature,permission)) {
      choices.append(button(text,()=>{choices.hidePopover();change(item,permission==='delete',blocks);}));
    }
    if(!choices.childElementCount||item.removed)return more;
    const trigger=button('⋯',()=>{
      const rect=trigger.getBoundingClientRect();
      choices.style.top=Math.min(rect.bottom,innerHeight-128)+'px';
      choices.style.right=Math.max(12,innerWidth-rect.right)+'px';
      choices.showPopover();
    });
    trigger.setAttribute('aria-label','Kelola '+item.title);
    more.append(trigger,choices);
    return more;
  }
  function render() {
    if(!active)return;
    const bank=active==='study-quiz-banks',blocks=active==='study_blocks';
    if(bank) {
      const selected=catalog.blocks.find(b=>b.code===category.value);
      blockTools.replaceChildren();
      if(can('study_blocks','add'))blockTools.append(newBlock);
      if(selected)blockTools.append(options(selected,true));
    }
    const items=(bank?catalog.banks:blocks?catalog.blocks:catalog.recipes).filter(item=>
      (blocks||(bank?!category.value||category.value===item.block:!group.value||group.value===item.system)) &&
      item.title.toLowerCase().includes(search.value.toLowerCase().trim()));
    items.sort((a,b)=>sort.value==='recent'?(b.updated||'').localeCompare(a.updated||''):
      a.title.localeCompare(b.title,'id')*(sort.value==='reverse'?-1:1));
    list.replaceChildren();
    for(const item of items) {
      const row=el('div',null,'catalog-row');
      const link=el('a');
      if(!item.removed)link.href='#/collections/'+active+'/entries/'+item.id;
      const title=el('strong',item.title.replace(/\s*\((Prediksi|Mantap)\)$/i,''));
      const meta=el('div',null,'row-meta');
      if(bank) {
        meta.append(el('span',item.count+' soal'));
        meta.append(el('span',item.id==='metpen'?'UAS':item.block.toUpperCase(),'chip'));
        const tag=item.title.match(/\((Prediksi|Mantap)\)/i);
        if(tag)meta.append(el('span',tag[1],'chip'));
        meta.append(el('span',item.updated?'Diubah '+date(item.updated):'Tanggal belum tercatat'));
      } else if(!blocks)meta.append(el('span',({mata:'Mata',kulit:'Kulit',tht:'THT'})[item.system]||item.system,'chip'));
      link.append(title,meta);
      row.append(link,el('span',item.removed?'Akan dihapus':item.draft?'Draf':'Terbit','chip '+(item.draft||item.removed?'pending':'live')));
      if(bank||blocks)row.append(options(item,blocks));
      list.append(row);
    }
    if(!items.length)list.append(el('p','Tidak ada hasil. Coba ubah pencarian atau filter.'));
  }
  function sync() {
    const site=document.querySelector('[class*="-AppHeaderSiteLink"]');
    if(site && site.previousElementSibling!==account)site.before(account);
    const user=preview.displayName+' ▾';
    if(toggle.textContent!==user)toggle.textContent=user;
    const [,,collection,action,id]=location.hash.split('/');
    const bank=collection==='study-quiz-banks',blocks=collection==='study_blocks';
    const next=!action && (bank||blocks||collection==='study-prescriptions')?collection:'';
    const heading=document.querySelector('[class*="-CollectionTopContainer"]');
    const main=heading?.closest('main');
    if(active!==next) {
      active=next;
      panel.remove();
      actions.remove();
      search.value='';
      if(active) {
        search.placeholder=bank?'Cari nama paket':blocks?'Cari blok':'Cari resep';
        search.setAttribute('aria-label',search.placeholder);
        toolbar.replaceChildren(search,...(blocks?[]:[bank?category:group]),sort,views);
        if(bank && ['add','edit','delete'].some(a=>can('study_blocks',a)))toolbar.append(manage,blockTools);
        actions.replaceChildren();
        if(bank && profile.owner)actions.append(importer);
        if(blocks && can('study_blocks','add'))actions.append(button('+ Tambah blok',()=>location.hash='/collections/study_blocks/new','admin-create'));
        if(!blocks && can(bank?'cbt':'recipes','add'))actions.append(create);
        refresh();
      }
    }
    if(active && main && panel.parentElement!==main) {
      if(panel.parentElement!==main)main.append(panel);
      heading.querySelector('[class*="-CollectionTopRow"]')?.append(actions);
      render();
    }

    const back=document.querySelector('[class*="-BackCollection"]');
    const pkg=bank&&catalog.banks.find(b=>b.id===id);
    if(back && pkg) {
      const text='Bank Soal / '+pkg.title;
      if(back.textContent!==text)back.textContent=text;
      const area=back.closest('[class*="-ToolbarSectionBackLink"]')?.parentElement;
      if(area && can('cbt','edit')&&!area.querySelector('.edit-package')) {
        const rename=button('Ubah nama',()=>change(catalog.banks.find(b=>b.id===id),false),'quiet edit-package');
        area.append(rename);
        if(can('cbt','delete'))area.append(button('Hapus paket',async()=>{
          if(!document.querySelector('[class*="-BackStatusUnchanged"]'))return confirmAction('Simpan perubahan dahulu','Simpan atau batalkan perubahan soal sebelum menghapus paket.','',null,true);
          await change(catalog.banks.find(b=>b.id===id),true);
          if(catalog.banks.find(b=>b.id===id)?.removed)location.hash='/collections/study-quiz-banks';
        },'quiet remove-package'));
      }
    }
    for(const [i,b] of [...document.querySelectorAll('button[class*="ButtonRound"][class*="Editor"]')].entries()) {
      b.title=i===0?'Tampilkan atau sembunyikan pratinjau':'Sesuaikan ukuran pratinjau';
      b.setAttribute('aria-label',b.title);
    }
    for(const node of document.querySelectorAll('[class*="-CollectionControlsContainer"] span,[class*="-CollectionControlsContainer"] button,[class*="-ListCardLink"] span')) {
      if(node.childElementCount)continue;
      const value=node.textContent.replace('Sort by','Urutkan').replace(/\bpublished\b/g,'Terbit');
      if(value!==node.textContent)node.textContent=value;
    }
    const live=document.querySelector('[class*="-PreviewLink"]');
    if(live && pkg)live.href='/ruang-belajar/latihan-soal/?blok='+encodeURIComponent(pkg.block)+'&paket='+encodeURIComponent(id==='metpen'?'metpen-uas-ii-2026':id);
    const clean=document.querySelector('[class*="-PublishedButton"]');
    if(clean && !clean.disabled)clean.disabled=true;
    for(const node of document.querySelectorAll('[class*="-PreviewLink"] span,[class*="-BackCollection"],[class*="-ToolbarSectionMeta"] a,[class*="-Sort"] button')) {
      for(const child of node.childNodes) if(child.nodeType===3) {
        const value=child.data.replace(/^Writing in (.+) collection$/,'Mengedit $1').replace('View Live','Lihat situs').replace('Sort by','Urutkan');
        if(value!==child.data)child.data=value;
      }
    }
  }
  category.onchange=render;
  window.addEventListener('admin-refresh',refresh);
  refresh();
  return sync;
}
