export async function startStudy(){
const linkStyle=document.createElement('link')
linkStyle.rel='stylesheet'
linkStyle.href='/study-v3.css'
await new Promise((resolve,reject)=>{
  linkStyle.onload=resolve
  linkStyle.onerror=reject
  document.head.append(linkStyle)
})
for(const sheet of document.querySelectorAll('link[rel=stylesheet]'))if(sheet!==linkStyle)sheet.disabled=true
// This shell only owns the hub. Existing lesson documents keep their own data and scripts.
const visitors = document.querySelector('.site-visitors')
const base = '/ruang-belajar/'
const accountPath = '/api/study-account'
const authReturn = '?return=' + encodeURIComponent(base)
const blockPaths = ['', 'blok/kms/', 'blok/neuropsikiatri/', 'blok/metodologi-riset-ii/']
let key = ''
const dashboardURL=accountPath+'?scope=dashboard'
let revision=0, baseline='', saving=false, pending=false, conflict=false, timer
const snapshot=()=>JSON.stringify({profile:state.profile,grades:state.grades})
const syncBar=document.createElement('div')
syncBar.className='sync-bar'
syncBar.hidden=true
syncBar.setAttribute('role','status')


function statusSync(message, action='', label=''){
  syncBar.hidden=!message
  syncBar.replaceChildren(document.createTextNode(message))
  if(action){
    const button=document.createElement('button')
    button.dataset.do=action
    button.textContent=label
    syncBar.append(button)
  }
}
function cache(){
  try{
    if(key) localStorage.setItem(key, JSON.stringify({block:state.block,slim:state.slim,
      grades:state.grades,profile:state.profile,revision,pending}))
    else localStorage.setItem('study-guest-block',String(state.block))
  }catch{}
}
function refreshAccount(){
  // Keep the old account's draft in its own cache, never submit it under a new session.
  clearTimeout(timer)
  pending=false
  location.reload()
}
function warnConflict(){
  conflict=true
  statusSync('Data akun berbeda. Perubahan di perangkat ini belum tersinkron.','resolve','Tinjau')
}
function save(){
  if(signed && state.profile && !simulation && snapshot()!==baseline){
    pending=true
    if(!conflict){
      clearTimeout(timer)
      statusSync('Menyimpan ke akun…')
      timer=setTimeout(flush,450)
    }
  }
  cache()
}
async function flush(){
  clearTimeout(timer)
  if(!pending || saving || conflict || !key)return
  saving=true
  const sent=snapshot()
  try{
    const response=await fetch(dashboardURL,{method:'PUT',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...JSON.parse(sent),revision,accountRef:key.slice('study-v3:'.length)}),
      signal:AbortSignal.timeout(12000),keepalive:sent.length<15000})
    const reply=await response.json()
    if(response.status===409 && reply.error==='conflict'){warnConflict();return}
    if(response.status===401 || reply.error==='account_changed'){refreshAccount();return}
    if(response.status===400 || response.status===413){
      statusSync('Belum tersimpan. Periksa nilai 0–100 dan batas 100 baris per daftar.','retrySync','Coba lagi')
      return
    }
    if(!response.ok || reply.revision!==revision+1)throw Error()
    revision=reply.revision
    baseline=sent
    pending=snapshot()!==sent
    cache()
    if(pending)timer=setTimeout(flush,100)
    else{
      statusSync('Tersimpan di akun')
      timer=setTimeout(()=>statusSync(''),1900)
    }
  }catch{
    statusSync('Belum tersinkron. Periksa koneksi.','retrySync','Coba lagi')
  }finally{saving=false}
}
window.addEventListener('online',flush)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
window.addEventListener('beforeunload',event=>{
  if(!pending)return
  flush()
  event.preventDefault()
  event.returnValue=true
})
function restoreDashboard(account,stored){
  revision=account.revision
  if(!Number.isSafeInteger(revision))return
  const remote=JSON.stringify({profile:account.profile,grades:account.grades})
  const draft=stored?.profile && (stored.pending || stored.revision===undefined)
  if(draft && remote!==snapshot()){
    pending=true
    baseline=remote
    if(revision!==(stored.revision??0)){
      revision=stored.revision??0
      warnConflict()
    }else flush()
    return
  }
  state.profile=account.profile
  state.grades=account.grades||{}
  baseline=snapshot()
  cache()
}
async function resolveConflict(){
  const remote=await session()
  if(!remote){statusSync('Akun belum bisa dihubungi.','resolve','Coba lagi');return}
  if(remote.mode!=='account'||key!=='study-v3:'+remote.accountRef){refreshAccount();return}
  popup('Pilih data yang ingin disimpan',
    '<p>Profil dan rekap semua blok akan mengikuti satu salinan. Salinan lain akan diganti.</p>'+
    btn('Pakai akun · @'+esc(remote.profile?.username || 'Profil kosong'),'useRemote')+
    btn('Pakai perangkat ini · @'+esc(state.profile.username),'useLocal',true)+btn('Batal','close',true))
  for(const id of ['useRemote','useLocal']){
    modal.querySelector('[data-do="'+id+'"]').onclick=event=>{
      event.stopPropagation()
      modal.close()
      revision=remote.revision
      conflict=false
      if(id==='useLocal'){flush();return}
      pending=false
      restoreDashboard(remote,null)
      statusSync('')
      go('home')
    }
  }
}
function loadState(account){
  signed = account?.mode === 'account' && typeof account.accountRef === 'string' && !!account.accountRef

  key = signed ? 'study-v3:' + account.accountRef : ''
  let stored
  try {
    stored = key ? JSON.parse(localStorage.getItem(key)) : {block:Number(localStorage.getItem('study-guest-block'))}
  } catch {}
  state = {grades:stored?.grades || {},profile:signed ? stored?.profile:null,
    dark:document.documentElement.classList.contains('dark'),slim:!!stored?.slim,
    block:Number.isInteger(stored?.block) && blockPaths[stored.block]!==undefined ? stored.block : 0}
  if(signed)restoreDashboard(account,stored)
}
async function session(){
  try {
    const res = await fetch(dashboardURL,{cache:'no-store',signal:AbortSignal.timeout(7000)})
    if(res.ok) return await res.json()
  } catch {}
  return null
}
const systemTheme=matchMedia('(prefers-color-scheme: dark)')
const modes=['dark','light','system']
function themePreference(){
  try { return localStorage.getItem('theme') || 'system' } catch { return 'system' }
}
function setTheme(pref){
  state.dark=pref==='dark'||(pref==='system'&&systemTheme.matches)
  try {
    if(pref==='system') localStorage.removeItem('theme')
    else localStorage.setItem('theme',state.dark?'dark':'light')
  } catch {}
  document.documentElement.classList.toggle('dark',state.dark)
}
function updateTheme(mode){
  setTheme(mode)
  document.body.classList.toggle('dark',state.dark)
  paintFrame($('#reader')?.contentDocument)
  document.querySelectorAll('[data-do=theme]').forEach(b=>b.setAttribute('aria-label',state.dark?'Mode terang':'Mode gelap'))
  const group=$('.theme-options')
  if(group){
    group.style.setProperty('--idx',modes.indexOf(mode))
    for(const b of group.children)b.setAttribute('aria-pressed',b.dataset.do===mode)
  }
}
systemTheme.addEventListener('change',()=>{if(themePreference()==='system')updateTheme('system')})
function themeOptions(){
  const labels=['Malam','Siang','Ikuti perangkat']
  const shapes=['<path d="M20 14a9 9 0 0 1-10-11 9 9 0 0 0 10 11Z"/>','<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>','<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>']
  const pref=themePreference()
  return '<div class="theme-options" role="group" aria-label="Tema" style="--idx:'+modes.indexOf(pref)+'">'+modes.map((id,i)=>'<button data-do="'+id+'" title="'+labels[i]+'" aria-label="'+labels[i]+'" aria-pressed="'+(pref===id)+'"><svg aria-hidden="true" viewBox="0 0 24 24">'+shapes[i]+'</svg></button>').join('')+'</div>'
}
function paintFrame(d){
  if(!d)return
  const root=d.documentElement
  root.classList.add('rb-module')
  root.dataset.theme=state.dark?'dark':'light'
  root.style.colorScheme=root.dataset.theme
  root.classList.toggle('dark',state.dark)
}
function prepareModule(doc,i){
  doc.documentElement.dataset.studyTool=String(i)
  if(i===1){
    const picker=doc.querySelector('[data-osce-semester-picker]')
    if(!picker || doc.location.hash || doc.location.search)return
    const osce=picker.closest('[data-study-osce]')
    osce.classList.add('choosing')
    picker.open=true
    const showModules=()=>{
      osce.classList.remove('choosing')
      picker.open=false
    }
    picker.addEventListener('click',e=>{
      if(e.target.closest('button:not(:disabled)')){
        showModules()
        picker.querySelector('summary').focus({preventScroll:true})
      }
    })
    picker.addEventListener('toggle',()=>{
      if(!picker.open && osce.classList.contains('choosing'))picker.open=true
    })
    doc.getElementById('openAnamnesisBtn')?.addEventListener('click',showModules)
  }
  if(i===4){
    const overview=doc.querySelector('.exam-overview')
    const bars=doc.querySelectorAll('.exam-departments progress')
    if(!overview || bars.length<3 || overview.querySelector('.exam-stats'))return
    const total=bars[0].max
    const major=Array.from(bars).slice(0,3).reduce((n,b)=>n+b.value,0)
    const stats=doc.createElement('dl')
    stats.className='exam-stats'
    for(const [label,value] of [['Soal CBT',total],['Kulit, Mata, THT',major],['Porsi utama',Math.round(100*major/total)+'%']]){
      const group=doc.createElement('div')
      const dt=doc.createElement('dt'),dd=doc.createElement('dd')
      dt.textContent=label
      dd.textContent=value
      group.append(dt,dd)
      stats.append(group)
    }
    overview.replaceChildren(stats)
  }
}
function moduleNav(i){
  const items=[[0,'Jadwal lengkap'],[10,'Arsip kelas'],[9,'Katalog Kuliah'],[11,'Sumber Belajar']]
  if(!items.some(([id])=>id===i))return ''
  return '<nav class="schedule-nav" aria-label="Materi blok">'+items.map(([id,name])=>
    '<button data-do="feature'+id+'" '+(id===i?'aria-current="page" disabled':'')+'>'+name+'</button>'
  ).join('')+'</nav>'
}
function toolView(i){
  const title=features[i]?.[0]||['Katalog Kuliah','Arsip Kelas','Sumber Belajar'][i-9]
  return '<div class="bar row">'+link('‹ Fitur belajar','features')+'<strong>'+title+'</strong><span class="desktop">'+theme()+'</span></div>'+moduleNav(i)+'<iframe title="'+title+'" id="reader" allow="microphone '+(i===2?"\'self\'":"\'none\'")+'"></iframe>'
}
function mount(i){
  const frame=$('#reader')
  const path=paths[i]
  const section=path.startsWith('#')
  const prefix=i===0 || i===9 ? blockPaths[state.block] : ''
  const url=base+prefix+(section?'?tampilan=blok':'')+path
  frame.onload=()=>{
    const doc=frame.contentDocument
    if(!doc || doc.URL==='about:blank')return
    paintFrame(doc)
    prepareModule(doc,i)
    const notes=doc.querySelector('#releaseNotes[open]')
    if(notes)notes.scrollTop=0
    const style=doc.createElement('link')
    style.rel='stylesheet'
    style.href='/study-module.css'
    doc.head.append(style)
    doc.querySelector('[data-study-update][open]')?.close()
    if(section && doc.location.hash===path){
      const node=doc.getElementById(path.slice(1))
      if(node){
        for(let a=node;a && a!==doc.body;a=a.parentElement){
          a.dataset.panelRoot=''
          for(const other of a.parentElement.children){
            if(other!==a && !other.matches('dialog,svg,script')) other.dataset.isolated=''
          }
        }
        node.hidden=false
        // Linked lectures and references can live outside the isolated panel.
        frame.contentWindow.addEventListener('hashchange', () => {
          doc.querySelectorAll('[data-panel-root]').forEach(el => delete el.dataset.panelRoot)
          doc.querySelectorAll('[data-isolated]').forEach(el => delete el.dataset.isolated)
          doc.getElementById(doc.location.hash.slice(1))?.scrollIntoView()
        }, {once:true})
        const details=node.matches('details')?node:node.querySelector('details')
        if(details) details.open=true
        style.onload=()=>frame.contentWindow.scrollTo(0,0)
      }
    }
    doc.addEventListener('click',event=>{
      const a=event.target.closest('a[href]')
      if(!a || event.defaultPrevented || a.target || event.ctrlKey || event.metaKey || a.hasAttribute('download'))return
      const u=new URL(a.href)
      if(u.origin!==location.origin){a.target='_blank';a.rel='noopener';return}
      if(u.pathname===base && !u.hash && !u.search){event.preventDefault();go('features');return}
      const index=paths.findIndex(path=>base+path===u.pathname+u.hash)
      if(index>=0 && !u.search && u.pathname!==doc.location.pathname){event.preventDefault();go('feature'+index)}
    })
  }
  frame.src=url
}

