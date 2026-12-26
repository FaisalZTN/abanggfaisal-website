import {dashboard,date,actorLabel,profileAvatarNode,el,button,select,differences,confirmAction} from './dashboard.js';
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

const review = document.getElementById('drafts-dialog');
const notice = review.querySelector('[role=status]');
const list = document.getElementById('draft-rows');
let viewRequest = 0;

let membersTrigger;
open.onclick = async () => {
  const menu = open.closest('[popover]');
  membersTrigger = menu.matches('.profile-pop')
    ? menu.previousElementSibling
    : document.querySelector('[popovertarget="workspace-menu"]');
  menu.hidePopover();
  dialog.showModal();
  await update();
  if (dialog.open) form.querySelector('input').focus();
};
document.getElementById('members-close').onclick = () => dialog.close();
dialog.onclose = () => membersTrigger?.focus();
if (online || ['127.0.0.1','localhost'].includes(location.hostname)) {
  const preview = await fetch(online ? endpoint+'/session' : '/api/study-account', {cache:'no-store'}).then(r => r.json()).catch(() => null);
  if (preview?.mode === 'local' && preview.memberStorage) {
    profileInit: {
    async function loadAdminProfile() {
      while (true) {
        try {
          const response = await fetch(endpoint, { cache:'no-store', signal:AbortSignal.timeout(8000) });
          if ([401,403].includes(response.status)) {
            deny();
            return null;
          }
          if (!response.ok) throw Error();
          const profile = await response.json();
          if (typeof profile?.owner !== 'boolean') throw Error();
          return profile;
        } catch {
          const notice = document.createElement('div');
          notice.className = 'notice';
          notice.setAttribute('role', 'status');
          notice.append('Profil admin belum bisa dimuat. ');
          const retry = document.createElement('button');
          retry.type = 'button';
          retry.textContent = 'Coba lagi';
          notice.append(retry);
          document.body.prepend(notice);
          await new Promise(resolve => retry.addEventListener('click', resolve, { once:true }));
          notice.remove();
        }
      }
    }
    function syncPreviewTheme(frame) {
      const root = frame?.contentDocument?.documentElement;
      if (root) {
        root.dataset.adminTheme = document.documentElement.dataset.adminTheme;
        frame.contentDocument.body?.setAttribute('data-admin-foundation','');
        frame.dataset.previewReady = '';
      }
    }
    function applyTheme(theme) {
      document.documentElement.dataset.adminTheme = theme || 'dark';
      syncPreviewTheme(document.getElementById('preview-pane'));
    }
    document.addEventListener('load', event => {
      if (event.target.id === 'preview-pane') syncPreviewTheme(event.target);
    }, true);
    applyTheme(preview.theme);
    const profile = await loadAdminProfile();
    if (!profile) break profileInit;


    const modal=document.getElementById('admin-form');
    const form=modal.querySelector('form');
    const nameField=form.elements.namedItem('name');
    const block=form.elements.namedItem('block');
    const warning=form.querySelector('[role=alert]');
    const submit=form.querySelector('[type=submit]');
    form.querySelector('[type=button]').onclick=()=>modal.close();
    const avatarField = form.elements.namedItem('avatar');
    const themeField = form.elements.namedItem('theme');
    themeField.onchange = () => applyTheme(themeField.value);
    modal.addEventListener('close', () => applyTheme(preview.theme));
    const gmailField = form.elements.namedItem('gmail');
    async function prepareAvatar(file) {
      if (!file) return undefined;
      if (file.size > 10 * 1024 * 1024) throw Error('Pilih foto berukuran maksimal 10 MB.');
      const bitmap = await createImageBitmap(file).catch(()=>null);
      if (!bitmap) throw Error('Foto tidak dapat dibuka.');
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 96;
        const size = Math.min(bitmap.width,bitmap.height);
        canvas.getContext('2d').drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,96,96);
        return canvas.toDataURL('image/jpeg',.78);
      } finally { bitmap.close(); }
    }
    function entryForm(pkg) {
      themeField.parentElement.hidden = pkg;
      themeField.disabled = pkg;
      themeField.value = preview.theme || 'dark';
      avatarField.parentElement.hidden = pkg;
      gmailField.parentElement.hidden = pkg;
      gmailField.value = pkg ? '' : preview.email || '';
      gmailField.placeholder = 'Gmail tidak tersedia';
      avatarField.value = '';
      form.querySelector('.settings-avatar').replaceChildren(profileAvatarNode(preview.displayName,preview.avatar));
      form.querySelector('h2').textContent=pkg?'Tambah paket soal':'Pengaturan akun';
      block.parentElement.hidden=!pkg;
      block.disabled=!pkg;
      block.value=category.value || 'ksi';
      nameField.maxLength=pkg?100:40;
      nameField.value=pkg?'':preview.displayName;
      form.querySelector('span').textContent=pkg?'Nama paket':'Username';
      submit.textContent=pkg?'Simpan sebagai draf':'Simpan profil';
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
            body:JSON.stringify(pkg?{title:name,block:block.value}:{name,theme:themeField.value,avatar:await prepareAvatar(avatarField.files[0])})
          });
          if (!response.ok) throw Error(response.status===403?'Izin berubah. Muat ulang halaman.':'Belum tersimpan. Periksa nama dan coba lagi.');
          const data=await response.json();
          if (!pkg && data.theme !== themeField.value) {
            throw Error('Server belum mengonfirmasi pilihan tema. Muat ulang versi admin terbaru lalu coba lagi.');
          }
          if (pkg) {
            modal.close();
            location.hash='/collections/study-quiz-banks/entries/'+data.id;
            location.reload();
          } else {
            preview.theme=data.theme;
            applyTheme(preview.theme);
            preview.displayName=data.displayName;
            preview.avatar=data.avatar;
            modal.close();
            updateHint();
          }
        } catch(error) { warning.textContent=error.message; }
        finally { submit.disabled=false; }
      };
    }
    const profileLink=document.createElement('button');
    profileLink.textContent='Pengaturan akun';
    profileLink.onclick=()=>{profileLink.parentElement.hidePopover();entryForm(false);};

    const create=document.createElement('button');
    create.className='admin-create';
    const draftsLink = document.createElement('button');
    draftsLink.type = 'button';
    draftsLink.className = 'drafts-nav-link';
    draftsLink.textContent = 'Tinjau draf';
    draftsLink.id='review-count';
    async function refreshCount() {
      try {
        const response = await fetch(endpoint + '/pending?count=1', { cache: 'no-store' });
        if (!response.ok) return;
        const payload = await response.json();
        const count = Array.isArray(payload) ? payload.length : payload.count;
        if (!Number.isSafeInteger(count) || count < 0) return;
        draftsLink.textContent = count ? 'Tinjau draf (' + count + ')' : 'Tinjau draf';
        homeDrafts.textContent = count ? 'Tinjau ' + count + ' draf' : 'Tinjau draf';
      } catch {
        // The review panel can still be opened to retry.
      }
    }
    draftsLink.setAttribute('aria-expanded','false');
    const panel = document.getElementById('drafts-dialog');
    const activityLink = document.createElement('button');
    activityLink.type = 'button';
    activityLink.className = 'drafts-nav-link';
    activityLink.textContent = 'Riwayat aktivitas';
    activityLink.setAttribute('aria-expanded','false');
    const homeLink = button('Beranda', showHome, 'drafts-nav-link');
    homeLink.classList.add('admin-home-link');
    homeLink.setAttribute('aria-expanded', 'false');
    const home = el('section', null, 'admin-home');
    home.hidden = true;
    const greeting = el('h2');
    greeting.tabIndex = -1;
    const today = el('p', null, 'home-date');
    const schedule = el('section', null, 'home-card');
    const events = el('div');
    schedule.append(el('h3','Jadwal hari ini'), events);
    const shortcuts = el('section', null, 'home-card');
    const quickActions = el('div', null, 'home-shortcuts');
    const homeDrafts = button('Tinjau draf',()=>showPanel(false));
    quickActions.append(homeDrafts, button('Riwayat aktivitas',()=>showPanel(true)));
    refreshCount();
    shortcuts.append(el('h3','Pintasan'),quickActions);
    const accountActivity = el('section',null,'home-card');
    accountActivity.hidden = true;
    home.append(greeting,today,schedule,shortcuts,accountActivity);
    const formatLogin = time => time ? new Intl.DateTimeFormat('id-ID',{
      timeZone:'Asia/Makassar',dateStyle:'long',timeStyle:'short'
    }).format(new Date(time))+' WITA' : 'Belum pernah tercatat';
    async function loadAccountActivity() {
      if (!profile.owner || !online) return;
      accountActivity.hidden = false;
      accountActivity.replaceChildren(el('h3','Aktivitas akun'),el('p','Memuat waktu login…'));
      try {
        const response = await fetch(endpoint+'/account-activity',{cache:'no-store'});
        if (!response.ok) throw Error();
        const [owner,...members] = await response.json();
        const users = [owner,...members];
        const loginLine = user => {
          const line = el('div',null,'home-session');
          line.append(el('strong',actorLabel(user.name,user.role)));
          if (user.email) line.append(el('small',user.email));
          line.append(el('span','Login terakhir · '+formatLogin(user.time)));
          return line;
        };
        const all = el('details');
        all.append(el('summary','Lihat semua akun'),...users.map(loginLine));
        accountActivity.replaceChildren(el('h3','Aktivitas akun'),loginLine(owner),all);
      } catch { accountActivity.querySelector('p').textContent = 'Aktivitas akun belum bisa dimuat.'; }
    }
    let scheduleRequest;
    async function showHome() {
      closeDrafts();
      saved.hidden = true;
      home.hidden = false;
      homeLink.setAttribute('aria-expanded','true');
      document.getElementById('collections-toggle').setAttribute('aria-expanded','false');
      const now = new Date();
      const locale = {timeZone:'Asia/Makassar'};
      const parts = new Intl.DateTimeFormat('en-CA', {...locale,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'})
        .formatToParts(now);
      const at = name => parts.find(part=>part.type===name)?.value;
      const hour = Number(at('hour'));
      const salutation = hour < 4 || hour >= 19 ? 'malam' : hour < 11 ? 'pagi' : hour < 15 ? 'siang' : 'sore';
      greeting.textContent = 'Selamat '+salutation+', '+preview.displayName;
      today.textContent = new Intl.DateTimeFormat('id-ID',{...locale,dateStyle:'full'}).format(now)+' · WITA';
      greeting.focus();
      void loadAccountActivity();
      events.replaceChildren(el('p','Memuat jadwal…'));
      try {
        scheduleRequest ??= fetch('/study-schedule.json').then(response=>{
          if (!response.ok) throw Error('Jadwal tidak tersedia');
          return response.json();
        }).catch(error=>{scheduleRequest=undefined; throw error;});
        const day = [at('year'),at('month'),at('day')].join('-');
        const rows = (await scheduleRequest)[day] || [];
        events.replaceChildren();
        if (!rows.length) events.append(el('p','Tidak ada sesi pada jadwal hari ini.'));
        for (const session of rows) {
          const row = el('article',null,'home-session');
          const link = el('a',session.title);
          link.href = session.url;
          row.append(el('strong',session.start ? [session.start,session.end].filter(Boolean).join('–')+' WITA' : 'Jam belum tersedia'), link);
          if (session.location) row.append(el('small',session.location));
          events.append(row);
        }
      } catch { events.replaceChildren(el('p','Jadwal gagal dimuat. Buka kembali Beranda untuk mencoba lagi.')); }
    }
    const toolsList = document.createElement('ul');
    toolsList.className = 'admin-tool-list';
    for (const control of [homeLink,draftsLink,activityLink]) {
      const item = document.createElement('li');
      item.className = 'admin-tool-item';
      item.append(control);
      toolsList.append(item);
    }
    const saved = document.getElementById('draft-saved');
    new ResizeObserver(()=>document.body.style.setProperty('--notice-height',saved.offsetHeight+'px')).observe(saved);
    const reviewSaved = document.getElementById('review-saved-draft');
    let savedCollection, openAfterSave = false;
    const editorSaved = () => !!document.querySelector('[class*="-BackStatusUnchanged"]');
    const resume=document.getElementById('resume-edit');
    let savedRoute;
    resume.onclick=()=>{
      if(location.hash===savedRoute && editorSaved())location.reload();
    };
    function syncSavedAction() {
      resume.hidden=!online||saved.hidden||savedRoute!==location.hash||!editorSaved();
      if (!saved.hidden) reviewSaved.disabled = (location.hash.includes('/entries/') || location.hash.endsWith('/new')) && !editorSaved();
    }
    window.addEventListener('local-draft-saved', event => {
      savedRoute=location.hash;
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
      openAfterSave = 'navigating';
      location.hash = '/collections/' + savedCollection;
    };
    function closeDrafts() {
      viewRequest++;
      list.removeAttribute('aria-busy');
      list.inert = false;
      review.dataset.publishing = 'false';
      panel.hidden = true;
      home.hidden = true;
      homeLink.setAttribute('aria-expanded','false');
      draftsLink.setAttribute('aria-expanded','false');
      activityLink.setAttribute('aria-expanded','false');
    }
    function showPanel(isActivity) {
      saved.hidden=true;
      closeDrafts();
      panel.querySelector('h2').textContent = isActivity ? 'Riwayat aktivitas' : 'Tinjau draf';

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
    window.addEventListener('hashchange', () => {
      closeDrafts();
      openAfterSave = openAfterSave==='navigating' && location.hash==='#/collections/'+savedCollection;
    });
    const category = select('Blok',[['','Semua blok']],null);
    const logout = document.getElementById('admin-logout');
    if (online) logout.action = endpoint+'/logout';
    logout.hidden=false;
    document.getElementById('cbt-import').hidden=!profile.owner;
    const sync=online?dashboard(profile,preview,profileLink,create,category,refreshCount):()=>{};
    const sidebarDesktop = matchMedia('(min-width: 821px)');
    const workspace = document.querySelector('.workspace');
    const workspaceTrigger = workspace.querySelector('[popovertarget="workspace-menu"]');
    function updateHint() {
      const note = document.getElementById('local-draft-note');
      const sidebar = document.querySelector('aside[class*="-SidebarContainer"]');
      const navigation = sidebar?.querySelector('[class*="-SidebarNavList"]');
      if (navigation && navigation.previousElementSibling !== toolsList) navigation.before(toolsList);
      const search=sidebar?.querySelector('input');
      if (sidebar) {
        sidebar.id = 'admin-sidebar';
        let footer = sidebar.querySelector('.sidebar-footer');
        if (!footer) {
          footer = el('div', null, 'sidebar-footer');
          const brand = el('div', 'abanggfaisal.', 'sidebar-brand');
          brand.append(el('small', 'Ruang kerja'));
          footer.append(brand);
          sidebar.append(footer);
        }
        if (sidebarDesktop.matches && workspaceTrigger.parentElement !== footer) footer.append(workspaceTrigger);
      }
      if ((!sidebarDesktop.matches || !sidebar) && workspaceTrigger.parentElement !== workspace) {
        workspace.insertBefore(workspaceTrigger, document.getElementById('workspace-menu'));
      }
      if (sidebar) {
        for (const link of sidebar.querySelectorAll('a[class*="-SidebarNavLink"], .drafts-nav-link')) {
          link.title = link.textContent.trim();
        }
      }
      if (search) search.placeholder = 'Cari konten';
      const main = document.querySelector('main[class*="-CollectionMain"]');
      if (main && panel.parentElement !== main) main.prepend(panel);
      if (main && home.parentElement !== main) main.prepend(home);
      if (openAfterSave===true && main && location.hash === '#/collections/' + savedCollection) {
        openAfterSave = false;
        draftsLink.click();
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

    sidebarDesktop.addEventListener('change', updateHint);
    window.addEventListener('hashchange',updateHint);
    updateHint();
    if (profile.owner) open.hidden = false;
    }
  }
}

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
    const actions = {archive:'Mengusulkan arsip',restore:'Mengusulkan pemulihan',queued:'Mengirim ke Cloudflare',add:'Membuat draf',edit:'Menyimpan perubahan',publish:online?`Menerbitkan ke ${siteLabel}`:'Menerbitkan lokal',discard:'Membuang draf',delete:'Menghapus entri'};
    const timeline = document.createElement('div');
    timeline.className = 'activity-timeline';
    const filters=el('div',null,'admin-toolbar');
    const field=(key,name,names={})=>select(name,[['',name],...[...new Set(records.map(r=>r[key]))].map(v=>[v,names[v]||v])],draw);
    const actorFilter=field('actor','Semua aktor'),actionFilter=field('action','Semua aksi',actions),collectionFilter=field('feature','Semua koleksi',features);
    filters.append(activityFilter,actorFilter,actionFilter,collectionFilter);
    list.append(filters);
    function draw() {
    timeline.replaceChildren();
    for (const {actor,avatar,time,feature,action,title,role,item,before,after} of records) {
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
      person.textContent = actorLabel(actor,role);
      const verb = document.createElement('small');
      verb.textContent = (action==='publish'?'✓ ':action==='discard'||action==='delete'?'✕ ':'✎ ')+(actions[action] ?? 'Memperbarui entri');
      const identity = el('div', null, 'activity-person');
      identity.append(profileAvatarNode(actor,avatar),person);
      who.append(identity,verb);
      const timestamp = document.createElement('time');
      timestamp.dateTime = time;
      timestamp.textContent=date(time);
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
  list.setAttribute('aria-busy', 'true');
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
        if (failure.error==='hook_failed') {
          await showDrafts();
          notice.textContent = failure.reason || 'Cloudflare belum menerima permintaan.';
          return;
        }
      }
      if (!result.ok) throw Error(result.status===409 ? 'Draf berubah. Buka kembali daftar draf.' :
        result.status===403 ? 'Izin terbit tidak tersedia.' : online?'Server belum bisa memproses penerbitan.':'Publikasi dibatalkan. Periksa log server lokal.');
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
    async function batch(discard=false){
      const verb=discard?'Buang':'Terbitkan';
      if(!selection.size)return;
      const selected=[...selection.values()];
      if(!await confirmAction(verb+' '+selected.length+' perubahan?',discard?'Draf pilihan akan hilang. Versi terbit tetap tersedia.':'Hanya draf pilihan yang akan terbit di '+siteLabel+'.',verb))return;
      list.inert=true;
      list.setAttribute('aria-busy','true');
      review.dataset.publishing='true';
      let done=0,queued=0;
      try {
        for(const draft of selected) {
          if (current === viewRequest) notice.textContent=(discard?'Membuang ':'Menerbitkan ')+(done+1)+' dari '+selected.length+'…';
          const result=await fetch(endpoint+(discard?'/discard':online?'/release':'/publish'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)});
          const data=await result.json().catch(()=>({}));
          if(!result.ok)throw Error(result.status===403?'Izin telah berubah.':data.reason||data.error||'Periksa draf yang tersisa.');
          if(data.state==='queued')queued++;
          done++;
        }
        if (current !== viewRequest) return;
        await showDrafts();
        notice.textContent=discard?done+' draf dibuang.':(done-queued)+' berhasil terbit.'+(queued?' '+queued+' sedang diproses Cloudflare.':'');
      } catch(e) {
        if (current !== viewRequest) return;
        await showDrafts();
        notice.textContent=done+' dari '+selected.length+' diproses. '+e.message;
      } finally {
        window.dispatchEvent(new Event('admin-refresh'));
      }
    }
    const bulk=button('Terbitkan pilihan',()=>batch(),'admin-create');
    const discardSelected=button('Buang pilihan',()=>batch(true),'danger');
    const all=el('input'),checks=[];
    all.type='checkbox';
    const pick=el('label');
    pick.append(all,' Pilih semua');
    const bar=el('div',null,'admin-toolbar batch-bar');
    if(drafts.some(d=>d.queued))bar.append(button('Periksa status',()=>showDrafts(),'quiet'));
    bar.append(pick,discardSelected,bulk);
    if(drafts.length)list.append(bar);
    function syncSelection(){
      selection.clear();
      for(const {tick,id,revision} of checks)if(tick.checked)selection.set(id,{id,revision});
      all.disabled=!checks.length;
      all.checked=!!checks.length && selection.size===checks.length;
      all.indeterminate=selection.size>0&&!all.checked;
      bulk.disabled=!selection.size||checks.some(c=>c.tick.checked&&!c.publish);
      discardSelected.disabled=!selection.size||checks.some(c=>c.tick.checked&&!c.discard);
      bulk.textContent='Terbitkan pilihan'+(selection.size?' ('+selection.size+')':'');
    }
    all.onchange=()=>{for(const {tick} of checks)tick.checked=all.checked;syncSelection();};
    const target=review.dataset.saved;
    delete review.dataset.saved;
    for (const {id,revision,title,feature,data,previous,actor,role,time,canPublish,canDiscard,queued,retryReason} of drafts) {
      const row = document.createElement('details');
      const label = document.createElement('summary');
      if (feature==='cbt') row.dataset.site='/ruang-belajar/latihan-soal/'+(data.removed?'':'?paket='+encodeURIComponent(data.bank==='metpen'?'metpen-uas-ii-2026':data.bank));
      if (feature==='recipes') row.dataset.site='/ruang-belajar/resep/'+encodeURIComponent(data.id)+'/';
      const pack=feature==='cbt' && Array.isArray(data.questions);
      const pkg=window.adminCatalog?.banks.find(b=>b.id===data.bank);
      const prefix=pack||id.startsWith('bank:')?'Paket soal':feature==='cbt'?(pkg?.title||data.bank)+' · Soal #'+data.id:features[feature];
      const caption=el('span');
      caption.textContent=prefix+' — '+(data.removed?'Hapus · ':'')+title;
      caption.append(el('small',actor?actorLabel(actor,role)+' · '+date(time):'Penyunting belum tercatat · '+(time?date(time):'Waktu belum tercatat')));
      label.append(caption);
      row.open=!!target && (data.bank===target || data.id===target || id.endsWith('/'+target+'.json'));
      const content=differences(previous,data);
      const publish=canPublish&&!(pack&&!data.questions.length);
      if(!queued&&(publish||canDiscard)){
        const tick=el('input');
        tick.type='checkbox';
        tick.setAttribute('aria-label','Pilih '+title);
        tick.onclick=e=>e.stopPropagation();
        checks.push({tick,id,revision,publish,discard:canDiscard});
        tick.onchange=syncSelection;
        label.prepend(tick);
      }
      if (pack && !data.questions.length) content.textContent='Paket kosong. Tambahkan minimal satu soal sebelum menerbitkan.';
      if (!['recipes','cbt'].includes(feature)) {
        if (retryReason) {
          caption.append(el('small',retryReason));
          row.open=true;
        } else if (queued) {
          caption.append(' (menunggu Cloudflare)');
          const hint = document.createElement('p');
          hint.textContent = 'Klik Periksa status untuk melihat hasilnya. Jika belum ada kabar setelah 15 menit, kamu bisa mencoba lagi.';
          row.append(hint);
        }
      }
      if (!canPublish) {
        const hint = document.createElement('p');
        hint.textContent = 'Draf ini dapat diterbitkan oleh pemilik atau editor yang punya izin Terbit.';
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
      if (canPublish && (!queued || retryReason) && !(pack && !data.questions.length)) {
        const button = document.createElement('button');
        button.className='quiet publish-one';
        button.textContent = retryReason ? 'Coba lagi' : online?`Terbitkan ke ${siteLabel}`:'Terbitkan lokal';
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
    syncSelection();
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
    if (current === viewRequest) {
      list.inert = false;
      review.dataset.publishing = 'false';
      list.removeAttribute('aria-busy');
    }
  }
}
