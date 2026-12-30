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
export function date(t) {
  const d=new Date(t);
  if(!t||!Number.isFinite(+d))return '—';
  const pad=v=>String(v).padStart(2,'0');
  return d.toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})+', '+pad(d.getHours())+'.'+pad(d.getMinutes());
}
export function profileAvatarNode(name, image) {
  if (image) {
    const avatar = el('img', null, 'admin-avatar');
    avatar.src = image;
    avatar.alt = '';
    return avatar;
  }
  const avatar = el('span', (name||'?').trim().slice(0,1).toUpperCase(), 'admin-avatar');
  avatar.setAttribute('aria-hidden','true');
  return avatar;
}
export function actorLabel(name,role) {
  const label=({owner:'Pemilik',member:'Anggota',editor:'Editor'})[role?.toLowerCase()]||role;
  if(name===label)return label;
  return [name,label].filter(Boolean).join(' · ')||'—';
}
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

const labels={title:'Judul',question:'Pertanyaan',correct:'Jawaban benar',options:'Pilihan',answer:'Jawaban',explanation:'Pembahasan',topic:'Topik',image:'Gambar',imageCaption:'Deskripsi gambar',summary:'Ringkasan',questions:'Soal',source:'Sumber',notes:'Catatan',diagnosis:'Diagnosis',regimens:'Terapi',name:'Nama',date:'Tanggal',description:'Keterangan',removed:'Penghapusan',archived:'Diarsipkan',status:'Status',block:'Blok',system:'Kategori',body:'Isi',semester:'Semester',period:'Periode'};
export function differences(previous,data) {
  const box=el('div',null,'diff-view');
  function diff(old,value,path='',key='') {
    if(old===value)return;
    if(old && typeof old==='object'||value && typeof value==='object') {
      if(Array.isArray(old||value)&&['questions','recall'].includes(key)) {
        const a=new Map((old||[]).map(q=>[q.id,q])),b=new Map((value||[]).map(q=>[q.id,q]));
        for(const id of new Set([...a.keys(),...b.keys()]))diff(a.get(id),b.get(id),(key==='recall'?'Recall #':'Soal #')+id);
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
    if(key==='quotaTopic')return;
    const fmt=v=>v==null||v===''?'Kosong':key==='correct'?String.fromCharCode(65+Number(v)):v===true?'Ya':v===false?'Tidak':v==='published'?'Terbit':v==='draft'?'Draf':v==='archived'?'Diarsipkan':String(v);
    const line=el('div',null,'change-line');
    line.append(el('strong',path||'Isi'),el('del','− '+fmt(old)),el('ins','+ '+fmt(value)));
    if(fmt(old).length+fmt(value).length<65){
      line.classList.add('short-change');
      line.lastChild.before(el('span','→'));
    }
    box.append(line);
  }
  diff(previous,data);
  if(!box.childElementCount)box.append(el('p','Rincian perubahan tidak tersedia untuk catatan ini.'));
  return box;
}

async function showStudyInbox() {
  const dialog=el('dialog',null,'review-confirm');
  dialog.setAttribute('aria-label','Pesan Ruang Belajar');
  const list=el('div');
  const status=el('p','Memuat pesan…');
  const more=button('Muat pesan sebelumnya',load);
  const footer=el('footer');
  footer.append(more,button('Tutup',()=>dialog.close()));
  dialog.append(el('h2','Pesan Ruang Belajar'),status,list,footer);
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
  let before=0;
  async function load(){
    more.disabled=true;
    try{
      const {messages}=await request('/inbox?before='+before);
      for(const item of messages){
        const row=el('article');
        const date=new Date(item.created).toLocaleString('id-ID',{timeZone:'Asia/Makassar'});
        row.append(el('small',item.kind+' · '+date+' WITA'),el('h3',item.title),el('p',item.details));
        list.append(row);
        before=item.id;
      }
      status.textContent=before?'':'Belum ada pesan.';
      more.hidden=messages.length<30;
    }catch{status.textContent='Pesan belum bisa dimuat. Coba lagi.'}
    more.disabled=false;
  }
  await load();
}

export function dashboard(profile,preview,profileLink,create,category,refreshCount) {
  const can=(feature,action)=>profile.owner||profile.permissions?.[feature]?.includes(action);
  // Keep Decap responsible for validation and persistence.
  const approved=new WeakSet();
  document.addEventListener('click',async event=>{
    const remove=event.target.closest('[class*="-StyledListItemTopBar"] > button:last-child');
    if(remove && remove.previousElementSibling?.matches('[aria-roledescription="sortable"]')){
      if(approved.delete(remove))return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const item=remove.parentElement.parentElement;
      const title=item.querySelector('[class*="-NestedObjectLabel"]')?.textContent;
      if(await confirmAction('Hapus bagian ini?',title||'Bagian ini akan dihapus dari draf.') && remove.isConnected){
        approved.add(remove);
        remove.click();
      }
    }
  },true);
  const account=el('div',null,'account-menu');
  const toggle = button('',()=>{
    const rect = toggle.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, innerWidth - 232));
    menu.style.inset = `auto auto ${innerHeight-rect.top+8}px ${left}px`;
    menu.togglePopover();
  });
  toggle.setAttribute('aria-label','Akun saya');
  toggle.title = 'Akun saya';
  let shownName, shownAvatar;
  const menu=el('div',null,'account-pop profile-pop');
  menu.popover='auto';
  const role=profile.owner?'Pemilik':'Anggota';
  menu.append(el('strong',role),profileLink);
  if (profile.owner) menu.append(button('Pesan Ruang Belajar',showStudyInbox),document.getElementById('members-open'));
  menu.append(document.getElementById('admin-logout'));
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

  const status=select('Status',[['','Semua status'],['published','Terbit'],['draft','Draf'],['archived','Diarsipkan']],render);
  const state=item=>item.draft?'draft':item.archived?'archived':'published';
  const folders={journal:'tulisan',products:'produk',study_lectures:'materi kuliah',study_tutorials:'tutorial','study-osce-materials':'materi OSCE'};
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
      const editing=location.hash.includes('/entries/');
      if(editing && !document.querySelector('[class*="-BackStatusUnchanged"]')) {
        await confirmAction('Simpan perubahan dahulu','Simpan atau batalkan perubahan soal sebelum mengelola paket.','',null,true);
        return;
      }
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
      if(editing && remove)location.hash='/collections/study-quiz-banks';
      await refresh();
      refreshCount();
      document.getElementById('draft-saved').hidden=false;
      document.getElementById('drafts-dialog').dataset.saved=item.id;
    } catch(e) {await confirmAction('Belum tersimpan',e.message,'',null,true);}
  }
  async function lifecycle(item,feature){
    const restore=!!item.archived;
    const verb=restore?'Pulihkan':'Arsipkan';
    if(!await confirmAction(verb+' “'+item.title+'”?',restore?'Terbitkan kembali melalui Tinjau draf agar konten tampil di situs.':'Setelah diterbitkan lewat Tinjau draf, konten akan disembunyikan. Isi dan alamatnya tetap tersimpan.'+(feature==='cbt'?' Soal recall juga tetap tersimpan.':''),verb))return;
    try{
      if(feature==='cbt'){
        await request('/bank',{id:'bank:'+item.id,revision:item.revision||0,lifecycle:restore?'restore':'archive'});
      }else{
        const path=item.path||'faisal-site/content/study-prescriptions/'+item.id+'.json';
        const entry=await request('/decap',{action:'getEntry',params:{path}});
        const data=JSON.parse(entry.data);
        if(feature==='recipes')data.archived=!restore;
        else data.status=restore?'published':'archived';
        await request('/decap',{action:'persistEntry',params:{entry:{path,raw:JSON.stringify(data)}}});
      }
      await refresh();
      refreshCount();
      document.getElementById('drafts-dialog').dataset.saved=item.id;
      document.getElementById('draft-saved').hidden=false;
    }catch(e){await confirmAction('Belum tersimpan',e.message,'',null,true);}
  }
  function options(item,blocks=false,feature=blocks?'study_blocks':'cbt') {

    const more=el('div',null,'row-more');
    const choices=el('div',null,'account-pop');
    choices.popover='auto';
    if(!blocks&&!item.draft&&can(feature,'edit'))choices.append(button(item.archived?'Pulihkan':'Arsipkan',()=>{
      choices.hidePopover();
      lifecycle(item,feature);
    }));
    if(!item.archived&&(blocks||feature==='cbt'))for(const [permission,text] of [['edit','Ubah nama'],['delete','Hapus']]) if(can(feature,permission)) {
      choices.append(button(text,()=>{choices.hidePopover();change(blocks?item:catalog.banks.find(b=>b.id===item.id)||item,permission==='delete',blocks);}));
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

      if(selected)blockTools.append(options(selected,true));
    }
    const folder=folders[active];
    const items=(folder?catalog.collections?.[active]||[]:bank?catalog.banks:blocks?catalog.blocks:catalog.recipes).filter(item=>
      (!status.value||state(item)===status.value) &&
      (folder||blocks||(bank?!category.value||category.value===item.block:!group.value||group.value===item.system)) &&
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
        meta.append(el('span',item.updated?'Diubah '+date(item.updated):'—'));
      } else if(folder){
        if(item.category)meta.append(el('span',item.category,'chip'));
        if(item.updated)meta.append(el('span',date(item.updated).split(',')[0]));
      } else if(!blocks)meta.append(el('span',({mata:'Mata',kulit:'Kulit',tht:'THT'})[item.system]||item.system,'chip'));
      link.append(title,meta);
      row.append(link,el('span',item.removed?'⚠ Akan dihapus':item.draft?'✎ Draf':item.archived?'▣ Diarsipkan':'✓ Terbit','chip '+(item.draft||item.removed?'pending':item.archived?'archived':'live')));
      row.append(options(item,blocks,folder?active:blocks?'study_blocks':bank?'cbt':'recipes'));
      list.append(row);
    }
    if(!items.length)list.append(el('p','Tidak ada hasil. Coba ubah pencarian atau filter.'));
  }
  const submitted=new WeakSet();
  function sync() {
    const opened=document.querySelector('[class*="-PublishButton"][aria-expanded=true]');
    const saveToolbar=opened?.closest('[class*="-ToolbarSectionMain"]');
    if(saveToolbar){
      const item=[...saveToolbar.querySelectorAll('[class*="-dropdownItem"] span')].find(n=>n.textContent==='Simpan sekarang');
      if(item&&!submitted.has(item)){
        submitted.add(item);
        queueMicrotask(()=>{if(item.isConnected)item.click();});
      }
    }
    const footer = document.querySelector('.sidebar-footer');
    if (footer && account.parentElement !== footer) footer.prepend(account);
    if (shownName !== preview.displayName || shownAvatar !== preview.avatar) {
      shownName = preview.displayName;
      shownAvatar = preview.avatar;
      const label = el('span', null, 'sidebar-account-label');
      label.append(el('strong', shownName || role), el('small', role));
      toggle.replaceChildren(profileAvatarNode(shownName || role, shownAvatar),label);
    }
    const [,,collection,action,id]=location.hash.split('/');
    const bank=collection==='study-quiz-banks',blocks=collection==='study_blocks';
    const next=!action && (folders[collection]||bank||blocks||collection==='study-prescriptions')?collection:'';
    const heading=document.querySelector('[class*="-CollectionTopContainer"]');
    const main=heading?.closest('main');
    if(active!==next) {
      active=next;
      panel.remove();
      actions.remove();
      search.value='';
      if(active) {
        const folder=folders[collection];
        status.value='';
        sort.value=collection==='journal'?'recent':'name';
        search.placeholder=folder?'Cari '+folder:bank?'Cari nama paket':blocks?'Cari blok':'Cari resep';
        search.setAttribute('aria-label',search.placeholder);
        toolbar.replaceChildren(search,...(blocks||folder?[]:[bank?category:group]),...(blocks?[]:[status]),sort,views);
        if(bank && ['add','edit','delete'].some(a=>can('study_blocks',a)))toolbar.append(manage,blockTools);
        actions.replaceChildren();
        if(bank && profile.owner)actions.append(importer);
        if(blocks && can('study_blocks','add'))actions.append(button('+ Tambah blok',()=>location.hash='/collections/study_blocks/new','admin-create'));
        if(folder && can(collection,'add'))actions.append(button('+ Tambah '+folder,()=>location.hash='/collections/'+collection+'/new','admin-create'));
        if(!folder && !blocks && can(bank?'cbt':'recipes','add'))actions.append(create);
        refresh();
      }
    }
    if(active && main && panel.parentElement!==main) {
      main.append(panel);
      heading.querySelector('[class*="-CollectionTopRow"]')?.append(actions);
      render();
    }

    const back=document.querySelector('[class*="-BackCollection"]');
    if(document.body.dataset.collection!==collection)document.body.dataset.collection=collection||'';
    for (const description of document.querySelectorAll('[id^="DndDescribedBy-"]')) {
      const hint = 'Tekan Spasi untuk mengambil. Gunakan panah untuk memindahkan, Spasi untuk meletakkan, dan Esc untuk membatalkan.';
      if (description.textContent !== hint) description.textContent = hint;
    }
    for(const bar of document.querySelectorAll('[class*="-StyledListItemTopBar"]')){
      const toggle=bar.querySelector('button:first-child');
      if(!toggle)continue;
      const expanded=bar.parentElement.lastElementChild.offsetHeight>0;
      toggle.setAttribute('aria-expanded',String(expanded));
      toggle.setAttribute('aria-label',expanded?'Tutup bagian':'Buka bagian');
      const field=bar.closest('[class*="-ControlContainer"]')?.querySelector('label')?.htmlFor.split('-field-')[0];
      const name=({regimens:'regimen',drugs:'obat',sources:'sumber',prescriptions:'contoh resep',entries:'dokumentasi'})[field]||'bagian';
      bar.dataset.field=field||'';
      const summary=bar.nextElementSibling;
      if(field==='drugs'&&!expanded&&summary?.className.includes('-NestedObjectLabel')){
        toggle.setAttribute('aria-label','Buka obat '+summary.textContent);
        summary.onclick=()=>toggle.click();
      }
      if (['regimens','drugs','sources','prescriptions','entries'].includes(field)) {
        const titleField = {drugs:'name', sources:'label', prescriptions:'r'}[field] || 'title';
        const title = bar.parentElement.querySelector(`input[id^="${titleField}-field-"]`)?.value
          || (summary?.className.includes('-NestedObjectLabel') ? summary.textContent : '');
        bar.dataset.title = title || name;
        if (!Object.hasOwn(toggle.dataset,'scrollToItem')) {
          toggle.dataset.scrollToItem = '';
          toggle.addEventListener('click', () => requestAnimationFrame(() => {
            const item = toggle.closest('[class*="-ListItem-"]');
            if (item?.isConnected) item.scrollIntoView({block:'nearest'});
          }));
        }
      }
      for(const [node,title] of [[toggle,(expanded?'Tutup ':'Buka ')+name],[bar.querySelector('[aria-roledescription="sortable"]'),'Ubah urutan'],[bar.querySelector('button:last-child:not(:first-child)'),'Hapus '+name]]){
        if(node){node.title=title;node.setAttribute('aria-label',title);}
      }
    }
    if(back && !bank){
      const title=document.querySelector('input[id^="title-field-"]')?.value;
      const name=back.dataset.name||back.textContent.trim().replace(/^Mengedit /,'').replace(/^Writing in (.+) collection$/,'$1');
      back.dataset.name=name;
      const text=title && collection!=='about_archive'?name+' / '+title:'Mengedit '+name;
      if(back.textContent!==text)back.textContent=text;
    }
    if(back && collection==='journal' && action==='entries' && !document.querySelector('.journal-actions') && can('journal','delete')){
      const native=document.querySelector('[class*="-DeleteButton"]');
      if(native){
        native.hidden=true;
        const group=el('div',null,'journal-actions');
        const menu=el('div',null,'account-pop');
        menu.popover='auto';
        const trigger=button('⋯',()=>{
          const pos=trigger.getBoundingClientRect();
          menu.style.inset=pos.bottom+'px auto auto '+Math.min(innerWidth-190,pos.left)+'px';
          menu.showPopover();
        });
        trigger.setAttribute('aria-label','Kelola tulisan');
        menu.append(button('Hapus entri',async()=>{
          menu.hidePopover();
          if(await confirmAction('Hapus tulisan?','Penghapusan perlu ditinjau sebelum diterbitkan.'))native.click();
        }));
        group.append(trigger,menu);
        back.closest('[class*="-ToolbarSectionBackLink"]')?.after(group);
      }
    }
    const pkg=bank&&catalog.banks.find(b=>b.id===id);
    if(back && pkg) {
      const text='Bank Soal / '+pkg.title;
      if(back.textContent!==text)back.textContent=text;
      const area=back.closest('[class*="-ToolbarSectionBackLink"]')?.parentElement;
      if(area && !area.querySelector('.editor-options')) {
        const tools=options(pkg);
        tools.classList.add('editor-options');
        back.closest('[class*="-ToolbarSectionBackLink"]').after(tools);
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
    const clean=document.querySelector('[class*="-PublishedToolbarButton"],[class*="-PublishedButton"]');
    if(clean){clean.inert=true;clean.setAttribute('aria-disabled','true');}
    const dirty=document.querySelector('[class*="-PublishButton"]');
    if(dirty){dirty.inert=false;dirty.removeAttribute('aria-disabled');}
    for(const add of document.querySelectorAll('[class*="-AddButton"]')){
      for(const node of add.childNodes)if(node.nodeType===3&&node.data.trim()==='+ Tambah obat')node.data='+ Tambah obat di regimen ini';
    }
    for(const node of document.querySelectorAll('[class*="-PreviewLink"] span,[class*="-BackCollection"],[class*="-ToolbarSectionMeta"] a,[class*="-Sort"] button')) {
      for(const child of node.childNodes) if(child.nodeType===3) {
        const value=child.data.replace(/^\s*Writing in (.+) collection$/,'Mengedit $1').replace('View Live','Lihat situs').replace('Sort by','Urutkan');
        if(value!==child.data)child.data=value;
      }
    }
  }
  category.onchange=render;
  window.addEventListener('admin-refresh',refresh);
  refresh();
  return sync;
}