document.body.innerHTML=`<div id="status" role="status"></div><svg style="display:none" xmlns="http://www.w3.org/2000/svg"><symbol id="home" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 12l-2 0l9 -9l9 9l-2 0" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7" />
      <path d="M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6" />
    </g>
  </symbol>
  <symbol id="checklist" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3.5 5.5l1.5 1.5l2.5 -2.5" />
      <path d="M3.5 11.5l1.5 1.5l2.5 -2.5" />
      <path d="M3.5 17.5l1.5 1.5l2.5 -2.5" />
      <path d="M11 6l9 0" />
      <path d="M11 12l9 0" />
      <path d="M11 18l9 0" />
    </g>
  </symbol>
  <symbol id="lock" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 13a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v6a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-6" />
      <path d="M11 16a1 1 0 1 0 2 0a1 1 0 0 0 -2 0" />
      <path d="M8 11v-4a4 4 0 1 1 8 0v4" />
    </g>
  </symbol>
  <symbol id="file-text" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M14 3v4a1 1 0 0 0 1 1h4" />
      <path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2" />
      <path d="M9 9l1 0" />
      <path d="M9 13l6 0" />
      <path d="M9 17l6 0" />
    </g>
  </symbol>
  <symbol id="folder" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2" />
    </g>
  </symbol>
  <symbol id="target" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
      <path d="M7 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0" />
      <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
    </g>
  </symbol>
  <symbol id="book-open" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0" />
      <path d="M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0" />
      <path d="M3 6l0 13" />
      <path d="M12 6l0 13" />
      <path d="M21 6l0 13" />
    </g>
  </symbol>
  <symbol id="link" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 15l6 -6" />
      <path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464" />
      <path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463" />
    </g>
  </symbol>
  <symbol id="settings" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
      <path d="M4 6l8 0" />
      <path d="M16 6l4 0" />
      <path d="M6 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
      <path d="M4 12l2 0" />
      <path d="M10 12l10 0" />
      <path d="M15 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
      <path d="M4 18l11 0" />
      <path d="M19 18l1 0" />
    </g>
  </symbol>
  <symbol id="plus" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 5l0 14" />
      <path d="M5 12l14 0" />
    </g>
  </symbol>
  <symbol id="more-horizontal" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
      <path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
      <path d="M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
    </g>
  </symbol>
  <symbol id="external-link" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6" />
      <path d="M11 13l9 -9" />
      <path d="M15 4h5v5" />
    </g>
  </symbol>
  <symbol id="pencil" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4" />
      <path d="M13.5 6.5l4 4" />
    </g>
  </symbol>
  <symbol id="trash" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 7l16 0" />
      <path d="M10 11l0 6" />
      <path d="M14 11l0 6" />
      <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
      <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
    </g>
  </symbol>
  <symbol id="check" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 12l5 5l10 -10" />
    </g>
  </symbol>
  <symbol id="chevron-right" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 6l6 6l-6 6" />
    </g>
  </symbol>
  <symbol id="calendar-day" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12" />
      <path d="M16 3v4" />
      <path d="M8 3v4" />
      <path d="M4 11h16" />
    </g>
  </symbol>
  <symbol id="sidebar-toggle" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12" />
      <path d="M9 4v16" />
      <path d="M15 10l-2 2l2 2" />
    </g>
  </symbol>
  <symbol id="x" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M18 6l-12 12" />
      <path d="M6 6l12 12" />
    </g>
  </symbol>
  <symbol id="stethoscope" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6 4h-1a2 2 0 0 0 -2 2v3.5a5.5 5.5 0 0 0 11 0v-3.5a2 2 0 0 0 -2 -2h-1" />
      <path d="M8 15a6 6 0 1 0 12 0v-3M11 3v2M6 3v2M18 10a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
    </g>
  </symbol>
  <symbol id="database" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 6a8 3 0 1 0 16 0a8 3 0 1 0 -16 0M4 6v6a8 3 0 0 0 16 0v-6M4 12v6a8 3 0 0 0 16 0v-6" />
    </g>
  </symbol>
  <symbol id="coffee" viewBox="0 0 24 24">
    <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 14c.83 .642 2.077 1.017 3.5 1c1.423 .017 2.67 -.358 3.5 -1c.83 -.642 2.077 -1.017 3.5 -1c1.423 -.017 2.67 .358 3.5 1" />
      <path d="M8 3a2.4 2.4 0 0 0 -1 2a2.4 2.4 0 0 0 1 2M12 3a2.4 2.4 0 0 0 -1 2a2.4 2.4 0 0 0 1 2" />
      <path d="M3 10h14v5a6 6 0 0 1 -6 6h-2a6 6 0 0 1 -6 -6v-5M16.746 16.726a3 3 0 1 0 .252 -5.555" />
    </g>
  </symbol><symbol id="book" viewBox="0 0 24 24">
  <path d="M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0" />
  <path d="M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0" />
  <path d="M3 6l0 13" />
  <path d="M12 6l0 13" />
  <path d="M21 6l0 13" />
</symbol>

<symbol id="feather" viewBox="0 0 24 24">
  <path d="M4 20l10 -10m0 -5v5h5m-9 -1v5h5m-9 -1v5h5m-5 -5l4 -4l4 -4" />
  <path d="M19 10c.638 -.636 1 -1.515 1 -2.486a3.515 3.515 0 0 0 -3.517 -3.514c-.97 0 -1.847 .367 -2.483 1m-3 13l4 -4l4 -4" />
</symbol>

<symbol id="shopping-bag" viewBox="0 0 24 24">
  <path d="M6.331 8h11.339a2 2 0 0 1 1.977 2.304l-1.255 8.152a3 3 0 0 1 -2.966 2.544h-6.852a3 3 0 0 1 -2.965 -2.544l-1.255 -8.152a2 2 0 0 1 1.977 -2.304" />
  <path d="M9 11v-5a3 3 0 0 1 6 0v5" />
</symbol>

<symbol id="user" viewBox="0 0 24 24">
  <path d="M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0" />
  <path d="M6 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2" />
</symbol></svg><div id="app"></div><dialog id="modal"></dialog>`
const $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal')
const features=[["Jadwal Kuliah","Waktu, lokasi, dan dosen","calendar-day"],["Belajar OSCE","Modul dan daftar tilik","stethoscope"],["OSCE Live","Anamnesis dengan suara","user"],["Simulasi Station OSCE","Rotasi stasiun dengan timer","checklist"],["Prioritas Ujian","Bobot soal per topik","target"],["Resep Penyakit","Obat dan dosis per penyakit","file-text"],["Generator Resep","Susun dan cetak resep latihan","pencil"],["Latihan Soal / CBT","Soal latihan dan simulasi ujian","book"],["Database SKDI","Tingkat kompetensi penyakit","database"]]
const paths=['jadwal-lengkap/','belajar-osce/','osce-live/','simulasi-station-osce/','#prioritas-ujian','resep/','generator-resep/','latihan-soal/','skdi/','#kuliah','#arsip-kelas','#sumber-belajar']
const blocks=['Keluhan Sensoris dan Integumentum','Keluhan Muskuloskeletal','Keluhan Neuropsikiatri','Metodologi Riset II']
let state
let route='landing', simulation=false, signed=false, draft

