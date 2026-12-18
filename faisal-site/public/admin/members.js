import {dashboard,el,button,select,differences,confirmAction} from './dashboard.js';
import { memberForm, features } from './access/permissions.js';

const open = document.getElementById('members-open');
const dialog = document.getElementById('members-dialog');
const panel = document.getElementById('members-panel');
const status = document.getElementById('members-status');
const form = panel.querySelector('form');
const render = memberForm(update, status);
const online = Boolean(document.querySelector('meta[name="admin-preview"]'));
const siteLabel = location.hostname === 'abanggfaisal.my.id' ? 'situs utama' : 'situs uji';
const endpoint = online ? '/api/study-account/admin-preview' : '/api/study-account/admin';

async function update(change) {
  panel.inert = true;
  status.textContent = change ? 'Menyimpan izin…' : 'Memuat anggota…';
  try {
    const response = await fetch(endpoint, change ? {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(change)
    } : {cache: 'no-store'});
    if ([401,403].includes(response.status)) return deny();
    if (response.status === 400) throw Error('Gunakan alamat Gmail yang valid dan berbeda dari akun pemilik.');
    if (!response.ok) throw Error();
    const profile = await response.json();
    if (!profile.owner) return deny();
    render(profile.accounts);
    form.reset();
    panel.hidden = false;
    if (change) status.textContent = Object.keys(change.permissions).length ? 'Izin tersimpan.' : 'Akses dicabut.';
    else open.hidden = false;
  } catch (error) {
    status.textContent = error.message || 'Server tidak merespons. Coba lagi.';
  } finally {
    panel.inert = false;
  }
}

function deny() {
  open.hidden = panel.hidden = true;
  form.reset();
  render([]);
  dialog.close();
}