const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const btn=(name,id,sec=false)=>'<button class="btn '+(sec?'':'primary')+'" data-do="'+id+'">'+name+'</button>'
const link=(name,id)=>'<button class="link" data-do="'+id+'">'+name+'</button>'
const brand='<button class="brand logo" aria-label="Ruang Belajar" data-do="landing"><img alt="" src="/signum/main.svg"><span>Ruang Belajar<small>Learn, Write, Explore</small></span></button>'
const theme=()=>'<button class="square" data-do="theme" aria-label="'+(state.dark?'Mode terang':'Mode gelap')+'"><svg class="moon" viewBox="0 0 24 24"><path d="M20.5 14.5A9 9 0 0 1 9.5 3.4a9 9 0 1 0 11 11.1Z"/></svg><svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg></button>'
const fold='<button class="fold" data-do="toggle" aria-controls="side"><svg viewBox="0 0 24 24"><rect x="2.5" y="3.5" width="19" height="17" rx="3"/><path d="M9 4v16m7-11-3 3 3 3"/></svg></button>'
const narrow=matchMedia('(max-width:900px)'),tip=document.createElement('div')
tip.id='hintBar';tip.setAttribute('aria-hidden','true');document.body.append(tip)
function syncNav(){
 const open=narrow.matches?document.body.classList.contains('open'):!state.slim
 document.querySelectorAll('.fold').forEach(b=>{b.setAttribute('aria-expanded',open);b.setAttribute('aria-label',open?'Perkecil sidebar':'Perluas sidebar')})
 if($('#side')){$('#side').inert=narrow.matches&&!open;$('main').inert=narrow.matches&&open;$('.mobile').inert=narrow.matches&&open}
 tip.classList.remove('show')
}
function drawer(on){document.body.classList.toggle('open',on);syncNav();$(on?'aside .fold':'.mobile .fold')?.focus({preventScroll:true})}
narrow.addEventListener('change',()=>{document.body.classList.remove('open');syncNav()})
function describe(b){
 if(narrow.matches||!b||!b.isConnected)return
 const box=b.getBoundingClientRect()
 tip.textContent=b.getAttribute('aria-label');tip.style.top=(box.top+box.height/2)+'px';tip.style.left=(box.right+10)+'px';tip.classList.add('show')
}
document.addEventListener('pointerover',e=>{const b=e.target.closest('.fold');if(b)describe(b);else tip.classList.remove('show')})
document.addEventListener('pointerout',e=>{if(!e.relatedTarget?.closest?.('.fold'))tip.classList.remove('show')})
document.addEventListener('focusin',e=>{if(e.target.matches('.fold:focus-visible'))describe(e.target);else tip.classList.remove('show')})
document.addEventListener('transitionend',e=>{if(e.target.id==='side'&&e.propertyName==='width'){const b=$('aside .fold');if(b.matches(':hover,:focus-visible'))describe(b);else tip.classList.remove('show')}})