open.onclick = async () => {
  document.getElementById('workspace-menu').hidePopover();
  dialog.showModal();
  await update();
  if (dialog.open) form.querySelector('input').focus();
};
document.getElementById('members-close').onclick = () => dialog.close();
dialog.onclose = () => document.querySelector('[popovertarget="workspace-menu"]').focus();
if (online || ['127.0.0.1','localhost'].includes(location.hostname)) {
  const preview = await fetch(online ? endpoint+'/session' : '/api/study-account').then(r => r.json()).catch(() => null);
  if (preview?.mode === 'local' && preview.memberStorage) {
    const profile=await fetch(endpoint).then(r=>r.json());

    const modal=document.getElementById('admin-form');
    const form=modal.querySelector('form');
    const nameField=form.elements.namedItem('name');
    const block=form.elements.namedItem('block');
    const warning=form.querySelector('[role=alert]');
    const submit=form.querySelector('[type=submit]');
    form.querySelector('[type=button]').onclick=()=>modal.close();
    function entryForm(pkg) {
      form.querySelector('h2').textContent=pkg?'Tambah paket soal':'Profil saya';
      block.parentElement.hidden=!pkg;
      block.disabled=!pkg;
      block.value=category.value || 'ksi';
      nameField.maxLength=pkg?100:40;
      nameField.value=pkg?'':preview.displayName;
      form.querySelector('span').textContent=pkg?'Nama paket':'Nama tampilan di Ruang Admin dan riwayat';
      submit.textContent=pkg?'Simpan sebagai draf':'Simpan nama';
      warning.textContent='';
      modal.showModal();
      nameField.focus();
      form.onsubmit=async event=>{
        event.preventDefault();
        if (submit.disabled) return;
        const name=nameField.value.trim();
        if (!name) { warning.textContent='Isi nama terlebih dahulu.'; return; }
        submit.disabled=true;
        try {
          const response=await fetch(endpoint+(pkg?'/package':'/profile'),{
            method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify(pkg?{title:name,block:block.value}:{name})
          });
          if (!response.ok) throw Error(response.status===403?'Izin berubah. Muat ulang halaman.':'Belum tersimpan. Periksa nama dan coba lagi.');
          const data=await response.json();
          modal.close();
          if (pkg) {
            location.hash='/collections/study-quiz-banks/entries/'+data.id;
            location.reload();
          } else {
            preview.displayName=data.displayName;
            updateHint();
          }
        } catch(error) { warning.textContent=error.message; }
        finally { submit.disabled=false; }
      };
    }
    const profileLink=document.createElement('button');
    profileLink.textContent='Profil saya';
    profileLink.onclick=()=>{profileLink.parentElement.hidePopover();entryForm(false);};

    const create=document.createElement('button');
    create.className='admin-create';
    const draftsLink = document.createElement('button');
    draftsLink.type = 'button';
    draftsLink.className = 'drafts-nav-link';
    draftsLink.textContent = 'Tinjau draf';
    draftsLink.id='review-count';
    async function refreshCount() {
      const rows=await fetch(endpoint+'/pending').then(r=>r.json()).catch(()=>null);
      if (Array.isArray(rows)) draftsLink.textContent='Tinjau draf ('+rows.length+')';
    }
    refreshCount();
    draftsLink.setAttribute('aria-expanded','false');
    const panel = document.getElementById('drafts-dialog');
    const activityLink = document.createElement('button');
    activityLink.type = 'button';
    activityLink.className = 'drafts-nav-link';
    activityLink.textContent = 'Riwayat aktivitas';
    activityLink.setAttribute('aria-expanded','false');
    const toolsList = document.createElement('ul');
    toolsList.className = 'admin-tool-list';
    for (const control of [draftsLink,activityLink]) {
      const item = document.createElement('li');
      item.className = 'admin-tool-item';
      item.append(control);
      toolsList.append(item);
    }
    const saved = document.getElementById('draft-saved');
    const reviewSaved = document.getElementById('review-saved-draft');
    let savedCollection, openAfterSave = false;
    const editorSaved = () => !!document.querySelector('[class*="-BackStatusUnchanged"]');
    function syncSavedAction() {
      if (!saved.hidden) reviewSaved.disabled = (location.hash.includes('/entries/') || location.hash.endsWith('/new')) && !editorSaved();
    }
    window.addEventListener('local-draft-saved', event => {
      savedCollection = event.detail;
      window.dispatchEvent(new Event('admin-refresh'));
      refreshCount();
      review.dataset.saved=decodeURIComponent(location.hash.split("/").pop());
      saved.hidden = false;
      syncSavedAction();
    });
    document.getElementById('dismiss-draft-saved').onclick = () => { saved.hidden = true; };
    reviewSaved.onclick = () => {
      if (!location.hash.includes('/entries/') && !location.hash.endsWith('/new')) {
        saved.hidden=true;
        return draftsLink.click();
      }
      if (!editorSaved()) return;
      savedCollection=location.hash.split('/')[2];
      saved.hidden = true;
      openAfterSave = true;
      location.hash = '/collections/' + savedCollection;
    };
    function closeDrafts() {
      panel.hidden = true;
      draftsLink.setAttribute('aria-expanded','false');
      activityLink.setAttribute('aria-expanded','false');
    }
    function showPanel(isActivity) {
      closeDrafts();
      panel.querySelector('h2').textContent = isActivity ? 'Riwayat aktivitas' : 'Tinjau draf';
      document.getElementById('drafts-description').hidden = isActivity;
      activityFilter.hidden = !isActivity;
      panel.hidden = false;
      (isActivity ? activityLink : draftsLink).setAttribute('aria-expanded','true');
      document.getElementById('collections-toggle').setAttribute('aria-expanded','false');
      panel.querySelector('h2').tabIndex = -1;
      panel.querySelector('h2').focus();
      document.getElementById('drafts-description').hidden=true;
      if (isActivity) showActivity();
      else showDrafts();
    }
    draftsLink.onclick = () => showPanel(false);
    activityLink.onclick = () => showPanel(true);
    document.addEventListener('click', event => {
      if (event.target.closest('aside [class*="-SidebarNavLink"], [class*="-AppHeaderNavList"] a')) closeDrafts();
    }, true);
    window.addEventListener('hashchange', closeDrafts);
    const category = select('Blok',[['','Semua blok']],null);
    const logout = document.getElementById('admin-logout');
    if (online) logout.action = endpoint+'/logout';
    logout.hidden=false;
    document.getElementById('cbt-import').hidden=!profile.owner;
    const sync=online?dashboard(profile,preview,profileLink,create,category,refreshCount):()=>{};
    function updateHint() {
      const note = document.getElementById('local-draft-note');
      const sidebar = document.querySelector('aside[class*="-SidebarContainer"]');
      const navigation = sidebar?.querySelector('[class*="-SidebarNavList"]');
      if (navigation && navigation.previousElementSibling !== toolsList) navigation.before(toolsList);
      const search=sidebar?.querySelector('input');
      if (search) search.placeholder='Cari konten';
      const main = document.querySelector('main[class*="-CollectionMain"]');
      if (main && panel.parentElement !== main) main.prepend(panel);
      if (openAfterSave && main && location.hash === '#/collections/' + savedCollection) {
        openAfterSave = false;
        draftsLink.click();
      }
      const siteLink = document.querySelector('[class*="-AppHeaderSiteLink"]');
      if (siteLink && preview.displayName && siteLink.textContent !== preview.displayName) {
        siteLink.textContent = preview.displayName;
        siteLink.title = 'Akun Google yang sedang masuk';
      }
      const bankList = /^#\/collections\/study-quiz-banks\/?$/.test(location.hash);
      const heading = document.querySelector('[class*="-CollectionTopContainer"]');
      note.hidden = !heading || !/^#\/collections\/study-(quiz-banks|prescriptions)\/?$/.test(location.hash);
      document.body.toggleAttribute('data-bank-list',bankList);
      const feature=bankList?'cbt':'recipes';
      const text=bankList?'+ Tambah paket soal':'+ Tambah resep penyakit';
      if (create.textContent!==text) create.textContent=text;
      create.onclick=bankList?()=>entryForm(true):()=>{location.hash='/collections/study-prescriptions/new';};
      sync();
      if (!note.hidden && note.parentElement !== heading) heading.append(note);
      else if (note.hidden && note.parentElement !== document.body) document.body.append(note);
    }
    const note = document.getElementById('local-draft-note');
    const observer = new MutationObserver(() => {
      if (!note.isConnected) document.body.append(note);
      if (!panel.isConnected) document.body.append(panel);
      updateHint();
      syncSavedAction();
    });
    observer.observe(document.body, {childList:true,subtree:true,attributes:true,attributeFilter:['class']});

    window.addEventListener('hashchange',updateHint);
    updateHint();
    if (profile.owner) open.hidden = false;
  }
}