const meter=n=>'<div class="meter"><i style="width:'+n*10+'%"></i></div>'
function grid(extra=false){return '<div class="grid">'+(extra?[['Katalog Kuliah','Topik dan dosen','book'],['Arsip Kelas','Riwayat jadwal','calendar-day'],['Sumber Belajar','Referensi blok','link']]:features).map(([s,d,i],j)=>'<button class="card" data-do="feature'+(extra?9+j:j)+'">'+icon(i)+'<span>'+s+'<small>'+d+'</small></span>'+icon('chevron-right')+'</button>').join('')+'</div>'}
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let paused=reduce.matches, stopPreview=()=>{}, editing=false
function preview(){
return `<section class="why" aria-label="Demo fitur belajar">
<div><h2>Kenapa kamu harus menggunakan Ruang Belajar?</h2>
<div class="copy3"><div class="first"><h3>Materi dan kasus dalam satu tempat</h3><p>Pilih blok, buka daftar skenario, lalu mulai latihan. Kamu bisa membandingkan kasus tanpa harus mencari bahan lagi di banyak tab.</p></div>
<div class="second"><h3>Latihan ngobrol dengan pasien AI</h3><p>Ajukan pertanyaan dengan suaramu sendiri. Pasien AI menjawab sesuai skenario. Setelah sesi, cek pertanyaan yang masih terlewat.</p></div></div>
<div class="democtrl"><button class="dot" aria-label="Demo anamnesis"></button><button class="dot" aria-label="Demo OSCE Live"></button><button class="pause"></button></div></div>
<div class="preview3"><div class="row"><h3>Ruang Belajar</h3><small>Demo</small></div><div class="slides">
<div class="slide selected"><div class="row"><h4>Fitur belajar</h4></div>${[1,2,3].map(i=>'<button class="demoitem" data-do="feature'+i+'">'+features[i][0]+'<span>›</span></button>').join('')}</div>
<div class="slide"><div class="row"><h4>Skenario anamnesis</h4><span class="meta">60 kasus</span></div>${['KMS · Muskuloskeletal','KSI · Kulit, Mata dan THT','KNP · Neuropsikiatri'].map((s,i)=>'<button class="demoitem" data-do="case'+i+'">'+s+'<b>'+[25,14,21][i]+'</b></button>').join('')}</div>
<div class="slide"><div class="row"><h4>OSCE Live</h4></div><button class="demoitem" data-do="feature2">Ny. Sri Wahyuni <b>08:00</b></button><div class="demoitem">Selamat pagi, Dokter.</div><div class="demoitem">Sejak kapan Ibu kesemutan?</div></div></div>
<div class="cursor3" aria-hidden="true"><svg viewBox="0 0 30 34"><path d="M3 2L26 19L16 20L21 29L16 32L11 22L4 29Z"/></svg></div></div></section>`}
function startPreview(){
const root=$('.why'),slides=[...root.querySelectorAll('.slide')],dots=[...root.querySelectorAll('.dot')],pause=$('.pause'),area=$('.preview3'),pointer=$('.cursor3')
let step=0,visible=false,timer,holding=false
function queue(){clearTimeout(timer);if(visible&&!paused&&!document.hidden&&!holding)timer=setTimeout(()=>show((step+1)%8),[1100,770,460,3200][step%4])}
function show(n){
step=n
const live=n>=4,j=n%4,active=j===3?(live?2:1):0
root.classList.toggle('live',live);root.classList.toggle('press',j===2)
$('.first').setAttribute('aria-hidden',live);$('.second').setAttribute('aria-hidden',!live)
dots.forEach((a,i)=>a.setAttribute('aria-pressed',!!i===live))
slides.forEach((a,i)=>{a.classList.toggle('selected',i===active);a.inert=i!==active})
root.querySelectorAll('.pick').forEach(e=>e.classList.remove('pick'))
const target=slides[active].querySelectorAll('.demoitem')[active?0:+live];target.classList.add('pick')
pointer.style.transform=j===1||j===2?'translate(-38px,'+(target.offsetTop+target.offsetHeight/2-pointer.offsetTop)+'px) scale('+(j===2?.83:1)+')':'none'
pause.setAttribute('aria-label',paused?'Putar demo':'Jeda demo');pause.title=pause.getAttribute('aria-label');pause.textContent=paused?'▶':'Ⅱ'
queue()}
const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;queue()},{threshold:.12});io.observe(area)
pause.onclick=()=>{paused=!paused;show(step)}
dots.forEach((b,i)=>b.onclick=()=>show(i*4+3))
area.onfocusin=()=>{holding=true;queue()};area.onfocusout=()=>{holding=false;queue()}
const motion=()=>{paused=reduce.matches;show(paused?3:0)}
document.addEventListener('visibilitychange',queue);reduce.addEventListener('change',motion)
show(paused?3:0)
stopPreview=()=>{clearTimeout(timer);visible=false;io.disconnect();document.removeEventListener('visibilitychange',queue);reduce.removeEventListener('change',motion)}
}
function syncSection(){
const nav=$('.sticky');if(!nav)return
let active=''
for(const a of nav.querySelectorAll('a'))if($(a.hash).getBoundingClientRect().top<=nav.offsetHeight+45)active=a.hash
nav.querySelectorAll('a').forEach(a=>{if(a.hash===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})
}
let ticking=false
function schedule(){if(route!=='landing'||ticking)return;ticking=true;requestAnimationFrame(()=>{ticking=false;syncSection()})}
window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule)
document.addEventListener('click',e=>{const a=e.target.closest('.sticky a');if(!a)return;e.preventDefault();$(a.hash).scrollIntoView({behavior:reduce.matches?'instant':'smooth'})})
function support(){return `<div class="shell"><section class="support" aria-label="Traktir kopi"><h2>Traktir kopi</h2><p>Bantu kami memperbarui jadwal, latihan soal, dan materi OSCE.</p>${btn('Traktir kopi via QRIS','qris')}<small>Dukungan bersifat sukarela.</small></section></div>
<footer><div class="shell"><div class="row">${brand}<div id="visitors"></div></div>
<div class="row legal"><small>© 2026 Ruang Belajar</small><div class="flex"><button data-do="privacy">Kebijakan Privasi</button><button data-do="terms">Ketentuan Penggunaan</button></div></div></div></footer>`}
const sample={username:'',uni:'',role:'Mahasiswa',semester:1}
const person=()=>state.profile||sample
const uname=()=>signed ? esc(person().username || 'Akun') : 'Tamu'
function greeting(hour=new Date().getHours()){return 'Selamat '+(hour>=4&&hour<11?'pagi':hour>=11&&hour<18?'siang':'malam')}
setInterval(()=>{const n=$('#greet');if(n)n.textContent=greeting()},30000)
function profile(){
const u=person()
return `<div role="main" class="profile3"><form id="profileForm" class="panel stack"><div class="row">${brand}${theme()}</div><div><h1>Lengkapi profilmu</h1><p>Profil dan rekap nilai tersinkron lewat akun Google yang sama untuk akun Google kamu.</p></div>
<label>Username<input required name="username" minlength="3" maxlength="24" pattern="[a-zA-Z0-9_.]{3,24}" title="3–24 huruf, angka, titik atau garis bawah" value="${esc(u.username)}"></label>
<label>Asal universitas<input required name="uni" maxlength="95" value="${esc(u.uni)}"></label>
<fieldset><legend>Status pendidikan</legend>${['Mahasiswa','Koas','Dokter'].map(s=>'<label><input type="radio" name="role" value="'+s+'" '+(u.role===s?'checked':'')+'><span class="btn">'+s+'</span></label>').join('')}</fieldset>
<label>Semester saat ini<select name="semester">${Array.from({length:8},(_,i)=>'<option value="'+(i+1)+'" '+(u.semester===i+1?'selected':'')+'>Semester '+(i+1)+'</option>').join('')}</select></label>
<button class="btn primary">Simpan dan lanjutkan</button><button type="button" data-do="${editing?'account':'logout'}">Kembali</button></form></div>`}
document.addEventListener('change',e=>{if(e.target.name==='role')roleUI()})
document.addEventListener('submit',e=>{
if(e.target.id!=='profileForm')return;e.preventDefault()
const f=e.target.elements
if(!f.uni.value.trim()){f.uni.value='';f.uni.reportValidity();return}
state.profile={username:f.username.value,uni:f.uni.value.trim(),role:f.role.value,semester:f.role.value==='Mahasiswa'?+f.semester.value:null};save()
go(editing?'account':'home')
})