const review = document.getElementById('drafts-dialog');
const notice = review.querySelector('[role=status]');
const list = document.getElementById('draft-rows');
let viewRequest = 0;
const activityFilter = document.getElementById('activity-filter');
const activityRange = activityFilter.querySelector('select');
activityRange.addEventListener('change', showActivity);
async function showActivity() {
  const current = ++viewRequest;
  list.replaceChildren();
  list.inert = false;
  review.dataset.publishing = 'false';
  notice.textContent = 'Memuat riwayat…';
  try {
    const result = await fetch(endpoint+'/activity?range='+encodeURIComponent(activityRange.value));
    if (!result.ok) throw Error('Riwayat belum bisa dimuat.');
    const records = await result.json();
    if (current !== viewRequest) return;
    notice.textContent = records.length ? 'Menampilkan hingga 100 aktivitas terbaru.' : 'Belum ada aktivitas pada rentang ini.';
    const actions = {queued:'Mengirim ke Cloudflare',add:'Membuat draf',edit:'Menyimpan perubahan',publish:online?`Menerbitkan ke ${siteLabel}`:'Menerbitkan lokal',discard:'Membuang draf',delete:'Menghapus entri'};
    const timeline = document.createElement('div');
    timeline.className = 'activity-timeline';
    const filters=el('div',null,'admin-toolbar');
    const field=(key,name,names={})=>select(name,[['',name],...[...new Set(records.map(r=>r[key]))].map(v=>[v,names[v]||v])],draw);
    const actorFilter=field('actor','Semua aktor'),actionFilter=field('action','Semua aksi',actions),collectionFilter=field('feature','Semua koleksi',features);
    filters.append(actorFilter,actionFilter,collectionFilter);
    list.append(filters);
    function draw() {
    timeline.replaceChildren();
    for (const {actor,time,feature,action,title,role,item,before,after} of records) {
      if(actorFilter.value && actor!==actorFilter.value || actionFilter.value && action!==actionFilter.value || collectionFilter.value && feature!==collectionFilter.value)continue;
      const detail=el('details');
      const row=el('summary');
      row.dataset.action=action;
      const description = document.createElement('div');
      const heading = document.createElement('strong');
      const [id,,number]=(item||'').replace(/^bank:/,'').split(':');
      const pkg=feature==='cbt'&&window.adminCatalog?.banks.find(b=>b.id===id);
      const block=feature==='study_blocks'&&window.adminCatalog?.blocks.find(b=>item?.endsWith('/'+b.id+'.json'));
      heading.textContent=block?.title || (pkg && number?pkg.title+' · Soal #'+number+' — '+title:pkg?.title||title);
      const meta = document.createElement('small');
      meta.textContent = features[feature];
      description.append(heading,meta);
      const who = document.createElement('div');
      const person = document.createElement('strong');
      person.textContent = actor+' · '+(role|| (actor==='Pemilik'?'Pemilik':'Peran belum tercatat'));
      const verb = document.createElement('small');
      verb.textContent = actions[action] ?? 'Memperbarui entri';
      who.append(person,verb);
      const timestamp = document.createElement('time');
      timestamp.dateTime = time;
      const date = new Date(time);
      timestamp.textContent = date.toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});
      const clock = document.createElement('small');
      clock.textContent = date.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
      timestamp.append(clock);
      row.append(who,description,timestamp);
      detail.append(row,differences(before?JSON.parse(before):null,after?JSON.parse(after):null));
      timeline.append(detail);
    }
    if(!timeline.children.length)timeline.append(el('p','Tidak ada aktivitas yang cocok.'));
    }
    draw();
    list.append(timeline);
  } catch (error) {
    if (current === viewRequest) notice.textContent = error.message;
  }
}