function head3(home){
return `<div class="dashhead"><div><h1>${home?'<span id="greet">'+greeting()+'</span>, '+uname():'Fitur belajar'}</h1><p>${signed?person().role+(person().role==='Mahasiswa'?'　/　Semester '+person().semester:''):'Tamu · Progres di perangkat ini'}</p></div><button class="picker" data-do="block" aria-haspopup="dialog"><span><small>Blok aktif</small>${blocks[state.block]}</span>${icon('chevron-right')}</button><span class="desktop">${theme()}</span></div>`}
function choose(){popup('Pilih blok','<div class="choices">'+blocks.map((s,i)=>'<button aria-pressed="'+(i===state.block)+'" data-do="block'+i+'">'+s+'<small>'+(i===state.block?'Aktif · ':'')+['KSI','KMS','KNP','MP II'][i]+'</small></button>').join('')+'<button disabled>Blok berikutnya<small>Segera hadir</small></button></div>')}

function landing(){return `<header class="sticky"><nav class="row top shell">${brand}<div class="flex"><div class="flex links"><a href="#fitur">Fitur</a><a href="#harga">Harga</a><a href="#faq">FAQ</a>${signed?btn('Dashboard','home'):btn('Masuk','login')}</div>${theme()}</div></nav></header><main class="landing"><div class="shell">
<section class="hero sky"><div class="meta">Untuk mahasiswa kedokteran</div><h1>Latihan OSCE sebelum <br>masuk ruang ujian</h1><p>Coba anamnesis dengan pasien simulasi, cek langkah yang terlewat, lalu ulangi bagian yang masih sulit.</p><div class="flex">${signed?btn('Buka dashboard','home'):btn('Coba sebagai tamu','guest')+btn('Daftar gratis','signup',true)}</div></section>
<div class="inner"><section id="fitur"><h2>Fitur belajar</h2>${grid()}<a class="materi" href="?tampilan=blok">Jadwal, katalog, dan materi blok</a></section>
${preview()}<section id="harga" class="price"><div class="meta">Harga</div><h2>Semua fitur gratis</h2><b>Rp0</b><p>Akses sembilan fitur belajar tanpa kartu pembayaran.</p></section><section class="faq" id="faq"><div class="meta">FAQ</div><h2>Yang sering ditanyakan</h2>${[
['Harus punya akun untuk mulai?','Tidak. Pilih “Coba sebagai tamu” untuk langsung membuka fitur belajar.'],
['Bagaimana cara masuk atau daftar?','Pilih Masuk atau Daftar, lalu gunakan akun Google yang sama dengan Latihan Soal.'],
['Apakah ada fitur berbayar?','Semua fitur gratis. Belum ada paket berlangganan.'],
['Bisa dipakai di HP dan laptop?','Bisa. Di HP, ketuk ikon di kiri atas untuk membuka menu. Di laptop, kamu bisa meringkas sidebar.'],
['Di mana progres saya disimpan?','Saat masuk, progres CBT mengikuti akun Latihan Soal. Profil dan rekap nilai bisa dibuka di perangkat lain dengan akun Google yang sama. Data tamu tetap di browser ini.']
].map(([q,a])=>'<details name="faq"><summary>'+q+'</summary><p>'+a+'</p></details>').join('')}</section></div></div>
<section class="cta"><h2>Siap latihan satu kasus?</h2><p>Mulai dari anamnesis, lalu cek pertanyaan yang terlewat.</p>${btn('Coba Belajar OSCE','feature1')}</section></main>
${support()}`}
function auth(){const reg=route==='signup';return `<div role="main" class="auth"><div class="sky">${brand}<h1>${reg?'Mulai latihan pertamamu':'Lanjut dari langkah terakhir'}</h1><article class="panel"><div class="meta">Contoh progres OSCE</div><h3>Pemeriksaan telinga</h3>${meter(6)}<p>6 dari 10 langkah selesai</p></article></div><div class="stack"><div class="row">${link('‹ Kembali ke beranda','landing')}${theme()}</div><div class="panel stack"><div class="tabs"><button data-do="login" class="${reg?'':'active'}">Masuk</button><button data-do="signup" class="${reg?'active':''}">Daftar</button></div><h2>${reg?'Buat akun gratis':'Masuk ke Ruang Belajar'}</h2>${btn((reg?'Daftar':'Masuk')+' dengan Google','google',true)}
<small>Gunakan akun Google yang sama dengan Latihan Soal. Profil dan rekap nilai tersinkron lewat akun Google yang sama.</small>${link('Lanjut sebagai tamu','guest')}</div></div></div>`}
const navs=[['home','Dashboard','home'],['features','Fitur belajar','book-open'],['grade','Rekap nilai','file-text'],['rank','Peringkat','target']]
function shell(content){return `<header class="mobile row">${fold}${brand}${/^feature\d+$/.test(route)?link('‹ Fitur','features'):''}${theme()}</header><div class="shade" data-do="toggle"></div>
<aside id="side"><div class="row">${brand}${fold}</div>${(signed?navs:[["landing","Beranda","home"],navs[1]]).map(([id,s,i])=>`<button class="${id===route||id==='features'&&(route.startsWith('feature')||route==='guest')?'active':''}" title="${s}" data-do="${id}">${icon(i)}<span>${s}</span></button>`).join('')}${!signed?'<button class="user" data-do="login"><b>T</b><span>Tamu<small>Masuk atau daftar</small></span></button>':'<button class="user" title="Profil" data-do="account"><b>'+uname()[0].toUpperCase()+'</b><span>'+uname()+'<small>Akun gratis</small></span></button>'}</aside>
<main><div class="content">${content}</div></main>`}
function dashboard(){return `${head3(true)}<section class="sky dashboard"><div class="meta">Belajar OSCE</div><h2>Latihan anamnesis</h2><p>Pilih skenario dan periksa kembali pertanyaan yang terlewat.</p>${btn('Pilih skenario','feature1')}</section><h2 class="sep">Fitur belajar</h2>${grid()}<h2 class="sep">Materi blok</h2>${grid(true)}${materialLink()}`}
function catalogue(){return `${head3(false)}${grid()}<h2 class="sep">Materi blok</h2>${grid(true)}${materialLink()}`}
function materialLink(){return `<a class="materi" href="/ruang-belajar/${blockPaths[state.block]}?tampilan=blok">Semua materi blok dan tutorial</a>`}
function content(){if(route.startsWith('feature')&&route!=='features')return toolView(+route.slice(7));if(route==='guest')return catalogue();
switch(route){
case 'home':return dashboard()
case 'features':return catalogue()
case 'grade':return grades()
case 'account':return `<div class="stack"><h1>Pengaturan akun</h1><div class="panel row"><div><small>Akun Google</small><h3 class="wrap3">@${esc(person().username)}</h3><p class="wrap3">${esc(person().uni)}</p><p>${person().role}${person().role==='Mahasiswa'?' · Semester '+person().semester:''}</p>${link("Edit profil","editProfile")}</div>${btn('Keluar','logout',true)}</div><h3>Tampilan</h3>${themeOptions()}<h3>Progres belajar</h3><p>Profil dan rekap nilai tersimpan di akun Ruang Belajar.</p>${link('Kembali ke Dashboard','home')}</div>`
case 'rank':return '<div class="sky stack"><h1>Peringkat</h1><p>Peringkat belum tersedia. Kamu tetap bisa melihat hasil latihanmu di Dashboard.</p><div>'+btn('Buka Dashboard','home')+'</div></div>'
}}
function switchAuth(id){
 if(id===route)return
 const box=$('.auth .panel.stack')
 const next=document.createElement('template')
 route=id
 next.innerHTML=auth()
 const form=next.content.querySelector('.panel.stack')
 const tabs=box.querySelector('.tabs')
 const oldHeight=box.offsetHeight
 box.animate([{transform:'translateX('+(id==='signup'?-10:10)+'px)'},{transform:'translateX(0)'}],{duration:300,easing:'ease-out'})
 for(const b of tabs.children)b.classList.toggle('active',b.dataset.do===id)
 const before=box.querySelectorAll(':scope > :not(.tabs)')
 const hide=Array.from(before,n=>n.animate([{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(8px)'}],{duration:115,fill:'forwards'}))
 Promise.allSettled(hide.map(a=>a.finished)).then(()=>{
  if(route!==id||!box.isConnected||box.dataset.move!==version)return
  const fields=Array.from(form.children).slice(1)
  box.replaceChildren(tabs,...fields)
  const height=box.offsetHeight
  box.animate([{height:oldHeight+'px',overflow:'hidden'},{height:height+'px',overflow:'hidden'}],{duration:240,easing:'ease-out'})
  for(const n of fields)n.animate([{opacity:0,transform:'translateY(-10px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'ease-out'})
  $('.auth h1').textContent=next.content.querySelector('h1').textContent
 })
 const version=box.dataset.move=String((Number(box.dataset.move)||0)+1)
}
function roleUI(){
 const form=$('#profileForm');if(!form)return
 const field=form.elements.semester,hide=form.elements.role.value!=='Mahasiswa'
 field.disabled=hide;field.closest('label').hidden=hide
}

function render(){stopPreview();stopPreview=()=>{};
document.body.className=(state.dark?'dark ':'')+(state.slim?'slim':'')
app.innerHTML=route==='profile'?profile():route==='landing'?landing():['login','signup'].includes(route)?auth():shell(content())
if(route==='landing'){if(visitors){visitors.classList.add('stats');$('#visitors').append(visitors)}startPreview();schedule()}roleUI();syncNav();if($('#reader'))mount(+route.slice(7));if(route==='grade')update()
}
function go(id){if(location.hash)history.replaceState(null,'',location.href.split('#')[0]);if(signed&&!state.profile && id!=='profile')id='profile';modal.close();route=id;simulation=false;render();window.scrollTo(0,0)}
function popup(title,body){modal.innerHTML='<div class="row"><h3>'+title+'</h3><button data-do="close" aria-label="Tutup">'+icon('x')+'</button></div><div class="stack" style="margin-top:18px">'+body+'</div>';if(!modal.open)modal.showModal()}
function current(){
return state.grades[state.block]??={rows:[['Tutorial',30,''],['OSCE',20,''],['Ujian blok',50,'']],scale:[['A',85],['A−',80],['B+',75],['B',70],['B−',65],['C',60],['D',50],['E',0]],target:85}
}
function calc(d){
const {rows,scale}=d
const weight=rows.reduce((a,r)=>a+Number(r[1]),0)
const invalid=x=>x===''||!Number.isFinite(+x)||+x<0||+x>100
const err=summary=>({summary,weight})
if(rows.some(r=>!r[0].trim()||invalid(r[1])))return err('Lengkapi nama dan bobot 0–100%.')
if(Math.abs(weight-100)>0.00001)return err('Total bobot harus 100%.')
if(scale.some((r,i)=>!r[0].trim()||invalid(r[1])||(i>0&&+r[1]>=+scale[i-1][1]))||+scale.at(-1)[1]!==0||new Set(scale.map(r=>r[0].trim().toUpperCase())).size!==scale.length)return err('Gunakan huruf unik dan batas menurun hingga 0.')
const last=rows.at(-1),before=rows.slice(0,-1)
if(before.some(r=>invalid(r[2])))return err('Lengkapi nilai 0–100 sebelum komponen terakhir.')
const subtotal=before.reduce((a,r)=>a+r[1]*r[2]/100,0)
const target=scale.find(r=>+r[1]===+d.target)||scale[0]
const need=+last[1]?Math.max(0,Math.ceil((target[1]-subtotal)*10000/last[1]-1e-8)/100):null
const hint=need===null?'Bobot komponen terakhir nol.':need>100?'Target memerlukan nilai lebih dari 100.':'Untuk mencapai '+target[0]+', nilai minimum '+last[0]+' adalah '+need.toLocaleString('id-ID')+'.'
if(invalid(last[2]))return {weight,summary:'Nilai terakhir belum lengkap.',hint}
const total=subtotal+last[1]*last[2]/100
const letter=scale.find(r=>total+1e-10>=r[1])[0]
return {weight,summary:total.toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})+' · '+letter,hint,valid:true}
}
function data(){return simulation?draft:current()}
function input(group,i,k,v,label,num=true){return `<input aria-label="${label} ${i+1}" data-field="${group},${i},${k}" ${num?'type="number" min="0" max="100" step="any"':'maxlength="40"'} value="${esc(v)}">`}
function grades(){const d=data();return `<div class="row">${link('Ganti blok','block')}${theme()}</div><div class="row"><h1>${simulation?'Simulasi nilai':'Rekap nilai'}</h1>${btn(simulation?'Tutup simulasi':'Simulasikan nilai','sim',true)}</div><p>${blocks[state.block]} · ${simulation?'Nilai asli tetap tersimpan':'Skala contoh · Sesuaikan dengan aturan kampus'}</p>
<div class="grades"><section class="panel"><h2 class="grade-heading">Komponen penilaian</h2><div class="fields">${['Komponen','Bobot %','Nilai','Hasil'].map(s=>'<span class="meta">'+s+'</span>').join('')}</div>
${d.rows.map(([name,w,v],i)=>`<div class="fields">${input('rows',i,0,name,'Komponen',false)}${input('rows',i,1,w,'Bobot')}${input('rows',i,2,v,'Nilai')}<output id="r${i}"></output><button aria-label="Hapus komponen ${i+1}" data-do="del${i}">×</button></div>`).join('')}
<div class="row">${link('+ Tambah komponen','add')}<strong id="total"></strong></div></section>
<section class="panel stack result"><h2 class="grade-heading">Estimasi nilai akhir</h2><h2 id="value"></h2><label>Target nilai<select id="target"></select></label><p id="hint"></p>${btn(simulation?'Kembali ke nilai asli':'Coba simulasi','sim')}</section></div>
<section class="panel stack"><h2 class="grade-heading">Batas bawah nilai huruf</h2><div class="scale">${d.scale.map(([s,v],i)=>'<div>'+input('scale',i,0,s,'Huruf',false)+input('scale',i,1,v,'Batas')+'<button aria-label="Hapus huruf '+(i+1)+'" data-do="cut'+i+'">×</button></div>').join('')}</div><p>Urutkan dari tertinggi ke terendah. Gunakan skala kampusmu.</p><div class="row">${link('+ Tambah huruf','more')}${link('Pulihkan contoh','reset')}</div></section>`}
function update(){
const d=data(),r=calc(d)
$('#value').textContent=r.summary;$('#value').style.fontSize=r.valid?'44px':'21px'
$('#hint').textContent=r.hint||'';$('#total').textContent='Total '+Number(r.weight.toFixed(3))+'%'
$('#target').innerHTML=d.scale.map(([s,v])=>'<option value="'+esc(v)+'" '+(+v===+d.target?'selected':'')+'>'+esc(s)+' · '+esc(v)+'</option>').join('')
d.rows.forEach((row,i)=>$('#r'+i).textContent=row[2]===''?'—':(row[1]*row[2]/100).toFixed(2))
}
app.oninput=e=>{const t=e.target;if(t.id==='target')data().target=+t.value
else if(t.dataset.field){const [g,i,k]=t.dataset.field.split(',');data()[g][i][k]=t.value}else return
if(!simulation)save();update()}

document.addEventListener('click',async e=>{
const t=e.target.closest('[data-do]');if(!t)return
const id=t.dataset.do
if(id==='resolve'){resolveConflict();return}
if(id==='retrySync'){flush();return}
if(['login','signup'].includes(id)&&['login','signup'].includes(route)&&!reduce.matches){switchAuth(id);return}
if(['landing','login','signup','guest'].includes(id)){go(id);return}
if(navs.some(r=>r[0]===id)||id==='account'){go(id);return}
if(/^feature\d+$/.test(id)){go(id);return}
if(id==='close'){modal.close();return}
if(id==='editProfile'){editing=true;go('profile');return}
if(id==='qris'){popup('Traktir kopi','<img class="qris" src="'+'/study-support/qris-poster.webp'+'" alt="Poster QRIS dukungan Ruang Belajar">'+btn('Tutup','close'));return}
if(/^case[012]$/.test(id)){
 const code=['KMS','KSI','KNP'][Number(id.slice(-1))]
 go('feature1')
 const frame=$('#reader')
 frame.addEventListener('load',()=>{
 const doc=frame.contentDocument
 doc.getElementById('openAnamnesisBtn')?.click()
 let tries=0
 const wait=setInterval(()=>{let el=doc.querySelector('.an-tab[data-block="'+code+'"]');if(el||++tries>=40||!frame.isConnected){clearInterval(wait);el?.click()}},50)
 },{once:true});return}
if(id==='google'){
 if(t.disabled)return
 t.disabled=true
 const user=await session()
 if(!t.isConnected)return
 t.disabled=false
 if(user?.mode==='account'){refreshAccount();return}
 if(user?.mode==='guest'){location.assign(accountPath+'/login'+authReturn);return}
 popup('Login belum tersedia','<p>Coba lagi nanti atau buka materi sebagai tamu.</p>'+btn('Lanjut sebagai tamu','guest'))
 return
}

if(id==='logout'){
 if(pending){if(conflict)resolveConflict();else flush();return}
 popup('Keluar dari akun?', '<form method="post" action="'+accountPath+'/logout'+authReturn+'"><button type="submit" class="btn primary">Keluar</button></form>'+btn('Batal','close',true));return
}
if(id==='toggle'){if(narrow.matches){drawer(!document.body.classList.contains('open'));return}state.slim=!state.slim;save();document.body.classList.toggle('slim',state.slim);syncNav();return}
if(id==='privacy'||id==='terms'){popup(t.textContent,'<p>'+(id==='privacy'?'Login menggunakan akun Google Latihan Soal. Progres CBT mengikuti akun. Profil dan rekap nilai tersimpan di akun dan di browser ini. Jangan simpan data pasien asli.':'Materi ditujukan untuk belajar. Gunakan pedoman resmi untuk keputusan klinis dan periksa aturan kampus untuk penilaian.')+'</p>'+btn('Tutup','close'));return}
if(id==='block'){choose();return}
if(/^block\d/.test(id)){state.block=+id.slice(-1);modal.close();simulation=false}
if(id==='theme'||modes.includes(id)){
  updateTheme(id==='theme'?(state.dark?'light':'dark'):id)
  return
}
if(id==='sim'){draft=structuredClone(current());simulation=!simulation}
if(id==='add')data().rows.push(['Komponen baru',0,''])
if(id==='more')data().scale.splice(-1,0,['', ''])
if(id.startsWith('del')&&data().rows.length>1)data().rows.splice(+id.slice(3),1)
if(id.startsWith('cut')&&data().scale.length>1)data().scale.splice(+id.slice(3),1)
if(id==='reset'){popup('Pulihkan nilai contoh?',btn('Pulihkan','restore')+btn('Batal','close',true));return}
if(id==='restore'){modal.close();if(simulation){const old=current();delete state.grades[state.block];draft=current();state.grades[state.block]=old}else delete state.grades[state.block]}
save();render()
})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open&&document.body.classList.contains('open'))drawer(false)})
function start(){
  document.body.append(syncBar)
  const account = session()
  loadState(null)
  state.dark=themePreference()==='system'?systemTheme.matches:themePreference()==='dark'
  render()
  account.then(user=>{
    if(user?.mode!=='account')return
    loadState(user)
    if(!signed)return
    if(!state.profile) go('profile')
    else if(['landing','signup','login','guest'].includes(route))go('home')
    else if(!$('#reader'))render()
    else {
      const old=$('#side')
      const temp=document.createElement('template')
      temp.innerHTML=shell('')
      old.replaceWith(temp.content.querySelector('#side'))
      syncNav()
    }
  })
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  window.addEventListener('focus',async()=>{
    if(!signed || document.hidden)return
    const next=await session()
    if(!next)return
    if(next.mode!=='account'||key!=='study-v3:'+next.accountRef){refreshAccount();return}
    if(next.revision>revision && !pending && !saving && !modal.open && !simulation && route!=='profile'){
      restoreDashboard(next,null)
      if(!$('#reader'))render()
    }
  })
  window.addEventListener('hashchange',()=>{if(location.hash && location.hash!=='#fitur' && location.hash!=='#harga' && location.hash!=='#faq')location.reload()})
}
start()
}