async function showDrafts(change, selectedDraft, action = 'publish') {
  const current = ++viewRequest;
  list.inert = true;
  review.dataset.publishing = String(Boolean(change) && action === 'publish');
  list.setAttribute('aria-busy', String(Boolean(change)));
  notice.textContent = change ? (action==='discard' ? 'Membuang draf…' : online?`Menerbitkan ke ${siteLabel}…`:'Menyiapkan pratinjau lokal…') : 'Memuat draf…';
  try {
    if (change) {
      const result = await fetch(endpoint+'/'+(online && action==='publish'?'release':action), {
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(change)
      });
      if (action==='discard' && !result.ok) throw Error(result.status===409 ? 'Draf berubah. Buka ulang Tinjau draf.' : 'Draf tidak bisa dibuang. Periksa izin akun.');
      if (result.status === 422) {
        const data = await result.json().catch(() => null);
        throw Error('Publikasi dibatalkan. ' + (data?.error || 'Periksa log server lokal.'));
      }
      if (result.status===503 && action==='publish') {
        const failure=await result.json().catch(()=>({}));
        if (failure.error==='hook_missing') throw Error('Pemilik perlu menghubungkan tombol Terbitkan ke Cloudflare.');
        if (failure.error==='hook_failed') throw Error('Cloudflare belum mengonfirmasi permintaan. Periksa riwayat sebelum mencoba lagi.');
      }
      if (!result.ok) throw Error(result.status===409 ? 'Draf berubah. Buka kembali daftar draf.' :
        result.status===403 ? 'Izin publish tidak tersedia.' : online?'Server belum bisa memproses penerbitan.':'Publikasi dibatalkan. Periksa log server lokal.');
      if(online && action==='publish'){
        const {state}=await result.json();
        if (state === 'queued') change = 'queued';
        else if (state !== 'deployed') throw Error('Penerbitan belum selesai. Buka ulang Tinjau draf.');
      }
    }
    const result = await fetch(endpoint+'/pending');
    if (!result.ok) throw Error('Akses tidak tersedia. Muat ulang halaman.');
    const drafts = await result.json();
    if (current !== viewRequest) return;
    list.replaceChildren();
    notice.textContent = change === 'queued' ? 'Cloudflare sedang memperbarui situs. Buka lagi Tinjau draf untuk memeriksa hasilnya.' : change ? (action==='discard' ? 'Draf dibuang.' : online?`Sudah terbit di ${siteLabel}.`:'Terbit di pratinjau lokal.') : drafts.length ? online?`Draf tersimpan. Periksa sebelum menerbitkan ke ${siteLabel}.`:'Draf tersimpan. Situs lokal baru berubah setelah draf diterbitkan.' : 'Belum ada draf.';
    document.getElementById('review-count').textContent='Tinjau draf ('+drafts.length+')';
    if (change && action==='publish' && change!=='queued' && selectedDraft?.dataset.site && online) {
      const link=document.createElement('a');
      link.href=selectedDraft.dataset.site;
      link.textContent='Lihat di situs';
      link.target='_blank';
      link.rel='noopener';
      notice.append(' ',link);
    }
    if(change)window.dispatchEvent(new Event('admin-refresh'));
    const selection=new Map();
    const bulk=button('Terbitkan pilihan',async()=>{
      if(!selection.size)return;
      const selected=[...selection.values()];
      if(!await confirmAction('Terbitkan '+selected.length+' perubahan?', 'Hanya draf yang dicentang akan diterbitkan ke '+siteLabel+'.','Terbitkan'))return;
      list.inert=true;
      review.dataset.publishing='true';
      let done=0,queued=0;
      try {
        for(const draft of selected) {
          notice.textContent='Menerbitkan '+(done+1)+' dari '+selected.length+'…';
          const result=await fetch(endpoint+(online?'/release':'/publish'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)});
          const data=await result.json().catch(()=>({}));
          if(!result.ok)throw Error(result.status===403?'Izin terbit telah berubah.':data.error||'Periksa draf yang tersisa.');
          if(data.state==='queued')queued++;
          done++;
        }
        await showDrafts();
        notice.textContent=(done-queued)+' berhasil terbit.'+(queued?' '+queued+' sedang diproses Cloudflare.':'');
      } catch(e) {
        await showDrafts();
        notice.textContent=done+' dari '+selected.length+' diproses. '+e.message;
      } finally {
        list.inert=false;review.dataset.publishing='false';window.dispatchEvent(new Event('admin-refresh'));
      }
    },'admin-create');
    bulk.disabled=true;
    if(drafts.some(d=>d.canPublish&&!d.queued))list.append(bulk);
    const target=review.dataset.saved;
    delete review.dataset.saved;
    for (const {id,revision,title,feature,data,previous,actor,time,canPublish,canDiscard,queued} of drafts) {
      const row = document.createElement('details');
      const label = document.createElement('summary');
      if (feature==='cbt') row.dataset.site='/ruang-belajar/latihan-soal/'+(data.removed?'':'?paket='+encodeURIComponent(data.bank==='metpen'?'metpen-uas-ii-2026':data.bank));
      if (feature==='recipes') row.dataset.site='/ruang-belajar/resep/'+encodeURIComponent(data.id)+'/';
      const pack=feature==='cbt' && Array.isArray(data.questions);
      const pkg=window.adminCatalog?.banks.find(b=>b.id===data.bank);
      const prefix=pack||id.startsWith('bank:')?'Paket soal':feature==='cbt'?(pkg?.title||data.bank)+' · Soal #'+data.id:features[feature];
      label.textContent=prefix+' — '+(data.removed?'Hapus · ':'')+title;
      label.append(el('small',actor?actor+' · '+new Date(time).toLocaleString('id-ID'):'Editor dan waktu belum tercatat'));
      row.open=!!target && (data.bank===target || data.id===target || id.endsWith('/'+target+'.json'));
      const content=differences(previous,data);
      if(canPublish&&!queued&&!(pack&&!data.questions.length)){
        const tick=el('input');
        tick.type='checkbox';
        tick.setAttribute('aria-label','Pilih '+title);
        tick.onclick=e=>e.stopPropagation();
        tick.onchange=()=>{
          if(tick.checked)selection.set(id,{id,revision});else selection.delete(id);
          bulk.disabled=!selection.size;
          bulk.textContent='Terbitkan pilihan ('+selection.size+')';
        };
        label.prepend(tick);
      }
      if (pack && !data.questions.length) content.textContent='Paket kosong. Tambahkan minimal satu soal sebelum menerbitkan.';
      if (!['recipes','cbt'].includes(feature)) {
        if (queued) {
          label.textContent += ' (menunggu Cloudflare)';
          const hint = document.createElement('p');
          hint.textContent = 'Periksa lagi dalam beberapa menit. Jika proses gagal, perbaiki entri lalu simpan ulang.';
          row.append(hint);
        }
      }
      if (!canPublish) {
        const hint = document.createElement('p');
        hint.textContent = 'Draf ini dapat diterbitkan oleh pemilik atau editor yang punya izin Publish.';
        row.append(label, content, hint);
      }
      if (canPublish) row.prepend(label, content);
      if (!data.removed && (feature === 'recipes' || feature === 'cbt')) {
        const edit = document.createElement('a');
        edit.className = 'draft-edit';
        edit.href = feature==='cbt'?'#/collections/study-quiz-banks/entries/'+encodeURIComponent(data.bank):'#/collections/study-prescriptions/entries/' + encodeURIComponent(data.id);
        edit.textContent = feature==='cbt'?'Buka paket':'Revisi resep';
        edit.addEventListener('click', () => { review.hidden=true; });
        label.after(edit);
      }
      if (canPublish && !queued && !(pack && !data.questions.length)) {
        const button = document.createElement('button');
        button.className='quiet';
        button.textContent = online?`Terbitkan ke ${siteLabel}`:'Terbitkan lokal';
        button.onclick = () => showDrafts({id,revision}, row);
        row.append(button);
      }
      if (canDiscard) {
        const discard = document.createElement('button');
        discard.type = 'button';
        discard.className = 'discard-draft';
        discard.textContent = 'Buang draf';
        discard.onclick = async () => {
          if (await confirmAction('Buang draf “'+title+'”?','Versi yang sudah terbit tetap tersedia.','Buang draf')) {
            showDrafts({id,revision}, row, 'discard');
          }
        };
        row.append(discard);
      }
      list.append(row);
    }
  } catch (error) {
    if (current !== viewRequest) return;
    const missingSource = /Resep [a-z0-9-]+: sumber masih berupa catatan/.test(error.message);
    const draftName = selectedDraft?.querySelector('summary')?.textContent;
    const message = missingSource
      ? (draftName || 'Resep') + ' belum bisa diterbitkan. Klik Revisi resep, lalu buka bagian Sumber. Pindahkan catatan “belum ada” atau “harus diverifikasi” ke bagian Catatan. Cantumkan referensi yang benar-benar mendukung isi resep sebelum mencoba lagi.'
      : error.message;
    notice.textContent = selectedDraft ? '' : message;
    if (selectedDraft) {
      let feedback = selectedDraft.querySelector('[role="alert"]');
      if (!feedback) {
        feedback = document.createElement('p');
        feedback.setAttribute('role', 'alert');
        selectedDraft.querySelector('summary').after(feedback);
      }
      feedback.textContent = message;
    }
  } finally {
    list.inert = false;
    review.dataset.publishing = 'false';
    review.setAttribute('aria-busy','false');
  }
}
