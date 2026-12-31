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


// Personal entries only. Published lectures remain derived from the active block.
const plannerBar=syncBar.cloneNode(false)
plannerBar.classList.add('planner-status')

let planBase,planBusy=false,planDirty=false,planConflict=null,planTimer
const currentPlan=()=>({events:calendarItems,records:state.records})
const equalPlan=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function planStatus(text,action){
 clearTimeout(planTimer)
 plannerBar.hidden=!text
 plannerBar.textContent=text
 if(action){
   const button=document.createElement('button')
   button.textContent=action==='reviewPlan'?'Tinjau':'Coba lagi'
   button.dataset.do=action
   plannerBar.append(button)
 }
}
function planCache(){
 try{
   localStorage.setItem('planner:'+key,JSON.stringify({base:planBase,draft:planDirty?currentPlan():null}))
 }catch{ /* Keep the unsaved change in memory until the server confirms. */ }
}
function installPlan(plan){
 calendarItems=structuredClone(plan.events)
 state.records=structuredClone(plan.records)
}
function loadPlan(remote){
 let cached
 try{cached=JSON.parse(localStorage.getItem('planner:'+key))}catch{}
 planBase=cached?.base||{revision:0,events:[],records:[]}
 if(cached)installPlan(cached.draft||planBase)
 // On the first visit, merge the old per-account local lists once.
 mergePlan(remote||planBase)
}
function mergePlan(remote,choice){
 if(remote.revision<planBase.revision)return
 const merged={events:[],records:[]},conflicts=[]
 for(const field of ['events','records']){
   const id=field==='events'?x=>x.id:x=>x.sem+':'+x.code
   const index=list=>new Map(list.map(x=>[id(x),x]))
   const base=index(planBase[field]),local=index(currentPlan()[field]),cloud=index(remote[field])
   for(const k of new Set([...cloud.keys(),...local.keys()])){
     const before=base.get(k),mine=local.get(k),theirs=cloud.get(k)
     let row=theirs
     if(!equalPlan(mine,before)&&!equalPlan(mine,theirs)){
       if(equalPlan(theirs,before)||choice==='local')row=mine
       else if(!choice)conflicts.push((mine||theirs).title)
     }
     if(row)merged[field].push(row)
   }
 }
 if(conflicts.length){
   planConflict={remote,conflicts}
   planDirty=true
   planCache()
   planStatus('Agenda atau nilai berubah di dua perangkat.','reviewPlan')
   return
 }
 planConflict=null
 planBase=remote
 installPlan(merged)
 planDirty=!equalPlan(merged.events,remote.events)||!equalPlan(merged.records,remote.records)
 planCache()
 if(planDirty)flushPlan()
 else planStatus('')
}
function reviewPlan(){
 if(!planConflict)return
 const {remote,conflicts}=planConflict
 popup('Pilih salinan untuk perubahan yang bertabrakan',
   '<p>'+conflicts.map(esc).join(', ')+'</p><p>Pilihan ini juga berlaku untuk penghapusan. Perubahan lain tetap digabung.</p>'+
   btn('Pakai akun','takeCloud')+btn('Pakai perangkat ini','takeDevice',true))
 for(const [id,choice] of [['takeCloud','cloud'],['takeDevice','local']]){
   modal.querySelector('[data-do='+id+']').onclick=e=>{
     e.stopPropagation()
     modal.close()
     mergePlan(remote,choice)
     if(!$('#reader'))render()
   }
 }
}
function savePlan(){
 planDirty=true
 planCache()
 flushPlan()
}
async function flushPlan(){
 if(!signed||!planDirty||planBusy||planConflict)return
 planBusy=true
 const sent=structuredClone(currentPlan())
 planStatus('Menyimpan kalender dan rapor…')
 let retry=false
 try{
   const body=JSON.stringify({...sent,revision:planBase.revision,accountRef:key.slice('study-v3:'.length)})
   const response=await fetch(accountPath+'?scope=planner',{method:'PUT',headers:{'Content-Type':'application/json'},
     body,keepalive:body.length<14000,signal:AbortSignal.timeout(12000)})
   const reply=await response.json()
   if(response.status===401||reply.error==='account_changed'){refreshAccount();return}
   if(response.status===409&&reply.error==='conflict'){
     const account=await session()
     if(!account?.planner||key!=='study-v3:'+account.accountRef)throw Error()
     mergePlan(account.planner)
     retry=planDirty&&!planConflict
     if(!modal.open&&!$('#reader')&&['home','calendar','grade'].includes(route))render()
     return
   }
   if([400,413].includes(response.status)){
     planStatus(response.status===413?'Kalender dan rapor melebihi 512 KB. Kurangi data untuk menyimpan.':'Periksa isian agenda dan nilai yang belum tersimpan.','retryPlan')
     return
   }
   if(!response.ok||reply.revision!==planBase.revision+1)throw Error()
   planBase={revision:reply.revision,...sent}
   retry=planDirty=!equalPlan(sent,currentPlan())
   planCache()
   if(!retry){
     scheduleGoogle()
     planStatus('Kalender dan rapor tersimpan di akun')
     planTimer=setTimeout(()=>planStatus(''),1900)
   }
 }catch{planStatus('Kalender dan rapor belum tersinkron. Periksa koneksi.','retryPlan')}
 finally{
   planBusy=false
   if(retry)setTimeout(flushPlan,100)
 }
}
window.addEventListener('online',flushPlan)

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
  planDirty=false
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
  if(!pending&&!planDirty)return
  flushPlan()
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
  try{calendarItems=JSON.parse(localStorage.getItem('calendar:'+(key||'guest'))||'[]')}catch{calendarItems=[]}
  if(signed)restoreDashboard(account,stored)
  googlePicture=signed?account.picture||'':''
  state.sem=state.profile?.semester||1
  try{state.records=JSON.parse(localStorage.getItem('report:'+key)||'[]')}catch{state.records=[]}
  state.googleConnected=!!account?.calendarConnected
  if(signed)loadPlan(account.planner)
}
async function session(){
  try {
    const res = await fetch(dashboardURL,{cache:'no-store',signal:AbortSignal.timeout(7000)})
    if(res.ok) return await res.json()
  } catch {}
  return null
}
const systemTheme=matchMedia('(prefers-color-scheme: dark)')
const modes=['celestial','light','pink','black','system']
function themePreference(){
  try {
    const rb=localStorage.getItem('rb-theme')
    if(modes.includes(rb))return rb
    const legacy=localStorage.getItem('theme')
    if(legacy==='dark')return 'celestial'
    if(legacy==='light')return 'light'
    return 'system'
  } catch { return 'system' }
}
function resolvedTheme(pref=themePreference()){
  if(pref==='system')return systemTheme.matches?'celestial':'light'
  return modes.includes(pref)?pref:'celestial'
}
function setTheme(pref){
  const p=pref==='dark'?'celestial':modes.includes(pref)?pref:'system'
  const res=resolvedTheme(p)
  state.dark=res==='celestial'||res==='black'
  state.themePalette=res
  try {
    if(p==='system'){localStorage.removeItem('rb-theme');localStorage.removeItem('theme')}
    else{
      localStorage.setItem('rb-theme',p)
      localStorage.setItem('theme',state.dark?'dark':'light')
      if(state.dark)localStorage.setItem('rb-last-dark',res)
      else localStorage.setItem('rb-last-light',res)
    }
  } catch {}
  const root=document.documentElement
  root.classList.toggle('dark',state.dark)
  if(res==='pink'||res==='black')root.dataset.rbTheme=res
  else delete root.dataset.rbTheme
}
function updateTheme(mode){
  const root=document.documentElement
  root.classList.add('theme-switching')
  setTheme(mode)
  document.body.classList.toggle('dark',state.dark)
  if(state.themePalette==='pink'||state.themePalette==='black')document.body.dataset.rbTheme=state.themePalette
  else delete document.body.dataset.rbTheme
  void root.offsetHeight
  requestAnimationFrame(()=>root.classList.remove('theme-switching'))
  paintFrame($('#reader')?.contentDocument)
  document.querySelectorAll('[data-do=theme]').forEach(b=>b.setAttribute('aria-label',state.dark?'Mode terang':'Mode gelap'))
  const pref=themePreference()
  document.querySelectorAll('.v3-theme-card[data-do]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.do===pref)))
}
function nextQuickTheme(){
  try{
    if(state.dark)return localStorage.getItem('rb-last-light')==='pink'?'pink':'light'
    return localStorage.getItem('rb-last-dark')==='black'?'black':'celestial'
  }catch{return state.dark?'light':'celestial'}
}
systemTheme.addEventListener('change',()=>{if(themePreference()==='system')updateTheme('system')})
function themeOptions(){
  const items=[
    ['celestial','Celestial Blue','Biru malam khas Ruang Belajar','#081031','#0f1b47','#b4d9fc'],
    ['light','Putih','Terang bersih & lega','#f5f9ff','#ffffff','#174da6'],
    ['pink','Pink','Sakura lembut & nyaman dibaca','#fff7fa','#ffffff','#b21657'],
    ['black','Full Hitam','OLED pekat kontras tinggi','#000000','#121215','#f2f2f5'],
    ['system','Otomatis','Ikuti tampilan perangkat','linear-gradient(135deg,#081031 50%,#f5f9ff 50%)','#0f1b47','#b4d9fc']
  ]
  const pref=themePreference()
  return `<div class="v3-theme-grid" role="group" aria-label="Pilih tema tampilan">${items.map(([id,name,desc,bg,card,acc])=>`<button type="button" class="v3-theme-card" data-do="${id}" aria-pressed="${pref===id}"><span class="v3-theme-swatch" style="background:${bg}" aria-hidden="true"><i style="background:${card};border-color:${acc}"></i><b style="background:${acc}"></b></span><span class="v3-theme-meta"><strong>${name}</strong><small>${desc}</small></span></button>`).join('')}</div>`
}
function paintFrame(d){
  if(!d)return
  const root=d.documentElement
  root.classList.add('rb-module')
  root.dataset.theme=state.dark?'dark':'light'
  root.style.colorScheme=root.dataset.theme
  root.classList.toggle('dark',state.dark)
  if(state.themePalette==='pink'||state.themePalette==='black'){
    root.dataset.rbTheme=state.themePalette
    if(d.body)d.body.dataset.rbTheme=state.themePalette
  }else{
    delete root.dataset.rbTheme
    if(d.body)delete d.body.dataset.rbTheme
  }
}
function prepareModule(doc,i){
  doc.documentElement.dataset.studyTool=String(i)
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
function header46(title,parts){
return `<div class="top43"><div role="navigation" aria-label="Breadcrumb">${link('Dashboard','home')}${parts.map(([label,id])=>`<span aria-hidden="true">›</span>${id?link(esc(label),id):`<b aria-current="page">${esc(label)}</b>`}`).join('')}</div><strong>${esc(title)}</strong>${theme()}</div>`
}
function trail46(doc,i){
const name=features[i]?.[0]||['Katalog Kuliah','Arsip Kelas','Sumber Belajar'][i-9]
const title=doc.querySelector('h1')?.textContent.trim()
const deep=i===1&&title&&title!=='Belajar OSCE'
const parts=deep?[[name,'feature1'],...(/Keluhan/i.test(title)?[['Modul Skill Lab 4','lab46']]:[]),[title]]:[['Fitur belajar','features'],[name]]
const bar=$('.top43')
if(!bar)return
bar.outerHTML=header46(name,parts)
const targets=({1:[['anamnesisReader','Skenario Belajar Anamnesis']],7:[['metpen-result','Hasil sesi'],['metpen-quiz','Sesi soal']],6:[['catalogDrawer','Katalog e-Fornas']]})[i]||[]
const views=targets.map(([id,label])=>[doc.getElementById(id),label]).filter(([el])=>el)
if(views.length&&!deep){
 let prev=''
 const refresh=()=>{
 if(doc!==$('#reader')?.contentDocument||!$('.top43'))return
 const active=views.find(([el])=>el.getClientRects().length&&doc.defaultView.getComputedStyle(el).visibility!=='hidden'&&el.getBoundingClientRect().left<doc.documentElement.clientWidth&&el.getBoundingClientRect().right>0)?.[1]||''
 if(prev===active)return
 prev=active
 $('.top43').outerHTML=header46(name,active?[[name,'feature'+i],[active]]:parts)
 if(active)$('.top43').classList.add('deep46')
 }
 const observer=new MutationObserver(refresh)
 views.forEach(([el])=>{observer.observe(el,{attributes:true,attributeFilter:['hidden','open','class','style','aria-hidden']});el.addEventListener('transitionend',refresh)})
 refresh()
}
if(deep)$('.top43').classList.add('deep46')
if(i===1&&!deep&&lab46){
 lab46=false
 requestAnimationFrame(()=>doc.querySelector('.osce-block-list')?.closest('.editorial-inner')?.scrollIntoView({block:'center'}))
}
}
let lab46=false
function toolView(i){
  const title=features[i]?.[0]||['Katalog Kuliah','Arsip Kelas','Sumber Belajar'][i-9]
  return header46(title,[['Fitur belajar','features'],[title]])+moduleNav(i)+'<iframe title="'+title+'" id="reader" allow="microphone '+(i===2?"\'self\'":"\'none\'")+'"></iframe>'
}
function mount(i){
  const frame=$('#reader')
  const path=paths[i]
  const section=path.startsWith('#')
  const prefix=i===0 || i===9 ? blockPaths[state.block] : ''
  const url=base+(section && !prefix ? 'materi/' : prefix)+path
  let requested=pending47
  pending47=null
  busyFrame(frame)
  frame.onload=()=>{
    const ready=busyFrame(frame)
    const doc=frame.contentDocument
    if(!doc || doc.URL==='about:blank')return
    const hit=requested
    requested=null
    paintFrame(doc)
    const wave=doc.createElement('div')
    wave.id='wave43'
    wave.setAttribute('aria-hidden','true')
    doc.body.prepend(wave)
    doc.documentElement.classList.toggle('paused43',document.hidden)
    trail46(doc,i)
    prepareModule(doc,i)
    const notes=doc.querySelector('#releaseNotes[open]')
    if(notes)notes.scrollTop=0
    const style=doc.createElement('link')
    style.rel='stylesheet'
    style.href='/study-module.css'
    style.addEventListener('error',ready,{once:true})
    style.addEventListener('load',async()=>{
      try{
        if(hit&&hit[2]!=='Modul Skill Lab 4')await locate47(doc,hit)
        await doc.fonts.ready
      }finally{ready()}
    },{once:true})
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
  frame.addEventListener('load',()=>{
    frame.contentWindow?.addEventListener('pagehide',()=>busyFrame(frame),{once:true})
  })
  frame.src=requested?.[2]==='Modul Skill Lab 4'?requested[3]:url
}

document.body.innerHTML=`<div id="wave43" aria-hidden="true"></div><div id="status" role="status"></div><svg style="display:none" xmlns="http://www.w3.org/2000/svg"><symbol id="home" viewBox="0 0 24 24">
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
  <symbol id="rb-target" viewBox="0 0 24 24">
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
</symbol>
<symbol id="lock" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <circle cx="12" cy="16" r="1" />
    <path d="M8 11v-4a4 4 0 0 1 8 0v4" />
  </g>
</symbol>
<symbol id="cards" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3.604 7.197l7.138 -3.109a.96 .96 0 0 1 1.27 .527l4.924 11.902a1 1 0 0 1 -.514 1.304l-7.137 3.109a.96 .96 0 0 1 -1.271 -.527l-4.924 -11.903a1 1 0 0 1 .514 -1.304z" />
    <path d="M15 4h1a1 1 0 0 1 1 1v3.5" />
    <path d="M20 6c.264 .112 .52 .217 .768 .315a1 1 0 0 1 .53 1.311l-2.298 5.374" />
  </g>
</symbol>
<symbol id="cloud-rain" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M7 18a4.6 4.4 0 0 1 0 -9a5 4.5 0 0 1 11 2h1a3.5 3.5 0 0 1 0 7" />
    <path d="M11 13v2m0 3v2m4 -5v2m0 3v2" />
  </g>
</symbol>
<symbol id="trophy" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M8 21l8 0" />
    <path d="M12 17l0 4" />
    <path d="M7 4l10 0" />
    <path d="M17 4v8a5 5 0 0 1 -10 0v-8" />
    <path d="M5 9m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
    <path d="M19 9m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
  </g>
</symbol>
<symbol id="flame" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 10.941c2.333 -3.308 .167 -7.823 -1 -8.941c0 3.395 -2.235 5.299 -3.667 6.706c-1.43 1.408 -2.333 3.621 -2.333 5.588c0 3.704 3.134 6.706 7 6.706s7 -3.002 7 -6.706c0 -1.712 -1.232 -4.403 -2.333 -5.588c-2.084 3.353 -3.257 3.353 -4.667 2.235z" />
  </g>
</symbol>
<symbol id="moon" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z" />
  </g>
</symbol>
<symbol id="sunrise" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 17h1m16 0h1m-15.4 -6.4l.7 .7m12.1 -.7l-.7 .7m-9.7 5.7a4 4 0 0 1 8 0" />
    <path d="M3 21l18 0" />
    <path d="M12 9v-6l3 3m-6 0l3 -3" />
  </g>
</symbol>
<symbol id="clock" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 3" />
  </g>
</symbol>
<symbol id="award" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="9" r="6" />
    <path d="M12 15l3.4 5.89l1.598 -3.233l3.598 .232l-3.4 -5.889" />
    <path d="M6.802 12l-3.4 5.89l3.598 -.233l1.598 3.232l3.4 -5.889" />
  </g>
</symbol>
<symbol id="sparkles" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2zm-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6z" />
  </g>
</symbol>
<symbol id="volume" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M15 8a5 5 0 0 1 0 8" />
    <path d="M17.7 5a9 9 0 0 1 0 14" />
    <path d="M6 15h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l3.5 -4.5a.8 .8 0 0 1 1.5 .5v14a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5" />
  </g>
</symbol>
<symbol id="volume-off" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M15 8a5 5 0 0 1 1.912 4.934m-1.377 2.602a5 5 0 0 1 -.535 .464" />
    <path d="M6 15h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l3.5 -4.5a.8 .8 0 0 1 1.5 .5v5.5m0 4v4a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5" />
    <path d="M3 3l18 18" />
  </g>
</symbol>
<symbol id="globe" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M3.6 9h16.8" />
    <path d="M3.6 15h16.8" />
    <path d="M11.5 3a17 17 0 0 0 0 18" />
    <path d="M12.5 3a17 17 0 0 1 0 18" />
  </g>
</symbol>
<symbol id="chevron-down" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 9l6 6l6 -6" />
  </g>
</symbol>
<symbol id="arrow-up" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 5l0 14" />
    <path d="M18 11l-6 -6" />
    <path d="M6 11l6 -6" />
  </g>
</symbol>
<symbol id="arrow-down" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 5l0 14" />
    <path d="M18 13l-6 6" />
    <path d="M6 13l6 6" />
  </g>
</symbol>
<symbol id="message" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 20l1.3 -3.9c-2.324 -3.437 -1.426 -7.872 2.1 -10.374c3.526 -2.501 8.59 -2.296 11.845 .48c3.255 2.777 3.695 7.266 1.029 10.501c-2.666 3.235 -7.615 4.215 -11.574 2.293l-4.7 1" />
  </g>
</symbol>
<symbol id="send" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M10 14l11 -11" />
    <path d="M21 3l-6.5 18a.55 .55 0 0 1 -1 0l-3.5 -7l-7 -3.5a.55 .55 0 0 1 0 -1l18 -6.5" />
  </g>
</symbol>
<symbol id="arrow-left" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M5 12l14 0" />
    <path d="M5 12l6 6" />
    <path d="M5 12l6 -6" />
  </g>
</symbol>
<symbol id="sliders" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="14" cy="6" r="2" />
    <path d="M4 6l8 0" />
    <path d="M16 6l4 0" />
    <circle cx="8" cy="12" r="2" />
    <path d="M4 12l2 0" />
    <path d="M10 12l10 0" />
    <circle cx="17" cy="18" r="2" />
    <path d="M4 18l11 0" />
    <path d="M19 18l1 0" />
  </g>
</symbol>
<symbol id="maximize" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 8v-2a2 2 0 0 1 2 -2h2" />
    <path d="M4 16v2a2 2 0 0 0 2 2h2" />
    <path d="M16 4h2a2 2 0 0 1 2 2v2" />
    <path d="M16 20h2a2 2 0 0 0 2 -2v-2" />
  </g>
</symbol>
<symbol id="minimize" viewBox="0 0 24 24">
  <g fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
    <path d="M5 9l4 0l0 -4" />
    <path d="M3 3l6 6" />
    <path d="M5 15l4 0l0 4" />
    <path d="M3 21l6 -6" />
    <path d="M19 9l-4 0l0 -4" />
    <path d="M15 9l6 -6" />
    <path d="M19 15l-4 0l0 4" />
    <path d="M15 15l6 6" />
  </g>
</symbol></svg><svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="v3g-fire" x1="0.5" y1="1" x2="0.5" y2="0"><stop offset="0%" stop-color="#dc2626"/><stop offset="48%" stop-color="#fb923c"/><stop offset="100%" stop-color="#fef08a"/></linearGradient><linearGradient id="v3g-crown" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#ca8a04"/><stop offset="55%" stop-color="#facc15"/><stop offset="100%" stop-color="#fef08a"/></linearGradient><linearGradient id="v3g-saturn-back" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#6366f1"/><stop offset="100%" stop-color="#a5b4fc"/></linearGradient><linearGradient id="v3g-saturn-front" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7dd3fc"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs></svg><div id="app"></div><dialog id="modal"></dialog>`
const $=s=>document.querySelector(s), app=$('#app'), modal=$('#modal')
document.documentElement.classList.remove('rb-v3-boot')
const features=[["Jadwal Kuliah","Waktu, lokasi, dan dosen","calendar-day"],["Belajar OSCE","Modul dan daftar tilik","stethoscope"],["OSCE Live","Anamnesis dengan suara","user"],["Simulasi Station OSCE","Rotasi stasiun dengan timer","checklist"],["Prioritas Ujian","Bobot soal per topik","rb-target"],["Resep Penyakit","Obat dan dosis per penyakit","file-text"],["Generator Resep","Susun dan cetak resep latihan","pencil"],["Latihan Soal / CBT","Soal latihan dan simulasi ujian","book"],["Database SKDI","Tingkat kompetensi penyakit","database"]]
const paths=['jadwal-lengkap/','belajar-osce/','osce-live/','simulasi-station-osce/','#prioritas-ujian','resep/','generator-resep/','latihan-soal/','skdi/','#kuliah','#arsip-kelas','#sumber-belajar']
const blocks=['Keluhan Sensoris dan Integumentum','Keluhan Muskuloskeletal','Keluhan Neuropsikiatri','Metodologi Riset II']
let state
let route='landing', simulation=false, signed=false, draft

const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const btn=(name,id,sec=false)=>'<button class="btn '+(sec?'':'primary')+'" data-do="'+id+'">'+name+'</button>'
const link=(name,id)=>'<button class="link" data-do="'+id+'">'+name+'</button>'
const brand='<button class="brand logo" aria-label="Ruang Belajar" data-do="landing"><img alt="" src="/signum/main.svg"><span>Ruang Belajar<small>Learn, Write, Explore</small></span></button>'
const theme=()=>'<button class="square" data-do="theme" aria-label="'+(state.dark?'Mode terang':'Mode gelap')+'"><svg class="moon" viewBox="0 0 24 24"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472 7 7 0 0 0 9.473 9.472Z"/></svg><svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg></button>'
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
const segMeter=(done=6,total=10)=>'<div class="v2-segs" aria-hidden="true">'+Array.from({length:total},(_,i)=>'<i'+(i<done?' class="on"':'')+'></i>').join('')+'</div>'
function grid(extra=false,locked=false){
 const items=extra
  ?[['Katalog Kuliah','Topik dan dosen','book','feature9'],['Arsip Kelas','Riwayat jadwal','calendar-day','feature10'],['Sumber Belajar','Referensi blok','link','feature11']]
  :[...features.map(([s,d,i],j)=>[s,d,i,'feature'+j]),['Flashcard','Dek kartu aktif & komunitas','cards','flashcards'],['Mode Fokus','Pomodoro, Deep Work & hujan','cloud-rain','focus']]
 return '<div class="grid v2-dash-grid">'+items.map(([s,d,i,key])=>{
  if(locked)return `<button class="card v2-locked-card" data-unlock="${key}" aria-label="${esc(s)} · Masuk dengan Google untuk membuka">${icon(i)}<span>${s}<small>${d}</small></span><span class="v2-lock-ic" aria-hidden="true">${icon('lock')}</span></button>`
  return `<button class="card" data-do="${key}">${icon(i)}<span>${s}<small>${d}</small></span>${icon('chevron-right')}</button>`
 }).join('')+'</div>'
}
const unlockCopy={
 features:['Fitur belajar','Masuk gratis dengan akun Google untuk membuka 9 fitur belajar kedokteran, dari OSCE hingga Database SKDI.'],
 flashcards:['Flashcard','Masuk gratis dengan akun Google untuk mempelajari deck resmi, deck komunitas, dan membuat deck flashcard pribadi maupun publik.'],
 focus:['Mode Fokus','Masuk gratis dengan akun Google untuk memakai timer Pomodoro/Deep Work dengan suara hujan dan masuk Leaderboard Fokus.'],
 customize:['Kustomisasi Profil','Masuk gratis dengan akun Google untuk memilih banner, dekorasi avatar menyala, title, dan badge favoritmu.'],
 calendar:['My Calendar','Masuk gratis dengan akun Google untuk menyinkronkan jadwal WITA, latihan OSCE, CBT, Rapor Akademik, dan Leaderboard.'],
 grade:['Rekap nilai','Masuk gratis dengan akun Google untuk menyimpan Rapor Akademik, menghitung nilai akhir, dan mensimulasikan IPK.'],
 rank:['Leaderboard','Masuk gratis dengan akun Google untuk melacak streak kunjungan, durasi fokus, dan kontribusi flashcard komunitas.'],
 messages:['Pesan Teman','Masuk gratis dengan akun Google untuk melihat status online teman dan mengobrol langsung di Ruang Belajar.'],
 block:['Ganti blok aktif','Masuk gratis dengan akun Google untuk berpindah blok dan menyesuaikan jadwal kuliah, OSCE, serta materi belajar.'],
 request46:['Ajukan usulan','Masuk gratis dengan akun Google untuk mengusulkan fitur atau materi baru ke Admin.'],
 feedback45:['Kritik dan saran','Masuk gratis dengan akun Google untuk mengirim masukan langsung ke pengelola Ruang Belajar.'],
 search:['Pencarian Ruang Belajar','Masuk gratis dengan akun Google untuk mencari dan membuka skenario OSCE, penyakit, obat, jadwal, dan bank soal.'],
 feature0:['Jadwal Kuliah','Masuk gratis dengan akun Google untuk membuka jadwal kuliah WITA lengkap dengan lokasi, dosen, dan ekspor kalender.'],
 feature1:['Belajar OSCE','Masuk gratis dengan akun Google untuk membuka 60 skenario anamnesis, modul Skill Lab, dan daftar tilik klinis.'],
 feature2:['OSCE Live','Masuk gratis dengan akun Google untuk berlatih anamnesis suara dengan 53 skenario pasien AI dan evaluasi otomatis.'],
 feature3:['Simulasi Station OSCE','Masuk gratis dengan akun Google untuk menjalankan simulasi 6 station OSCE dengan bel asli dan checklist NBL 70%.'],
 feature4:['Prioritas Ujian','Masuk gratis dengan akun Google untuk melihat bobot soal per departemen dan memfokuskan belajar sebelum CBT.'],
 feature5:['Resep Penyakit','Masuk gratis dengan akun Google untuk membuka referensi terapi, obat, dan dosis klinis per penyakit.'],
 feature6:['Generator Resep','Masuk gratis dengan akun Google untuk menyusun resep latihan dari katalog e-Fornas dan mengekspor PNG.'],
 feature7:['Latihan Soal / CBT','Masuk gratis dengan akun Google untuk mengerjakan bank soal CBT per blok dan menyimpan progres lintas perangkat.'],
 feature8:['Database SKDI','Masuk gratis dengan akun Google untuk mencari tingkat kompetensi SKDI dan menandai progres belajarmu.'],
 feature9:['Katalog Kuliah','Masuk gratis dengan akun Google untuk membuka katalog topik kuliah dan daftar pengajar blok aktif.'],
 feature10:['Arsip Kelas','Masuk gratis dengan akun Google untuk melihat riwayat jadwal dan arsip kelas blok aktif.'],
 feature11:['Sumber Belajar','Masuk gratis dengan akun Google untuk membuka referensi dan panduan belajar blok aktif.']
}
let unlockReturnEl=null
function unlockModal(key,customTitle){
 unlockReturnEl=document.activeElement instanceof HTMLElement?document.activeElement:null
 const [name,desc]=unlockCopy[key]||[customTitle||'fitur belajar','Masuk gratis dengan akun Google untuk menyinkronkan jadwal WITA, latihan OSCE, CBT, Rapor Akademik, Mode Fokus, Flashcard, dan Leaderboard.']
 modal.classList.add('v2-unlock-dialog')
 modal.innerHTML=`<div class="v2-unlock-head"><span class="v2-unlock-badge">${icon('lock')}<span>Fitur akun gratis</span></span><button class="v2-unlock-x" data-do="close" aria-label="Tutup">${icon('x')}</button></div>
 <h2 class="v2-unlock-title">Buka ${esc(name)} &amp; seluruh fitur belajar</h2>
 <p class="v2-unlock-desc">${esc(desc)}</p>
 <div class="v2-unlock-actions"><button class="btn primary v2-google-btn" data-do="google"><span class="v2-g-badge" aria-hidden="true">G</span><span>Lanjutkan dengan Google</span></button><button class="btn v2-btn-full" data-do="close">Kembali ke pratinjau</button></div>
 <small class="v2-unlock-note">100% gratis · Tanpa kartu pembayaran · Bisa langsung dipakai</small>`
 if(!modal.open)modal.showModal()
}
modal.addEventListener('close',()=>{
 modal.classList.remove('v2-unlock-dialog')
 if(unlockReturnEl?.isConnected){unlockReturnEl.focus({preventScroll:true});unlockReturnEl=null}
})
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const coarsePointer=matchMedia('(pointer: coarse)')
const fineHover=matchMedia('(hover: hover) and (pointer: fine)')
let stopPreview=()=>{}, editing=false, v2PreviewTab='dashboard', v2ShowcaseTab=0, v2CbtChoice='', v2RxChoice=0, wasMobileGate=false, gateToastTimer=0, v2PreviewTimer=0, v2ShowcaseTimer=0

function needsDesktopMode(){
 if(location.pathname.startsWith('/ruang-belajar/privasi'))return false
 return window.innerWidth<900&&coarsePointer.matches
}
function showGateToast(msg){
 const el=$('#v2-toast');if(!el)return
 clearTimeout(gateToastTimer)
 el.textContent=msg;el.hidden=false
 el.classList.add('show')
 gateToastTimer=setTimeout(()=>{el.classList.remove('show');gateToastTimer=setTimeout(()=>{if(el.isConnected)el.hidden=true},220)},2600)
}
function mobileGate(){
 const isIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const chromeCard=`<article class="v2-gate-card${isIOS?'':' is-primary'}"><div class="row"><strong>Chrome atau Brave</strong>${isIOS?'':'<span class="v2-os-pill">Browser kamu</span>'}</div><p>1. Ketuk menu ⋮ di pojok kanan atas browser.<br>2. Centang <b>Situs desktop</b> lalu tunggu halaman dimuat ulang.</p></article>`
 const safariCard=`<article class="v2-gate-card${isIOS?' is-primary':''}"><div class="row"><strong>Safari di iPhone</strong>${isIOS?'<span class="v2-os-pill">Browser kamu</span>':''}</div><p>Ketuk ikon menu halaman di bilah alamat, lalu pilih <b>Minta Situs Web Desktop</b>.</p></article>`
 const monitorIcon=`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8m-4-4v4"/></svg>`
 return `<div role="main" class="v2-gate"><header class="v2-gate-head row">${brand}${theme()}</header><section class="v2-gate-body"><div class="v2-gate-icon" aria-hidden="true">${monitorIcon}</div><div class="v2-gate-copy"><h1>Aktifkan situs<br>desktop</h1><p>Ruang Belajar dirancang untuk layar lebar agar simulasi OSCE, CBT, dan resep tampil optimal.</p></div><div class="v2-gate-guides">${isIOS?safariCard+chromeCard:chromeCard+safariCard}</div><div class="v2-gate-actions"><button class="btn primary v2-btn-full" data-do="recheckDesktop">Periksa tampilan lagi</button><button class="btn v2-btn-full" data-do="copyLink">Salin tautan untuk dibuka di laptop</button></div></section><div class="v2-gate-foot"><p>URL tujuanmu tetap tersimpan setelah dimuat ulang.</p></div><div id="v2-toast" class="v2-toast" role="status" aria-live="polite" hidden></div></div>`
}

function v2PreviewContent(tab){
 if(tab==='osce'){
  return `<div class="v2-pv-head"><div><span class="v2-pv-eyebrow">OSCE LIVE · SUARA PASIEN AI</span><h3>Ny. Sri Wahyuni · Keluhan Kesemutan</h3></div><span class="v2-pv-timer"><span class="v2-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>06:42</span></div>
  <div class="v2-pv-chat"><div class="v2-bubble"><small>Pasien AI</small><p>Selamat pagi, Dokter. Tangan kanan saya sering kesemutan terutama malam hari.</p></div>
  <div class="v2-bubble is-user"><small>Kamu</small><p>Sudah sejak kapan kesemutannya dirasakan, Bu? Apakah menjalar ke jari tertentu?</p></div></div>
  <div class="v2-pv-foot"><span>Checklist anamnesis · <b>4 dari 5 poin terjawab</b></span><button class="v2-pv-link" data-do="feature2">Buka OSCE Live ›</button></div>`
 }
 if(tab==='grade'){
  return `<div class="v2-pv-head"><div><span class="v2-pv-eyebrow">RAPOR AKADEMIK · SEMESTER 5</span><h3>Rekap nilai &amp; simulasi IPK</h3></div><button class="v2-pv-pill" data-do="${signed?'grade':'login'}">Semester 5 ›</button></div>
  <div class="v2-pv-kpis"><div><small>IP Semester</small><b>3,72</b></div><div><small>IPK Simulasi</small><b>3,68</b></div><div><small>SKS Lulus</small><b>96 SKS</b></div></div>
  <div class="v2-pv-rows"><div><span>Blok Sensoris &amp; Integumentum (KSI)</span><b>A</b></div><div><span>Blok Muskuloskeletal (KMS)</span><b>A−</b></div><div><span>Blok Neuropsikiatri (KNP)</span><b>A</b></div></div>`
 }
 const previewName=signed?uname():'Medstud'
 return `<div class="v2-pv-head"><h3>${greeting()}, ${previewName} <span class="v2-pv-streak" aria-hidden="true">${flame45(levels45[0])}1</span></h3><span class="v2-pv-pill">Keluhan Sensoris &amp; Integumentum ›</span></div>
 <div class="v2-pv-split"><article class="v2-pv-osce sky"><span class="v2-pv-eyebrow">Belajar OSCE &nbsp;/&nbsp; Skill Lab 4</span><h4>Pemeriksaan telinga</h4>${meter(6)}<p>6 dari 10 langkah selesai</p></article>
 <article class="v2-pv-agenda"><div class="v2-pv-agenda-top"><span>Agenda hari ini · WITA</span><div class="v2-pv-slot"><b>09.00 WITA · Praktikum THT</b><small>Lab. Keterampilan Klinik</small></div></div>
 <div class="v2-pv-ipk"><span>Rekap nilai</span><b>3,68 · IPK ›</b></div></article></div>`
}

function v2ShowcasePanel(idx){
 if(idx===1){
  const opts=[['A','OR'],['B','AND'],['C','NOT']]
  const fb=v2CbtChoice==='B'?'✓ Tepat! Operator AND mewajibkan kedua istilah muncul bersamaan sehingga hasil pencarian lebih spesifik.':v2CbtChoice?'Belum tepat. Operator OR memperluas hasil dan NOT mengecualikan istilah. Jawaban benar: B (AND).':'Pilih salah satu jawaban di atas untuk melihat pembahasan instan.'
  return `<div class="v2-sc-copy"><span class="v2-eyebrow">LATIHAN SOAL / CBT · BANK SOAL KEDOKTERAN</span><h3>Coba satu soal, lalu periksa pembahasanmu</h3><p>Pilih topik sesuai blok aktif, kerjakan soal pilihan ganda bergaya ujian, dan tandai soal sulit untuk diulang menjelang CBT.</p>
  <ul class="v2-checks"><li>Soal pilihan ganda terstruktur per blok dan departemen</li><li>Pembahasan langsung untuk setiap opsi jawaban</li><li>Progres tersinkron otomatis ke akun Google kamu</li></ul>
  <div class="v2-sc-action"><button class="btn primary" data-do="feature7">Buka Latihan Soal &nbsp;→</button></div></div>
  <div class="v2-sc-mock"><div class="v2-mock-bar"><strong>Metodologi Penelitian · Soal Contoh</strong><span class="v2-mock-badge">CBT</span></div>
  <p class="v2-cbt-q">Operator pencarian mana yang mempersempit hasil literatur dengan mewajibkan kedua istilah muncul bersamaan?</p>
  <div class="v2-cbt-opts" role="group" aria-label="Pilihan jawaban contoh soal">${opts.map(([code,label])=>{
    const chosen=v2CbtChoice===code
    const cls=chosen?(code==='B'?' is-correct':' is-wrong'):(v2CbtChoice&&code==='B'?' is-correct-hint':'')
    return `<button type="button" class="v2-cbt-opt${cls}" data-cbt="${code}" aria-pressed="${chosen}"><span><b>${code}</b>${label}</span><i>${chosen?(code==='B'?'✓':'×'):(v2CbtChoice&&code==='B'?'✓':'')}</i></button>`
  }).join('')}</div>
  <div class="v2-mock-status${v2CbtChoice==='B'?' is-ok':v2CbtChoice?' is-warn':''}" role="status" aria-live="polite">${fb}</div></div>`
 }
 if(idx===2){
  const forms=[
   ['Tablet 500 mg','R/ Parasetamol tab. 500 mg No. X','S 3 dd 1 tab p.r.n. demam'],
   ['Sirup 120 mg/5 mL','R/ Parasetamol syr. 120 mg/5 mL fl. No. I','S 3 dd 1 cth p.r.n. demam'],
   ['Drops 100 mg/mL','R/ Parasetamol drops 100 mg/mL fl. No. I','S 3 dd 0,8 mL p.r.n. demam']
  ]
  const cur=forms[v2RxChoice]||forms[0]
  return `<div class="v2-sc-copy"><span class="v2-eyebrow">GENERATOR RESEP · KATALOG e-FORNAS</span><h3>Susun resep latihan dan cek pratinjau seketika</h3><p>Cari obat di katalog e-Fornas, pilih bentuk sediaan dan signatura Latin, lalu cek pratinjau resep serta etiket obat sebelum mencetak.</p>
  <ul class="v2-checks"><li>Katalog obat e-Fornas dan kamus singkatan Latin klinis</li><li>Pratinjau resep standar dengan penomoran Romawi otomatis</li><li>Ekspor resep dan etiket ke PNG langsung dari browser</li></ul>
  <div class="v2-sc-action"><button class="btn primary" data-do="feature6">Buka Generator Resep &nbsp;→</button></div></div>
  <div class="v2-sc-mock"><div class="v2-mock-bar"><strong>Katalog e-Fornas · Parasetamol</strong><span class="v2-mock-badge">e-Fornas</span></div>
  <div class="v2-rx-pills" role="group" aria-label="Pilih bentuk sediaan">${forms.map(([label],i)=>`<button type="button" class="v2-rx-pill${i===v2RxChoice?' is-active':''}" data-rx="${i}" aria-pressed="${i===v2RxChoice}">${label}</button>`).join('')}</div>
  <div class="v2-rx-sheet"><div class="v2-rx-head"><span>Pratinjau Resep Latihan</span><small>Contoh edukasi</small></div><p class="v2-rx-line">${cur[1]}</p><p class="v2-rx-sig">${cur[2]}</p></div>
  <div class="v2-mock-status"><span>Siap dicetak atau diunduh sebagai PNG</span><button class="v2-pv-link" data-do="feature6">Coba editor ›</button></div></div>`
 }
 return `<div class="v2-sc-copy"><span class="v2-eyebrow">OSCE LIVE · 53 SKENARIO SUARA</span><h3>Latih anamnesis dengan suara sebelum masuk ruang ujian</h3><p>Ajukan pertanyaan langsung seperti di stasiun OSCE. Pasien AI menjawab sesuai skenario klinis, lalu sistem menandai poin anamnesis yang terlewat.</p>
 <ul class="v2-checks"><li>Timer stasiun 8 menit seperti ujian asli</li><li>Evaluasi otomatis pertanyaan yang belum ditanyakan</li><li>Mencakup blok KMS, KSI, dan KNP Semester 5</li></ul>
 <div class="v2-sc-action"><button class="btn primary" data-do="feature2">Coba OSCE Live &nbsp;→</button></div></div>
 <div class="v2-sc-mock"><div class="v2-mock-bar"><strong>Ny. Sri Wahyuni · Keluhan Kesemutan</strong><span class="v2-pv-timer"><span class="v2-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span>06:42</span></div>
 <div class="v2-bubble"><small>Pasien AI</small><p>Selamat pagi, Dokter. Tangan kanan saya sering kesemutan terutama malam hari.</p></div>
 <div class="v2-bubble is-user"><small>Kamu</small><p>Sudah sejak kapan kesemutannya dirasakan, Bu? Apakah menjalar ke jari tertentu?</p></div>
 <div class="v2-bubble"><small>Pasien AI</small><p>Sekitar dua bulan lalu, Dok. Paling terasa di ibu jari, telunjuk, dan jari tengah.</p></div>
 <div class="v2-mock-status"><span>Checklist anamnesis · <b>4 dari 5 poin terjawab</b></span><button class="v2-pv-link" data-do="feature2">Lihat evaluasi ›</button></div></div>`
}

function positionTabIndicator(){
 const list=$('.v2-tabs'),ind=$('.v2-tab-indicator'),active=list?.querySelector('[aria-selected="true"]')
 if(!list||!ind||!active)return
 const lr=list.getBoundingClientRect(),ar=active.getBoundingClientRect()
 const left=Math.max(0,ar.left-lr.left-5),right=Math.max(0,lr.right-ar.right-5)
 ind.style.clipPath=`inset(0 ${right}px 0 ${left}px round 10px)`
}

function startV2Landing(){
 const cleanups=[]
 // 1. Once-only scroll reveal
 const reveals=[...document.querySelectorAll('.v2-reveal')]
 if(reduce.matches){
  reveals.forEach(el=>el.classList.add('is-visible'))
 }else if(reveals.length){
  const io=new IntersectionObserver(entries=>{
   for(const e of entries){
    if(e.isIntersecting){e.target.classList.add('is-visible');io.unobserve(e.target)}
   }
  },{threshold:.08,rootMargin:'0px 0px -24px 0px'})
  reveals.forEach(el=>io.observe(el))
  cleanups.push(()=>io.disconnect())
 }
 // 2. Pointer-tracked radial glow on cluster cards (fine pointer + no reduced motion)
 if(fineHover.matches&&!reduce.matches){
  document.querySelectorAll('.v2-cluster').forEach(card=>{
   const onMove=e=>{
    const r=card.getBoundingClientRect()
    card.style.setProperty('--mx',(e.clientX-r.left)+'px')
    card.style.setProperty('--my',(e.clientY-r.top)+'px')
   }
   card.addEventListener('pointermove',onMove)
   cleanups.push(()=>card.removeEventListener('pointermove',onMove))
  })
 }
 // 3. Sliding tab indicator
 requestAnimationFrame(positionTabIndicator)
 window.addEventListener('resize',positionTabIndicator)
 cleanups.push(()=>window.removeEventListener('resize',positionTabIndicator))
 stopPreview=()=>{cleanups.forEach(fn=>fn())}
}

function syncSection(){
const nav=$('.sticky');if(!nav)return
let active=''
for(const a of nav.querySelectorAll('a[href^="#"]')){
 const sec=$(a.hash)
 if(sec&&sec.getBoundingClientRect().top<=nav.offsetHeight+60)active=a.hash
}
nav.querySelectorAll('a[href^="#"]').forEach(a=>{if(a.hash===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})
}
let ticking=false
function schedule(){if(route!=='landing'||ticking)return;ticking=true;requestAnimationFrame(()=>{ticking=false;syncSection()})}
window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule)
// Ease discrete wheel steps on the landing. Trackpads, touch, and keyboard use browser scrolling.
let landingWheelFrame=0,landingWheelTarget=0
function stopLandingWheel(){
 cancelAnimationFrame(landingWheelFrame)
 landingWheelFrame=0
}
function easeLandingWheel(){
 if(route!=='landing'||reduce.matches){stopLandingWheel();return}
 const delta=landingWheelTarget-window.scrollY
 if(Math.abs(delta)<1.5){
   window.scrollTo({top:landingWheelTarget,behavior:'instant'})
   stopLandingWheel()
   return
 }
 window.scrollTo({top:window.scrollY+Math.sign(delta)*Math.max(1,Math.abs(delta)*.24),behavior:'instant'})
 landingWheelFrame=requestAnimationFrame(easeLandingWheel)
}
window.addEventListener('wheel',e=>{
 if(route!=='landing'||reduce.matches||modal.open||e.defaultPrevented||!e.cancelable||e.ctrlKey||e.metaKey||e.shiftKey||
    Math.abs(e.deltaX)>Math.abs(e.deltaY)||(!e.deltaMode&&Math.abs(e.deltaY)<75)){
   stopLandingWheel()
   return
 }
 for(let el=e.target;el instanceof Element&&el!==document.body;el=el.parentElement){
   if(el.scrollHeight>el.clientHeight+1&&/auto|scroll/.test(getComputedStyle(el).overflowY))return
 }
 const limit=document.documentElement.scrollHeight-window.innerHeight
 const top=landingWheelFrame?landingWheelTarget:window.scrollY
 const step=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?window.innerHeight:1)
 landingWheelTarget=Math.max(0,Math.min(limit,top+step))
 e.preventDefault()
 if(!landingWheelFrame)landingWheelFrame=requestAnimationFrame(easeLandingWheel)
},{passive:false})
window.addEventListener('pointerdown',stopLandingWheel,{passive:true})
window.addEventListener('keydown',stopLandingWheel)

document.addEventListener('click',e=>{const a=e.target.closest('.sticky a[href^="#"]')
const section=a&&document.getElementById(a.hash.slice(1))
if(!section)return
e.preventDefault()
stopLandingWheel()
const offset=$('.sticky').offsetHeight+22
window.scrollTo({top:Math.max(0,window.scrollY+section.getBoundingClientRect().top-offset),behavior:reduce.matches?'instant':'smooth'})})
function support(){return `<footer class="v2-footer"><div class="v2-shell"><div class="row v2-footer-top">${brand}<div id="visitors"></div></div>
<div class="row legal"><small>© 2026 Ruang Belajar</small><div class="flex"><a href="/ruang-belajar/privasi/">Kebijakan Privasi</a><button data-do="terms">Ketentuan Penggunaan</button></div></div></div></footer>`}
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
 const locked=!signed&&home
 const title=home?(signed?'<span id="greet">'+greeting()+'</span>, '+uname()+streak43():'Pratinjau Ruang Belajar'):'Fitur belajar'
 const sub=signed?person().role+(person().role==='Mahasiswa'?'　/　Semester '+person().semester:''):'Tamu · Tampilan overview (baca saja)'
 const picker=locked
  ?`<button class="picker v2-locked-picker" data-unlock="block" aria-label="Blok aktif: ${esc(blocks[state.block])} · Masuk dengan Google untuk membuka"><span><small>Blok aktif</small>${blocks[state.block]}</span><span class="v2-lock-ic" aria-hidden="true">${icon('lock')}</span></button>`
  :`<button class="picker" data-do="block" aria-haspopup="dialog"><span><small>Blok aktif</small>${blocks[state.block]}</span>${icon('chevron-right')}</button>`
 return `<div class="dashhead v2-dashhead"><div><h1>${title}</h1><p>${sub}</p></div>${picker}<span class="desktop">${theme()}</span></div>`
}
function choose(){popup('Pilih blok','<div class="choices">'+blocks.map((s,i)=>'<button aria-pressed="'+(i===state.block)+'" data-do="block'+i+'">'+s+'<small>'+(i===state.block?'Aktif · ':'')+['KSI','KMS','KNP','MP II'][i]+'</small></button>').join('')+'<button disabled>Blok berikutnya<small>Segera hadir</small></button></div>')}

function press5(doc){
 const held=new Map(),pending=new WeakMap()
 function down(e,key){
 if(reduce.matches||held.has(key)||e.button>0)return
 const el=e.target.closest?.('#side button:not(:disabled),button.card[data-do^=feature]:not(:disabled),button.v2-tool[data-do^=feature]:not(:disabled)')
 if(!el||el.closest('[inert]'))return
 const size=el.getBoundingClientRect().width,ratio=size<=60?.89:size<=220?.955:.982
 pending.get(el)?.cancel()
 const anim=el.animate([{scale:1},{scale:ratio}],{duration:105,easing:'ease-out',fill:'forwards'})
 pending.set(el,anim);held.set(key,{el,anim,ratio})
 }
 function up(key){
 const v=held.get(key);if(!v)return
 const {el,anim,ratio}=v;held.delete(key)
 const from=Number(doc.defaultView.getComputedStyle(el).scale)||ratio;anim.cancel()
 if(!el.isConnected||reduce.matches)return
 const bounce=el.animate([{scale:Math.min(from,1-(1-ratio)*.45)},{scale:1+(1-ratio)*.22,offset:.58},{scale:1}],{duration:245,easing:'cubic-bezier(.22,.75,.32,1)'})
 pending.set(el,bounce)
 }
 doc.addEventListener('pointerdown',e=>down(e,e.pointerId),true)
 for(const name of ['pointerup','pointercancel'])doc.addEventListener(name,e=>up(e.pointerId),true)
 doc.addEventListener('keydown',e=>{if(!e.repeat&&['Enter',' '].includes(e.key))down(e,'key')},true)
 doc.addEventListener('keyup',()=>up('key'),true)
 const reset=()=>[...held.keys()].forEach(up)
 doc.defaultView.addEventListener('blur',reset)
 doc.addEventListener('visibilitychange',reset)
}
press5(document)
function landing(){
const clusters=[
 ['01  ·  PERSIAPAN OSCE','Latih keterampilan klinis dari catatan sampai simulasi stasiun.',[1,2,3]],
 ['02  ·  UJIAN & KOMPETENSI','Fokuskan waktu pada topik berbobot tinggi sebelum CBT.',[7,4,8]],
 ['03  ·  JADWAL & RESEP','Atur agenda WITA dan latih penulisan resep berbasis e-Fornas.',[0,5,6]]
]
const metrics=[
 ['60 Kasus','Skenario anamnesis KMS, KSI, KNP',false],
 ['53 Skenario','Latihan suara pasien AI (OSCE Live)',false],
 ['6 Station','Bel asli, soal A4 & checklist NBL 70%',false],
 ['Rp0 · Gratis','Langsung pakai sebagai tamu',true]
]
const faqs=[
 ['Harus punya akun untuk mulai?','Tidak. Pilih “Coba sebagai tamu” untuk langsung membuka semua fitur belajar tanpa mendaftar.'],
 ['Bagaimana cara masuk atau daftar?','Pilih Masuk atau Daftar, lalu lanjutkan dengan akun Google yang sama dengan Latihan Soal. Akun dibuat otomatis jika baru pertama kali masuk.'],
 ['Apakah ada fitur berbayar?','Semua fitur gratis tanpa kartu pembayaran dan tanpa paket berlangganan.'],
 ['Bisa dipakai di HP dan laptop?','Ruang Belajar dirancang optimal untuk layar lebar laptop atau desktop. Di HP, aktifkan mode Situs desktop pada browser untuk membuka seluruh fitur.'],
 ['Di mana progres saya disimpan?','Saat masuk dengan Google, progres CBT, profil, My Calendar, dan Rapor Akademik tersinkron lintas perangkat. Progres tamu tetap tersimpan di browser ini.']
]
const pvTabs=[['dashboard','Dashboard','home'],['osce','OSCE Live','user'],['grade','Rekap nilai','file-text']]
const scTabs=['OSCE Live','Latihan CBT','Generator Resep']
return `<header class="sticky v2-nav"><nav class="row top v2-shell" aria-label="Navigasi utama">${brand}<div class="v2-nav-links"><a href="#fitur">Fitur</a><a href="#cara-kerja">Cara Kerja</a><a href="#faq">FAQ</a></div><div class="v2-nav-actions">${signed?btn('Dashboard','home'):'<button class="btn v2-nav-ghost" data-do="login">Masuk</button><button class="btn primary v2-nav-cta" data-do="guest">Coba gratis</button>'}${theme()}</div></nav></header>
<main class="landing v2-landing">
<section class="v2-hero"><div class="v2-shell v2-hero-inner">
 <button type="button" class="v2-pill" data-do="feature3"><span class="v2-pill-badge">Baru</span><span>60 kasus anamnesis &amp; Simulasi Station OSCE &nbsp;→</span></button>
 <h1>Latihan OSCE sebelum <br>masuk ruang ujian.</h1>
 <p class="v2-hero-sub">Anamnesis pasien AI, simulasi 6 station dengan bel asli, bank soal CBT, dan generator resep e-Fornas dalam satu ruang belajar.</p>
 <div class="v2-hero-ctas">${signed?btn('Buka dashboard &nbsp;→','home'):'<button class="btn primary" data-do="guest">Coba sebagai tamu &nbsp;→</button><button class="btn" data-do="login">Daftar gratis</button>'}</div>
 <div class="v2-window" aria-label="Pratinjau antarmuka Ruang Belajar">
  <div class="v2-win-bar"><div class="v2-dots" aria-hidden="true"><i></i><i></i><i></i></div><div class="v2-url">abanggfaisal.my.id/ruang-belajar</div><span class="v2-win-block">Blok KSI · Sem 5</span></div>
  <div class="v2-win-canvas">
   <div class="v2-mini-side" role="tablist" aria-label="Pratinjau tampilan Ruang Belajar">${pvTabs.map(([id,label,ico])=>`<button type="button" role="tab" aria-selected="${v2PreviewTab===id}" data-v2-preview="${id}" class="${v2PreviewTab===id?'is-active':''}">${icon(ico)}<span>${label}</span></button>`).join('')}<span class="v2-mini-sep" aria-hidden="true"></span><button type="button" class="v2-mini-link" data-do="guest">${icon('book-open')}<span>Fitur belajar</span></button><button type="button" class="v2-mini-link" data-do="calendar">${icon('calendar-day')}<span>My Calendar</span></button></div>
   <div class="v2-mini-main" id="v2PreviewPanel" role="tabpanel">${v2PreviewContent(v2PreviewTab)}</div>
  </div>
 </div>
</div></section>
<div class="v2-shell v2-sections">
 <section class="v2-proof v2-reveal" aria-label="Ringkasan materi">${metrics.map(([val,desc,accent])=>`<div class="v2-metric"><b${accent?' class="is-accent"':''}>${val}</b><span>${desc}</span></div>`).join('')}</section>
 <section id="fitur" class="v2-clusters-sec v2-reveal">
  <div class="v2-sec-head"><div><span class="v2-eyebrow">SEMUA ALAT DI SATU TEMPAT</span><h2>Tiga alur belajar yang saling terhubung</h2></div><a class="materi v2-materi" href="/ruang-belajar/materi/">Jadwal, katalog, dan materi blok &nbsp;→</a></div>
  <div class="v2-clusters">${clusters.map(([label,desc,idxs])=>`<article class="v2-cluster"><span class="v2-eyebrow">${label}</span><p>${desc}</p><div class="v2-cluster-list">${idxs.map(i=>`<button class="v2-tool" data-do="feature${i}">${icon(features[i][2])}<span><b>${features[i][0]}</b><small>${features[i][1]}</small></span>${icon('chevron-right')}</button>`).join('')}</div></article>`).join('')}</div>
 </section>
 <section id="cara-kerja" class="v2-showcase v2-reveal">
  <div class="v2-sec-head"><div><span class="v2-eyebrow">CARA KERJA</span><h2>Pilih kasus, latih langsung, cek yang terlewat</h2></div>
   <div class="v2-tabs" role="tablist" aria-label="Pilih fitur demo"><span class="v2-tab-indicator" aria-hidden="true"></span>${scTabs.map((t,i)=>`<button type="button" role="tab" aria-selected="${v2ShowcaseTab===i}" data-v2-tab="${i}">${t}</button>`).join('')}</div>
  </div>
  <div class="v2-showcase-card" id="v2ShowcasePanel" role="tabpanel">${v2ShowcasePanel(v2ShowcaseTab)}</div>
 </section>
 <section class="faq v2-faq v2-reveal" id="faq"><span class="v2-eyebrow">FAQ</span><h2>Yang sering ditanyakan</h2><div class="v2-faq-list">${faqs.map(([q,a])=>'<details name="faq"><summary><span>'+q+'</span></summary><div class="v2-faq-body"><p>'+a+'</p></div></details>').join('')}</div></section>
 <section class="v2-bottom v2-reveal">
  <div class="v2-cta sky"><h2>Siap latihan satu kasus?</h2><p>Mulai dari anamnesis, lalu cek pertanyaan yang terlewat.</p><div class="v2-hero-ctas"><button class="btn primary" data-do="feature1">Coba Belajar OSCE &nbsp;→</button>${signed?btn('Buka dashboard','home',true):'<button class="btn" data-do="guest">Masuk sebagai tamu</button>'}</div></div>
  <div class="v2-support" role="complementary" aria-label="Traktir kopi"><div><strong>Dukung pembaruan jadwal, latihan soal, dan materi OSCE</strong><p>Dukungan bersifat sukarela · Membantu operasional Ruang Belajar tetap gratis.</p></div><button class="btn" data-do="qris">Traktir kopi via QRIS</button></div>
 </section>
</div></main>${support()}`}
function auth(){
return `<div role="main" class="v2-auth"><header class="v2-auth-top row">${link('‹ &nbsp;Kembali ke beranda','landing')}${theme()}</header>
<section class="v2-auth-card" aria-labelledby="v2AuthHeading">
 <div class="v2-auth-brand">${brand}</div>
 <div class="v2-auth-head"><h1 id="v2AuthHeading">Masuk ke Ruang Belajar</h1><p>Satu akun Google untuk masuk atau mendaftar otomatis.</p></div>
 <ul class="v2-auth-benefits"><li>Progres CBT &amp; OSCE sinkron di HP dan laptop</li><li>My Calendar terhubung dengan Google Calendar</li><li>Rapor Akademik &amp; IPK tersimpan aman di akun</li></ul>
 <button class="btn primary v2-google-btn" data-do="google"><span class="v2-g-badge" aria-hidden="true">G</span><span>Lanjutkan dengan Google</span></button>
 <div class="or">atau</div>
 <div class="v2-auth-guest"><button class="btn v2-btn-full" data-do="guest">Lanjut sebagai tamu</button><small>Progres tamu hanya tersimpan di browser ini.</small></div>
</section>
<div class="v2-auth-legal"><a href="/ruang-belajar/privasi/">Kebijakan Privasi</a><span aria-hidden="true">·</span><button data-do="terms">Ketentuan Penggunaan</button></div></div>`}
const navs=[['home','Dashboard','home'],['features','Fitur belajar','book-open'],['flashcards','Flashcard','cards'],['feature7','Latihan Soal / CBT','book'],['focus','Mode Fokus','cloud-rain'],['calendar','My Calendar','calendar-day'],['grade','Rekap nilai','file-text'],['rank','Leaderboard','trophy'],['messages','Pesan','message']]
const fire43='/study-flame.png'
let visit43
function mark43(){
 const day=Math.floor((Date.now()+28800000)/86400000)
 let old=visit43
 try{old=JSON.parse(localStorage.getItem('rb-streak43:'+(key||'guest')))||old}catch{}
 if(old&&old.day>=day)return visit43=old
 visit43={day,count:old?.day===day-1?old.count+1:1}
 try{localStorage.setItem('rb-streak43:'+(key||'guest'),JSON.stringify(visit43))}catch{}
 return visit43
}
const levels45=[[1,'Jingga',0],[3,'Merah',-19],[10,'Emas',15],[15,'Hijau',93],[30,'Toska',137],[100,'Biru',183],[200,'Ungu',235],[365,'Aurora',285]]
function flame45(l){return `<img class="flame45 ${l[0]===365?'aurora45':''}" style="--h:${l[2]}deg" alt="" src="${fire43}">`}
function level45(n){return levels45.filter(l=>l[0]<=n).at(-1)}
function streak43(){const n=visitBoard?.self?.streak||mark43().count,l=level45(n);return `<button class="streak43" data-do="streak45" aria-label="Streak ${n} hari, lihat tingkatan" title="${l[1]} · ${n} hari berturut-turut">${flame45(l)}${n}</button>`}
function show45(){
const n=visitBoard?.self?.streak||mark43().count,l=level45(n),next=levels45.find(x=>x[0]>n)
popup('Streak kunjungan',`<section class="fire45"><div>${flame45(l)}<strong>${n} hari</strong></div><p>${next?`${next[0]-n} hari lagi menuju api ${next[1].toLowerCase()}.`:'Setahun penuh! Api auroramu menyala.'}</p></section>
<div class="levels45">${levels45.map(x=>`<div class="${x===l?'now45':''}">${flame45(x)}<b>${x[0]} hari</b><small>${x[1]}</small></div>`).join('')}</div>
<small>Kunjungi Ruang Belajar setiap hari. Hari aktif berganti pukul 00.00 WITA.</small>
${btn('Lanjut belajar','close')}`)

}
function tools45(){
 const items=[
  ['updates45','Pembaruan · v1.1.0','feather',false],
  ['request46','Ajukan usulan','plus',!signed],
  ['feedback45','Kritik dan saran','pencil',!signed],
  ['qris','Traktir admin kopi','coffee',false]
 ]
 return `<div class="v2-side-tools">${items.map(([id,label,ico,locked])=>locked
  ?`<button class="tool45 v2-side-tool is-locked" title="${label}" aria-label="${label} · Masuk dengan Google untuk membuka" data-unlock="${id}">${icon(ico)}<span>${label}</span><span class="v2-lock-ic" aria-hidden="true">${icon('lock')}</span></button>`
  :`<button class="tool45 v2-side-tool" title="${label}" aria-label="${label}" data-do="${id}">${icon(ico)}<span>${label}</span></button>`
 ).join('')}</div>`
}
let googlePicture='', visitBoard=null, visitLoad=null
function avatar53(name,picture,cls='profile-avatar'){
 const raw=String(name||'').trim()
 const first=raw?(typeof Intl!=='undefined'&&Intl.Segmenter?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(raw)][0]?.segment:Array.from(raw)[0]):'T'
 const initial=esc((first||'T').toUpperCase())
 // Picture URLs come from the Google profile returned by the account endpoint.
 const src=typeof picture==='string'&&/^https:\/\/lh\d+\.googleusercontent\.com\//.test(picture)?picture:''
 return `<span class="${cls}" aria-hidden="true"><b>${initial}</b>${src?`<img alt="" referrerpolicy="no-referrer" src="${esc(src)}">`:''}</span>`
}
document.addEventListener('error',e=>{if(e.target.matches?.('.profile-avatar img'))e.target.remove()},true)
/* ==========================================================================
   V3 · Leaderboard, Profil Publik & Katalog, Mode Fokus (Hujan), Flashcard
   ========================================================================== */
const V3_BANNERS=[
 {id:'orbit-bumi',name:'Orbit Bumi',group:'Kosmos',src:'/study-banners/orbit-bumi.webp',req:'Gratis · Default',unlock:()=>true},
 {id:'galaksi-nebula',name:'Galaksi Nebula',group:'Kosmos',src:'/study-banners/galaksi-nebula.webp',req:'Gratis',unlock:()=>true},
 {id:'monitor-ekg',name:'Monitor EKG Klinis',group:'Kedokteran',src:'/study-banners/monitor-ekg.webp',req:'Gratis',unlock:()=>true},
 {id:'anatomi-tengkorak',name:'Anatomi Tengkorak',group:'Kedokteran',src:'/study-banners/anatomi-tengkorak.webp',req:'Lulus 1 OSCE / Gratis',unlock:()=>true}
]
const V3_FRAMES=[
 {id:'none',name:'Tanpa Frame',group:'Dasar',req:'Default',unlock:()=>true,prog:()=>''},
 {id:'telinga-kucing',name:'Telinga Kucing',group:'Fokus & Fun',req:'Gratis',unlock:()=>true,prog:()=>''},
 {id:'orbit-saturnus',name:'Orbit Saturnus',group:'Kosmos',req:'Gratis',unlock:()=>true,prog:()=>''},
 {id:'stetoskop',name:'Stetoskop Klinis',group:'Kedokteran',req:'Gratis',unlock:()=>true,prog:()=>''},
 {id:'headphone',name:'Headphone Fokus',group:'Fokus & Fun',req:'Fokus 5 jam',unlock:s=>(s?.focusMinutes||0)>=300,prog:s=>`${fmtMins(s?.focusMinutes||0)} / 5j`},
 {id:'api-streak',name:'Api Streak 30h',group:'Streak & Energi',req:'Streak 30 hari',unlock:s=>(s?.streak||0)>=30,prog:s=>`${s?.streak||0} / 30 hari`},
 {id:'ki-petir',name:'Ki Energy Petir',group:'Streak & Energi',req:'Fokus 10 jam',unlock:s=>(s?.focusMinutes||0)>=600,prog:s=>`${fmtMins(s?.focusMinutes||0)} / 10j`},
 {id:'ekg-maroon',name:'EKG Maroon',group:'Kedokteran',req:'3 Deck Publik',unlock:s=>(s?.publicDecks||0)>=3,prog:s=>`${s?.publicDecks||0} / 3 deck`},
 {id:'mahkota-koroner',name:'Mahkota Koroner',group:'Kedokteran',req:'5 Deck Publik',unlock:s=>(s?.publicDecks||0)>=5,prog:s=>`${s?.publicDecks||0} / 5 deck`}
]
const V3_BADGES=[
 {id:'api-7',label:'Streak 7 Hari',icon:'flame',tone:'amber',req:'Capai streak 7 hari',unlock:s=>(s?.streak||0)>=7},
 {id:'api-14',label:'Streak 14 Hari',icon:'flame',tone:'orange',req:'Capai streak 14 hari',unlock:s=>(s?.streak||0)>=14},
 {id:'api-30',label:'Streak 30 Hari',icon:'flame',tone:'rose',req:'Capai streak 30 hari',unlock:s=>(s?.streak||0)>=30},
 {id:'morning',label:'Morning Person',icon:'sunrise',tone:'sky',req:'Selesaikan 1 sesi Mode Fokus sebelum 06.00 WITA',unlock:s=>Array.isArray(s?.unlockedBadges)&&s.unlockedBadges.includes('morning')},
 {id:'night',label:'Night Person',icon:'moon',tone:'indigo',req:'Selesaikan 1 sesi Mode Fokus setelah 23.00 WITA',unlock:s=>Array.isArray(s?.unlockedBadges)&&s.unlockedBadges.includes('night')},
 {id:'fokus-5h',label:'Fokus 5+ Jam',icon:'clock',tone:'cyan',req:'Kumpulkan total 5 jam di Mode Fokus',unlock:s=>(s?.focusMinutes||0)>=300},
 {id:'osce-1',label:'Aktif 3 Hari',icon:'award',tone:'blue',req:'Aktif belajar minimal 3 hari',unlock:s=>(s?.visits||0)>=3},
 {id:'contrib-1',label:'Kontributor Deck',icon:'cards',tone:'teal',req:'Publikasikan 1 deck flashcard ke Komunitas',unlock:s=>(s?.publicDecks||0)>=1},
 {id:'contrib-3',label:'3+ Deck Publik',icon:'trophy',tone:'gold',req:'Publikasikan 3 deck flashcard ke Komunitas',unlock:s=>(s?.publicDecks||0)>=3}
]
const V3_TITLES=['Mahasiswa Preklinik','Co-Ass / Koas','Dokter Umum','Pejuang OSCE','Fokus Hunter','Kontributor Komunitas']
const V3_ADMIN_DECKS=[
 {id:'admin-ksi-kusta',title:'Kusta (Lepra) & Reaksi Kusta',category:'KSI',author:'Admin · Faisal',visibility:'public',cardCount:6,learnersCount:128,cards:[
  {front:'Sebutkan 3 tanda kardinal Kusta menurut pedoman WHO & PNPK Kemenkes RI.',back:'1. Lesi kulit hipopigmentasi/eritema disertai hilangnya sensasi (anestesi).\n2. Penebalan saraf tepi disertai gangguan fungsi saraf.\n3. Ditemukan BTA positif pada kerokan jaringan kulit (slit skin smear).'},
  {front:'Kapan Kusta diklasifikasikan sebagai tipe MB (Multibasiler)?',back:'Bila ditemukan >5 lesi kulit, >1 gangguan saraf tepi, atau hasil pemeriksaan BTA (slit skin smear) positif.'},
  {front:'Sebutkan regimen MDT-PB dewasa (lama pengobatan & komponen).',back:'Selama 6 bulan (6–9 bulan): Rifampisin 600 mg/bulan (supervisi) + Dapson 100 mg/hari (mandiri).'},
  {front:'Sebutkan regimen MDT-MB dewasa.',back:'Selama 12 bulan (12–18 bulan): Rifampisin 600 mg/bulan + Klofazimin 300 mg/bulan (supervisi), serta Dapson 100 mg/hari + Klofazimin 50 mg/hari (mandiri).'},
  {front:'Bedakan Reaksi Kusta Tipe 1 (Reversal) dan Tipe 2 (ENL).',back:'Tipe 1 (hipersensitivitas tipe IV): lesi lama menjadi eritema/edema/hangat, neuritis akut. Tipe 2 (tipe III/ENL): nodul subkutan nyeri baru, demam, artralgia, gejala sistemik.'},
  {front:'Saraf tepi tersering yang diraba pada skrining Kusta di OSCE?',back:'N. auricularis magnus, N. ulnaris, N. medianus, N. radialis, N. peroneus communis, dan N. tibialis posterior.'}
 ]},
 {id:'admin-ksi-tht',title:'THT-BKL High-Yield OSCE',category:'KSI',author:'Admin · Faisal',visibility:'public',cardCount:5,learnersCount:94,cards:[
  {front:'Sebutkan 4 stadium Otitis Media Akut (OMA) yang tampak pada otoskopi.',back:'1. Oklusi tuba (retraksi MT)\n2. Hiperemis (MT merah & edema)\n3. Supurasi (MT menonjol/bulging)\n4. Perforasi (sekret keluar)\n5. Resolusi.'},
  {front:'Interpretasi uji Rinne dan Weber pada tuli konduktif telinga kanan.',back:'Rinne kanan negatif (BC > AC), Rinne kiri positif. Weber lateralisasi ke telinga kanan (yang sakit).'},
  {front:'Tatalaksana awal benda asing baterai kancing di telinga/hidung?',back:'Kegawatdaruratan! Ekstraksi segera tanpa irigasi air (mencegah nekrosis listrik/kimia) dan rujuk Sp.THT-KL bila sulit.'},
  {front:'Trias klasik Rhinosinusitis Akut Bakterialis menurut panduan klinis?',back:'Gejala persisten >=10 hari tanpa perbaikan, atau gejala berat (>=39°C + sekret purulen >=3 hari), atau double sickening.'},
  {front:'Manuver diagnostik standar untuk BPPV kanal semisirkularis posterior?',back:'Uji Dix-Hallpike (positif bila muncul nistagmus torsional-upbeat disertai vertigo setelah periode laten).'}
 ]},
 {id:'admin-mp2-riset',title:'Metodologi Riset & SKDI',category:'MP II',author:'Admin · Faisal',visibility:'public',cardCount:4,learnersCount:72,cards:[
  {front:'Apa arti Tingkat Kemampuan SKDI 4A?',back:'Lulusan dokter mampu membuat diagnosis klinik dan melakukan penatalaksanaan penyakit tersebut secara mandiri dan tuntas.'},
  {front:'Bedakan Sensitivitas dan Spesifisitas uji diagnostik.',back:'Sensitivitas: TP / (TP + FN) — baik untuk skrining (rule out, SnNout). Spesifisitas: TN / (TN + FP) — baik untuk konfirmasi (rule in, SpPin).'},
  {front:'Desain studi mana yang tepat untuk menghitung Odds Ratio (OR)?',back:'Studi Kasus-Kontrol (Case-Control), karena berangkat dari efek/penyakit lalu menelusuri paparan ke belakang.'},
  {front:'Operator Boolean mana yang mempersempit hasil pencarian PubMed?',back:'AND — mewajibkan kedua kata kunci muncul bersamaan dalam artikel.'}
 ]}
]

let v3LbTab='active', v3LbPeriod='week', v3LbData=null, v3LbLoading=false
let v3SelfCustom={banner:'orbit-bumi',frame:'none',title:'Mahasiswa Preklinik',bio:'',pinnedBadges:[],showInLeaderboard:true,presenceMode:'online',status:'online'}
let v3CustomDraft=null, v3CustomLoaded=false, v3CatalogFilter='all'
let v3UnreadCount=0, v3PresenceTimer=0, v3ChatOpen=false, v3ChatPeer=null, v3ChatThreads=[], v3ChatMessages=[], v3ChatLoading=false, v3ChatPollTimer=0, v3ChatReturnEl=null, v3ProfileMenuOpen=false
let v3Focus={mode:'pomodoro',focusMin:25,breakMin:5,targetSessions:4,autoBreak:true,phase:'focus',remaining:25*60,running:false,endAt:0,sessionsDone:0,todayMinutes:0,todaySessions:0,weekMinutes:0,weekRank:1,rainAnim:true,rainSoundOn:false,rainProfile:'drizzle',rainVolume:0.35,fullscreen:false}
let v3FocusTick=0, v3RainCtx=null, v3RainRaf=0, v3Audio=null
let v3FcTab='admin', v3FcMyDecks=[], v3FcCommunityDecks=[], v3FcActiveDeck=null, v3FcIdx=0, v3FcFlipped=false, v3FcProgress={}, v3EditorDeck=null, v3EditorSaveTimer=0, v3EditorStatus=''
try{const savedFc=JSON.parse(localStorage.getItem('rb-v3-fc-progress')||'{}');if(savedFc&&typeof savedFc==='object')v3FcProgress=savedFc}catch{}
try{const savedCustom=JSON.parse(localStorage.getItem('rb-v3-custom')||'null');if(savedCustom)v3SelfCustom={...v3SelfCustom,...savedCustom}}catch{}

const bannerSrc=id=>(V3_BANNERS.find(b=>b.id===id)||V3_BANNERS[0]).src
const badgeById=id=>V3_BADGES.find(b=>b.id===id)
const fmtMins=m=>{const n=Math.max(0,Math.round(m||0)),h=Math.floor(n/60),r=n%60;return h?`${h.toLocaleString('id-ID')}j ${String(r).padStart(2,'0')}m`:`${r}m`}

function v3AvatarLayers(frame){
 if(!frame||frame==='none')return {back:'',front:''}
 if(frame==='api-streak')return {
  back:`<span class="v3-deco v3-deco-back v3-deco-fire-back" aria-hidden="true"><svg viewBox="0 0 100 100"><path class="f1" d="M50 4c8 12 19 14 23 28 7-7 15 3 13 18 5 11-2 29-15 38-9 6-33 6-42 0C16 79 9 61 14 50c-2-15 6-25 13-18 4-14 15-16 23-28z" fill="url(#v3g-fire)"/></svg></span>`,
  front:`<span class="v3-deco v3-deco-front v3-deco-fire-front" aria-hidden="true"><svg viewBox="0 0 100 100"><path class="f-rim" d="M18 66c4 15 16 24 32 24s28-9 32-24c-5 10-16 16-32 16s-27-6-32-16z" fill="#fb923c" opacity=".92"/></svg><i class="ember e1"></i><i class="ember e2"></i><i class="ember e3"></i></span>`
 }
 if(frame==='ki-petir')return {
  back:`<span class="v3-deco v3-deco-back v3-deco-ki-back" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M50 2l8 16 18-7-5 18 20 5-14 13 15 12-18 4 8 18-19-6-6 18-10-15-17 9 4-19-19-4 13-13-14-14 19-3-5-18 17 8z" fill="rgb(2 132 199 / 45%)" stroke="#38bdf8" stroke-width="2.6" stroke-linejoin="round"/></svg></span>`,
  front:`<span class="v3-deco v3-deco-front v3-deco-ki-front" aria-hidden="true"><svg viewBox="0 0 100 100"><path class="bolt b1" d="M84 14L72 30h9L68 48" fill="none" stroke="#facc15" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path class="bolt b2" d="M18 86l12-16h-9l13-18" fill="none" stroke="#7dd3fc" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`
 }
 if(frame==='headphone')return {
  back:`<span class="v3-deco v3-deco-back v3-deco-hp-back" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M14 52C14 19 30 6 50 6s36 13 36 46" fill="none" stroke="#b4d9fc" stroke-width="7.5" stroke-linecap="round"/></svg></span>`,
  front:`<span class="v3-deco v3-deco-front v3-deco-hp-front" aria-hidden="true"><svg viewBox="0 0 100 100"><rect x="4" y="40" width="15" height="28" rx="7.5" fill="#1e3a8a" stroke="#b4d9fc" stroke-width="2.8"/><rect x="81" y="40" width="15" height="28" rx="7.5" fill="#1e3a8a" stroke="#b4d9fc" stroke-width="2.8"/><path class="w1" d="M-2 46v16" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/><path class="w2" d="M102 46v16" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/></svg></span>`
 }
 if(frame==='telinga-kucing')return {
  back:`<span class="v3-deco v3-deco-back v3-deco-cat-back" aria-hidden="true"><svg viewBox="0 0 100 100"><g class="ear ear-l"><path d="M16 32L18 4l22 14z" fill="#0f172a" stroke="#b4d9fc" stroke-width="2.8" stroke-linejoin="round"/><path d="M20 27L21 11l13 9z" fill="#f472b6"/></g><g class="ear ear-r"><path d="M84 32L82 4L60 18z" fill="#0f172a" stroke="#b4d9fc" stroke-width="2.8" stroke-linejoin="round"/><path d="M80 27L79 11L66 20z" fill="#f472b6"/></g></svg></span>`,
  front:''
 }
 if(frame==='orbit-saturnus')return {
  back:`<span class="v3-deco v3-deco-back v3-deco-saturn-back" aria-hidden="true"><svg viewBox="0 0 100 100"><g transform="rotate(-22 50 50)"><path d="M 3 50 A 47 16 0 0 1 97 50" fill="none" stroke="url(#v3g-saturn-back)" stroke-width="5.2" stroke-linecap="round"/><path d="M 10 50 A 40 12.5 0 0 1 90 50" fill="none" stroke="#c7d2fe" stroke-width="1.3" opacity=".55"/></g></svg></span>`,
  front:`<span class="v3-deco v3-deco-front v3-deco-saturn-front" aria-hidden="true"><svg viewBox="0 0 100 100"><g transform="rotate(-22 50 50)"><path d="M 97 50 A 47 16 0 0 1 3 50" fill="none" stroke="url(#v3g-saturn-front)" stroke-width="5.2" stroke-linecap="round"/><path d="M 90 50 A 40 12.5 0 0 1 10 50" fill="none" stroke="#e0f2fe" stroke-width="1.4" opacity=".8"/><circle class="moon" cx="81" cy="62" r="4.8" fill="#f0f9ff" stroke="#38bdf8" stroke-width="1.8"/></g><circle class="saturn-star" cx="16" cy="24" r="2.2" fill="#e0f2fe" opacity=".85"/></svg></span>`
 }
 if(frame==='stetoskop')return {
  back:'',
  front:`<span class="v3-deco v3-deco-front v3-deco-steth-front" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M 18 40 C 12 62, 26 84, 50 84 C 66 84, 78 76, 82 64" fill="none" stroke="#334155" stroke-width="7.2" stroke-linecap="round"/><path d="M 18 40 C 12 62, 26 84, 50 84 C 66 84, 78 76, 82 64" fill="none" stroke="#93c5fd" stroke-width="3.6" stroke-linecap="round"/><path d="M 18 40 C 12 31, 10 24, 13 18" fill="none" stroke="#cbd5e1" stroke-width="3.2" stroke-linecap="round"/><path d="M 18 40 C 23 30, 26 24, 24 16" fill="none" stroke="#cbd5e1" stroke-width="3.2" stroke-linecap="round"/><circle cx="13" cy="18" r="3" fill="#0f1b47" stroke="#e2e8f0" stroke-width="1.8"/><circle cx="24" cy="16" r="3" fill="#0f1b47" stroke="#e2e8f0" stroke-width="1.8"/><circle cx="18" cy="40" r="3.4" fill="#cbd5e1" stroke="#334155" stroke-width="1.2"/><circle cx="83" cy="59" r="9.8" fill="#0f1b47" stroke="#e2e8f0" stroke-width="2.6"/><circle class="steth-dot" cx="83" cy="59" r="4.2" fill="#34d399"/></svg></span>`
 }
 if(frame==='ekg-maroon')return {
  back:`<span class="v3-deco v3-deco-back v3-deco-ekg-back" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#9f1239" stroke-width="5"/><circle cx="50" cy="50" r="46" fill="none" stroke="#f43f5e" stroke-width="1.8" opacity=".9"/></svg></span>`,
  front:`<span class="v3-deco v3-deco-front v3-deco-ekg-front" aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M2 88h20l6-10 7 18 8-26 6 22 6-5h43" fill="none" stroke="#881337" stroke-width="5.8" stroke-linecap="round" stroke-linejoin="round"/><path class="ekg-line" d="M2 88h20l6-10 7 18 8-26 6 22 6-5h43" fill="none" stroke="#fb7185" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" pathLength="100"/></svg></span>`
 }
 if(frame==='mahkota-koroner')return {
  back:'',
  front:`<span class="v3-deco v3-deco-front v3-deco-crown" aria-hidden="true"><svg viewBox="0 0 100 100"><g class="crown-body"><path d="M20 78L15 36l22 18L50 18l13 36 22-18-5 42z" fill="url(#v3g-crown)" stroke="#fef08a" stroke-width="2.6" stroke-linejoin="round"/><rect x="20" y="76" width="60" height="12" rx="6" fill="#ca8a04"/><circle class="crown-gem" cx="50" cy="58" r="7.5" fill="#be123c" stroke="#fda4af" stroke-width="2"/></g></svg></span>`
 }
 return {back:'',front:''}
}
function v3StatusMeta(status,lastSeen){
 const st=['online','focus','idle','offline'].includes(status)?status:'offline'
 if(st==='online')return {st,label:'Online',short:'Online'}
 if(st==='focus')return {st,label:'Sedang Fokus',short:'Fokus'}
 if(st==='idle')return {st,label:'Idle',short:'Idle'}
 if(lastSeen&&Number(lastSeen)>0){
  const mins=Math.max(1,Math.floor((Date.now()-Number(lastSeen))/60000))
  const ago=mins<60?`${mins}m lalu`:mins<1440?`${Math.floor(mins/60)}j lalu`:`${Math.floor(mins/1440)}h lalu`
  return {st:'offline',label:`Offline · aktif ${ago}`,short:'Offline'}
 }
 return {st:'offline',label:'Offline',short:'Offline'}
}
function v3TimeAgo(ts){
 const num=Number(ts||0)
 if(!num)return ''
 const d=Math.max(0,Math.floor((Date.now()-num)/1000))
 if(d<60)return 'Baru saja'
 if(d<3600)return `${Math.floor(d/60)}m`
 if(d<86400)return `${Math.floor(d/3600)}j`
 return new Date(num).toLocaleDateString('id-ID',{day:'numeric',month:'short'})
}
function v3MsgClock(ts){
 return new Date(Number(ts||Date.now())+28800000).toISOString().slice(11,16)
}
function framedAvatar(name,picture,frame='none',cls='profile-avatar',status=''){
 const f=frame||'none'
 const l=v3AvatarLayers(f)
 const dot=status?`<span class="v3-status-dot st-${esc(status)}" title="${esc(v3StatusMeta(status).short)}" aria-hidden="true"></span>`:''
 const aria=status?` role="img" aria-label="${esc(name)}, ${esc(v3StatusMeta(status).short)}"`:''
 return `<span class="v3-avatar-wrap v3-frame-${esc(f)} ${cls==='lg'?'is-lg':''}"${aria}>${l.back}${avatar53(name,picture,cls==='lg'?'profile-avatar lg':'profile-avatar')}${l.front}${dot}</span>`
}
function badgeCoins(ids,max=3){
 const list=(ids||[]).map(badgeById).filter(Boolean).slice(0,max)
 if(!list.length)return ''
 return `<span class="v3-badge-tray">${list.map(b=>`<span class="v3-coin tone-${b.tone}" title="${esc(b.label)}" aria-label="${esc(b.label)}">${icon(b.icon)}</span>`).join('')}</span>`
}

/* ---- Leaderboard (renamed from Peringkat) ---- */
async function loadLeaderboardV3(tab=v3LbTab,period=v3LbPeriod){
 v3LbTab=tab;v3LbPeriod=period;v3LbLoading=true
 const account=key
 try{
  const res=await fetch(`${accountPath}/leaderboard?tab=${encodeURIComponent(tab)}&period=${encodeURIComponent(period)}`,{cache:'no-store'})
  if(!res.ok)throw Error()
  const data=await res.json()
  if(account===key){
   v3LbData=data
   if(data.self)visitBoard={self:data.self,rows:data.rows}
  }
 }catch{
  if(account===key)v3LbData={error:true,rows:[]}
 }finally{
  v3LbLoading=false
  if(account===key&&route==='rank')render()
 }
}
function rank53(){
 const data=v3LbData
 const tabs=[['active','Paling Aktif'],['focus','Mode Fokus'],['contrib','Paling Berkontribusi (Flashcard)']]
 const periodSel=v3LbTab==='focus'?`<select id="v3LbPeriod" class="v3-select" aria-label="Filter periode"><option value="week"${v3LbPeriod==='week'?' selected':''}>Minggu ini</option><option value="all"${v3LbPeriod==='all'?' selected':''}>Sepanjang waktu</option></select>`:''
 const header=`<div class="row v2-page-head"><div><h1>Leaderboard</h1><p>Pengguna yang login Google tampil otomatis. Klik baris mana saja untuk melihat profil &amp; kontribusi teman.</p></div>${periodSel}</div>
 <nav class="tabs43 v3-tabs" aria-label="Kategori leaderboard">${tabs.map(([id,lbl])=>`<button data-do="lbTab-${id}" aria-current="${v3LbTab===id}">${lbl}</button>`).join('')}</nav>`
 if(!data&&v3LbLoading)return `<section class="wide46 board46 v2-inner-page">${header}<p role="status">Memuat leaderboard…</p></section>`
 if(!data||data.error)return `<section class="wide46 board46 v2-inner-page">${header}<p>Leaderboard belum bisa dimuat. Periksa koneksi dan coba lagi.</p>${btn('Coba lagi','lbRetry')}</section>`
 const fmtInt=n=>Number(n||0).toLocaleString('id-ID')
 const metricVal=r=>v3LbTab==='focus'?fmtMins(r.focusMinutes):v3LbTab==='contrib'?`${fmtInt(r.publicDecks)} deck`:`${fmtInt(r.visits)} hari`
 const metricSub=r=>v3LbTab==='focus'?`${r.streak} hari streak · ${r.publicDecks} deck`:v3LbTab==='contrib'?`${fmtInt(r.publicCards)} kartu · ${fmtInt(r.learners)} pelajar`:`${r.streak} hari streak · ${fmtMins(r.focusMinutes)} fokus`
 const colHead=v3LbTab==='focus'?'Total Fokus':v3LbTab==='contrib'?'Kontribusi':'Hari Aktif'
 const top3=(data.rows||[]).slice(0,3)
 const podium=top3.length?`<div class="v2-podium v3-podium" aria-label="Tiga besar leaderboard">${top3.map((r,i)=>`<button type="button" class="v2-podium-card v3-podium-btn${i===0?' is-first':''}${r.self?' is-self':''}" data-open-profile="${esc(r.name)}"><div class="v2-podium-top"><span class="v2-rank-badge">#${i+1}</span>${badgeCoins(r.badges,3)}</div><div class="v2-podium-user">${framedAvatar(r.name,r.picture,r.frame,'profile-avatar',r.status||'offline')}<div><strong title="@${esc(r.name)}">@${esc(r.name)}${r.self?' · Kamu':''}</strong><small>${metricVal(r)}</small></div></div><span class="v3-podium-meta">${metricSub(r)}</span></button>`).join('')}</div>`:''
 const rest=(data.rows||[])
 const body=rest.map((r,i)=>`<tr class="${r.self?'self46':''} v3-lb-row" data-open-profile="${esc(r.name)}" tabindex="0" role="button" aria-label="Lihat profil @${esc(r.name)}"><td>#${i+1}</td><td><span class="rank-person">${framedAvatar(r.name,r.picture,r.frame,'profile-avatar',r.status||'offline')}<span class="v3-lb-name"><strong title="@${esc(r.name)}">@${esc(r.name)}${r.self?' · Kamu':''}</strong><small>${esc(r.uni||r.title)}</small></span></span></td><td>${badgeCoins(r.badges,3)||'<span class="muted">—</span>'}</td><td class="v3-num">${metricVal(r)}</td><td class="v3-num">${r.streak?flame45(level45(r.streak)):''} ${fmtInt(r.streak)} hari</td></tr>`).join('')
 const pub=data.self?.publish!==0
 const privacyBar=`<div class="row v2-rank-foot v3-privacy-bar"><p>${pub?'Profilmu saat ini tampil di Leaderboard. Kamu bisa menyembunyikannya kapan saja.':'Profilmu saat ini disembunyikan dari pengguna lain (mode privat).'}</p>${btn(pub?'Sembunyikan profil saya':'Tampilkan profil saya','lbTogglePrivacy',true)}</div>`
 return `<section class="wide46 board46 v2-inner-page">${header}${podium}
 <div class="card43 rank-table"><table aria-label="Leaderboard Ruang Belajar"><thead><tr><th>Posisi</th><th>Pengguna</th><th>Badge</th><th>${colHead}</th><th>Streak</th></tr></thead><tbody>${body||'<tr><td colspan="5">Belum ada pengguna yang tampil.</td></tr>'}</tbody></table></div>
 ${privacyBar}</section>`
}

/* ---- Profil Publik Modal & Katalog Dekorasi/Banner ---- */
async function openPublicProfile(username){
 popup('Profil Publik','<p role="status">Memuat profil @'+esc(username)+'…</p>')
 modal.classList.add('v3-profile-dialog')
 let p=null
 try{
  const res=await fetch(`${accountPath}/profile?user=${encodeURIComponent(username)}`,{cache:'no-store'})
  if(!res.ok)throw Error()
  p=await res.json()
 }catch{
  const fallback=(v3LbData?.rows||[]).find(r=>r.name===username)
  if(fallback)p={isSelf:fallback.self,username:fallback.name,uni:fallback.uni,picture:fallback.picture,banner:fallback.banner,frame:fallback.frame,title:fallback.title,pinnedBadges:fallback.badges,stats:{visits:fallback.visits,streak:fallback.streak,focusMinutes:fallback.focusMinutes,publicDecks:fallback.publicDecks},publicDecks:[]}
 }
 if(!modal.open)return
 if(!p){modal.innerHTML=`<div class="row v2-modal-head"><h3>Profil tidak tersedia</h3><button class="v2-unlock-x" data-do="close" aria-label="Tutup">${icon('x')}</button></div><p>Profil ini disembunyikan atau tidak ditemukan.</p>`;return}
 const decksHtml=(p.publicDecks||[]).length
  ?(p.publicDecks||[]).map(d=>`<button type="button" class="v3-prof-deck" data-study-deck="${esc(d.id)}"><div><strong>${esc(d.title)}</strong><small>${esc(d.category)} · ${d.cardCount} kartu · ${d.learnersCount||0} pelajar</small></div><span>Pelajari →</span></button>`).join('')
  :'<p class="muted">Belum ada deck flashcard publik.</p>'
 const rankPos=(v3LbData?.rows||[]).findIndex(r=>r.name===p.username)
 const rankPill=rankPos>=0?`<span class="v3-rank-pill">#${rankPos+1} ${v3LbTab==='focus'?'Fokus':v3LbTab==='contrib'?'Kontributor':'Aktif'}</span>`:''
 const activeFrame=p.frame||'none'
 const stMeta=v3StatusMeta(p.status||'offline',p.lastSeen)
 modal.innerHTML=`<div class="v3-prof-card v3-live-preview" data-frame="${esc(activeFrame)}">
  <div class="v3-prof-banner" style="background-image:url(${bannerSrc(p.banner)})">
   <span class="v3-banner-pill">${esc((V3_BANNERS.find(b=>b.id===p.banner)||V3_BANNERS[0]).name)}</span>
   <button type="button" class="v3-prof-close" data-do="close" aria-label="Tutup">${icon('x')}</button>
  </div>
  <div class="v3-prof-overlap">
   ${framedAvatar(p.username,p.picture,activeFrame,'lg',stMeta.st)}
   <div class="v3-prof-tray">${badgeCoins(p.pinnedBadges,3)}${rankPill}${p.isSelf?'<button type="button" class="btn v3-edit-btn" data-do="openCustomize">'+icon('sparkles')+'<span>Edit tampilan</span></button>':'<button type="button" class="btn primary v3-edit-btn" data-open-chat="'+esc(p.username)+'">'+icon('message')+'<span>Kirim Pesan</span></button>'}</div>
  </div>
  <div class="v3-prof-body">
   <div class="v3-prof-id"><div class="v3-prof-name-row"><h2>@${esc(p.username)}</h2><span class="v3-status-pill st-${stMeta.st}"><i aria-hidden="true"></i><span>${esc(stMeta.label)}</span></span></div><div class="v3-prof-meta"><p class="v3-prof-title">${esc(p.title)}</p>${p.uni?`<p class="v3-prof-uni">${esc(p.uni)}</p>`:''}</div>${p.bio?`<p class="v3-prof-bio">${esc(p.bio)}</p>`:''}</div>
   <div class="v3-prof-stats">
    <div><small>Hari Aktif</small><b>${Number(p.stats?.visits||0).toLocaleString('id-ID')}</b></div>
    <div><small>Total Fokus</small><b>${fmtMins(p.stats?.focusMinutes||0)}</b></div>
    <div><small>Kontribusi Publik</small><b>${Number(p.stats?.publicDecks||0).toLocaleString('id-ID')} deck</b></div>
   </div>
   <div class="v3-prof-contrib"><h3>Kontribusi flashcard di komunitas (${(p.publicDecks||[]).length})</h3><div class="v3-prof-decks">${decksHtml}</div></div>
  </div>
 </div>`
}
modal.addEventListener('close',()=>{modal.classList.remove('v3-profile-dialog')})

async function loadSelfCustom(force=false){
 if(v3CustomLoaded&&!force)return
 try{
  const res=await fetch(accountPath+'/profile',{cache:'no-store'})
  if(res.ok){
   const p=await res.json()
   v3SelfCustom={banner:p.banner||'orbit-bumi',frame:p.frame||'none',title:p.title||'Mahasiswa Preklinik',bio:p.bio||'',pinnedBadges:p.pinnedBadges||[],showInLeaderboard:p.showInLeaderboard!==false,presenceMode:p.presenceMode||'online',status:p.status||'online'}
   v3SelfCustom.stats=p.stats
   v3CustomLoaded=true
   try{localStorage.setItem('rb-v3-custom',JSON.stringify(v3SelfCustom))}catch{}
  }
 }catch{}
 if(!v3CustomDraft||force)v3CustomDraft=structuredClone(v3SelfCustom)
 if(route==='customize'||route==='account')render()
}
function selfStatsForUnlock(d){
 return d?.stats||v3SelfCustom.stats||{visits:visitBoard?.self?.visits||1,streak:visitBoard?.self?.streak||1,focusMinutes:v3Focus.totalMinutes||0,publicDecks:v3FcMyDecks.filter(x=>x.visibility==='public').length,unlockedBadges:[]}
}
function customizeView(){
 const d=v3CustomDraft||structuredClone(v3SelfCustom)
 const stats=selfStatsForUnlock(d)
 const unlockedCount=V3_FRAMES.filter(f=>f.id!=='none'&&f.unlock(stats)).length+V3_BANNERS.filter(b=>b.unlock(stats)).length
 const totalItems=V3_FRAMES.filter(f=>f.id!=='none').length+V3_BANNERS.length
 const decoCards=V3_FRAMES.filter(f=>f.id!=='none')
 const lbChecked=d.showInLeaderboard!==false
 const stMeta=v3StatusMeta(v3SelfCustom.status||'online')
 return header46('Kustomisasi profil',[['Edit profil','account'],['Kustomisasi']])+`
 <section class="wide46 v2-inner-page v3-customize">
  <div class="row v2-page-head"><div><h1>Katalog Dekorasi Avatar &amp; Banner</h1><p>Seluruh item Rp0 — terbuka otomatis dari streak, jam fokus, dan kontribusi belajarmu.</p></div><span class="v2-status-pill is-active">${icon('sparkles')}<span>${unlockedCount} / ${totalItems} Terbuka · Semua Rp0</span></span></div>
  <div class="v3-cust-split">
   <div class="v3-cust-preview v3-live-preview">
    <div class="v3-prof-card is-embedded" data-frame="${esc(d.frame||'none')}">
     <div class="v3-prof-banner" style="background-image:url(${bannerSrc(d.banner)})"><span class="v3-banner-pill">${esc((V3_BANNERS.find(b=>b.id===d.banner)||V3_BANNERS[0]).name)}</span></div>
     <div class="v3-prof-overlap">${framedAvatar(person().username,googlePicture,d.frame,'lg',stMeta.st)}<div class="v3-prof-tray">${badgeCoins(d.pinnedBadges,3)}</div></div>
     <div class="v3-prof-body">
      <div class="v3-prof-id"><div class="v3-prof-name-row"><h2>@${esc(person().username||'Medstud')}</h2><span class="v3-status-pill st-${stMeta.st}"><i aria-hidden="true"></i><span>${esc(stMeta.short)}</span></span></div><div class="v3-prof-meta"><p class="v3-prof-title">${esc(d.title)}</p>${person().uni?`<p class="v3-prof-uni">${esc(person().uni)}</p>`:''}</div>${d.bio?`<p class="v3-prof-bio">${esc(d.bio)}</p>`:''}</div>
      <div class="v3-prof-stats"><div><small>Hari Aktif</small><b>${stats.visits||0}</b></div><div><small>Total Fokus</small><b>${fmtMins(stats.focusMinutes||0)}</b></div><div><small>Deck Publik</small><b>${stats.publicDecks||0}</b></div></div>
     </div>
    </div>
    <div class="card43 v3-cust-settings">
     <label>Title profil<select id="v3TitleSel">${V3_TITLES.map(t=>`<option value="${esc(t)}"${d.title===t?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
     <div><span class="v3-field-label">Badge tampil (${(d.pinnedBadges||[]).length}/3)</span><div class="v3-badge-chips">${V3_BADGES.map(b=>{const ok=b.unlock(stats),on=ok&&(d.pinnedBadges||[]).includes(b.id);return `<button type="button" class="v3-bchip${on?' is-on':''}${ok?'':' is-locked-badge'}" data-toggle-badge="${b.id}" aria-pressed="${on}" aria-label="${esc(b.label)}${ok?'':' · Terkunci: '+esc(b.req)}">${icon(ok?b.icon:'lock')}<span>${esc(b.label)}</span></button>`}).join('')}</div></div>
     <label class="v3-switch-row" for="v3LbShow"><span><strong>Tampilkan profil di Leaderboard</strong><small>Efek animasi otomatis berhenti saat reduced motion aktif.</small></span><span class="v3-toggle-wrap"><input type="checkbox" id="v3LbShow" class="v3-toggle-input"${lbChecked?' checked':''}><span class="v3-toggle-track" aria-hidden="true"><i class="v3-toggle-knob"></i></span></span></label>
     <div class="v3-cust-actions"><button type="button" class="btn primary" data-do="saveCustom">Simpan tampilan</button><button type="button" class="btn" data-do="account">Batal</button></div>
    </div>
   </div>
   <div class="v3-cust-catalog">
    <section class="card43 v3-cat-panel"><div class="v3-cat-head"><h2>Dekorasi Avatar</h2><button type="button" class="v3-reset-frame${(d.frame||'none')==='none'?' is-active':''}" data-pick-frame="none">Tanpa Frame</button></div><div class="v3-frame-grid">${decoCards.map(f=>{const ok=f.unlock(stats),sel=ok&&d.frame===f.id,prog=f.prog(stats);return `<button type="button" class="v3-frame-item${sel?' is-selected':''}${ok?'':' is-locked-item'}" data-pick-frame="${f.id}" aria-label="${esc(f.name)}${ok?'':' · Terkunci ('+esc(f.req)+')'}">${ok?'':'<span class="v3-item-lock" aria-hidden="true">'+icon('lock')+'</span>'}${framedAvatar(person().username||'M',googlePicture,f.id)}<strong>${esc(f.name)}</strong><small>${sel?'Dipakai · '+esc(f.group):ok?'Gratis · Terbuka':esc(f.req)+(prog?' · '+esc(prog):'')}</small></button>`}).join('')}</div></section>
    <section class="card43 v3-cat-panel"><div class="v3-cat-head"><h2>Banner Profil</h2></div><div class="v3-banner-grid">${V3_BANNERS.map(b=>`<button type="button" class="v3-banner-item${d.banner===b.id?' is-selected':''}" data-pick-banner="${b.id}"><span class="v3-banner-thumb" style="background-image:url(${b.src})"></span><strong>${esc(b.name)}</strong><small>${esc(b.group)} · ${d.banner===b.id?'Dipakai':esc(b.req)}</small></button>`).join('')}</div></section>
   </div>
  </div>
 </section>`
}

/* ---- Presence Heartbeat & Direct Messages (Pesan Teman) Drawer ---- */
function updateUnreadBadges(){
 document.querySelectorAll('.v3-unread-pill').forEach(el=>{
  el.textContent=v3UnreadCount>99?'99+':String(v3UnreadCount)
  el.hidden=v3UnreadCount<=0
 })
}
async function pingPresence(explicitMode){
 if(!signed)return
 try{
  const body=explicitMode?{mode:explicitMode}:{}
  const res=await fetch(accountPath+'/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!res.ok)return
  const out=await res.json()
  if(out.mode)v3SelfCustom.presenceMode=out.mode
  if(out.status)v3SelfCustom.status=out.status
  if(typeof out.unreadCount==='number'){
   v3UnreadCount=out.unreadCount
   updateUnreadBadges()
  }
  document.querySelectorAll('.v2-side-user .v3-status-dot').forEach(dot=>{
   dot.className='v3-status-dot st-'+esc(v3SelfCustom.status||'online')
  })
 }catch{}
}
function startPresenceLoop(){
 clearInterval(v3PresenceTimer)
 if(!signed)return
 pingPresence()
 v3PresenceTimer=setInterval(()=>{if(!document.hidden&&signed)pingPresence()},45000)
}
function ensureChatDrawer(){
 let host=$('#v3ChatHost')
 if(host)return host
 host=document.createElement('div')
 host.id='v3ChatHost'
 host.className='v3-chat-host'
 host.hidden=true
 host.innerHTML='<div class="v3-chat-backdrop" data-do="closeChat"></div><section class="v3-chat-drawer" role="dialog" aria-modal="true" aria-label="Pesan Teman"></section>'
 document.body.append(host)
 return host
}
function renderChatDrawer(){
 const host=ensureChatDrawer()
 const drawer=host.querySelector('.v3-chat-drawer')
 if(!v3ChatOpen){host.classList.remove('is-open');setTimeout(()=>{if(!v3ChatOpen)host.hidden=true},200);return}
 host.hidden=false
 requestAnimationFrame(()=>host.classList.add('is-open'))
 if(v3ChatPeer){
  const st=v3StatusMeta(v3ChatPeer.status,v3ChatPeer.lastSeen)
  const msgsHtml=v3ChatLoading&&!v3ChatMessages.length
   ?'<p class="v3-chat-empty" role="status">Memuat percakapan…</p>'
   :v3ChatMessages.length
    ?v3ChatMessages.map(m=>`<div class="v3-bubble ${m.fromSelf?'is-self':'is-peer'}"><p>${esc(m.body)}</p><time class="v3-num">${v3MsgClock(m.createdAt)}</time></div>`).join('')
    :'<div class="v3-chat-empty"><p>Belum ada pesan dengan <strong>@'+esc(v3ChatPeer.username)+'</strong>.</p><small>Sapa temanmu untuk ajak latihan OSCE, CBT, atau diskusi materi. Jangan kirim data pasien asli.</small></div>'
  drawer.innerHTML=`
   <div class="v3-chat-head">
    <button type="button" class="v3-chat-icon-btn" data-do="chatBack" aria-label="Kembali ke daftar pesan">${icon('arrow-left')}</button>
    <button type="button" class="v3-chat-peer-btn" data-open-profile="${esc(v3ChatPeer.username)}">
     ${framedAvatar(v3ChatPeer.username,v3ChatPeer.picture,v3ChatPeer.frame,'profile-avatar',st.st)}
     <span><strong>@${esc(v3ChatPeer.username)}</strong><small class="v3-chat-st st-${st.st}">${esc(st.label)}</small></span>
    </button>
    <button type="button" class="v3-chat-icon-btn" data-do="closeChat" aria-label="Tutup pesan">${icon('x')}</button>
   </div>
   <div class="v3-chat-msgs" id="v3ChatMsgs">${msgsHtml}</div>
   <form class="v3-chat-form" id="v3ChatForm">
    <textarea id="v3ChatInput" rows="1" maxlength="600" placeholder="Tulis pesan ke @${esc(v3ChatPeer.username)}…" aria-label="Tulis pesan"></textarea>
    <button type="submit" class="btn primary v3-chat-send" aria-label="Kirim pesan">${icon('send')}</button>
   </form>`
  const sc=$('#v3ChatMsgs');if(sc)sc.scrollTop=sc.scrollHeight
  const form=$('#v3ChatForm'),inp=$('#v3ChatInput')
  if(form&&inp){
   inp.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();form.requestSubmit()}}
   form.onsubmit=async e=>{
    e.preventDefault()
    const text=(inp.value||'').trim()
    if(!text||!v3ChatPeer)return
    inp.value=''
    const temp={id:'tmp-'+Date.now(),fromSelf:true,body:text,createdAt:Date.now(),read:false}
    v3ChatMessages.push(temp)
    renderChatDrawer()
    $('#v3ChatInput')?.focus()
    try{
     const r=await fetch(accountPath+'/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({to:v3ChatPeer.username,body:text})})
     if(!r.ok){
      v3ChatMessages=v3ChatMessages.filter(m=>m.id!==temp.id)
      showCalToast(r.status===429?'Terlalu cepat mengirim pesan. Tunggu sebentar.':'Pesan gagal terkirim.',false)
      renderChatDrawer();return
     }
     const out=await r.json()
     if(out.message){const i=v3ChatMessages.findIndex(m=>m.id===temp.id);if(i>=0)v3ChatMessages[i]=out.message}
     loadChatThreads(true)
    }catch{
     v3ChatMessages=v3ChatMessages.filter(m=>m.id!==temp.id)
     showCalToast('Pesan gagal terkirim. Periksa koneksi.',false)
     renderChatDrawer()
    }
   }
  }
  return
 }
 const listHtml=v3ChatLoading&&!v3ChatThreads.length
  ?'<p class="v3-chat-empty" role="status">Memuat percakapan…</p>'
  :v3ChatThreads.length
   ?v3ChatThreads.map(t=>{
    const st=v3StatusMeta(t.status,t.lastSeen)
    return `<button type="button" class="v3-thread-row" data-open-chat="${esc(t.username)}">${framedAvatar(t.username,t.picture,t.frame,'profile-avatar',st.st)}<span class="v3-thread-copy"><strong>@${esc(t.username)}</strong><small>${t.fromSelf?'Kamu: ':''}${esc(t.lastBody)}</small></span><span class="v3-thread-meta"><time>${v3TimeAgo(t.lastAt)}</time>${t.unreadCount?`<b class="v3-num">${t.unreadCount}</b>`:''}</span></button>`
   }).join('')
   :'<div class="v3-chat-empty"><p>Belum ada percakapan.</p><small>Buka <strong>Leaderboard</strong> lalu klik profil teman untuk mulai mengobrol.</small><button type="button" class="btn primary" data-do="chatToRank">Buka Leaderboard</button></div>'
 drawer.innerHTML=`
  <div class="v3-chat-head">
   <div><h3>Pesan Teman</h3><small class="v3-chat-head-sub">Obrolan sesama pelajar · Jangan kirim data pasien</small></div>
   <button type="button" class="v3-chat-icon-btn" data-do="closeChat" aria-label="Tutup pesan">${icon('x')}</button>
  </div>
  <div class="v3-chat-list">${listHtml}</div>`
}
async function loadChatThreads(silent=false){
 if(!signed)return
 if(!silent){v3ChatLoading=true;renderChatDrawer()}
 try{
  const r=await fetch(accountPath+'/messages',{cache:'no-store'})
  if(r.ok){
   const d=await r.json()
   v3ChatThreads=d.threads||[]
   v3UnreadCount=Number(d.totalUnread||0)
   updateUnreadBadges()
  }
 }catch{}
 finally{v3ChatLoading=false;if(v3ChatOpen&&!v3ChatPeer)renderChatDrawer()}
}
async function openChatWith(username){
 if(!signed){unlockModal('messages');return}
 if(modal.open)modal.close()
 if(!v3ChatOpen)v3ChatReturnEl=document.activeElement instanceof HTMLElement?document.activeElement:null
 v3ChatOpen=true
 if(username){
  v3ChatPeer={username,status:'offline',frame:'none',picture:''}
  v3ChatMessages=[]
  v3ChatLoading=true
  renderChatDrawer()
  await refreshActiveChat(false)
  $('#v3ChatInput')?.focus()
 }else{
  v3ChatPeer=null
  renderChatDrawer()
  loadChatThreads(false)
 }
 startChatPolling()
}
async function refreshActiveChat(silent=true){
 if(!v3ChatOpen||!v3ChatPeer||!signed||document.hidden)return
 const target=v3ChatPeer.username
 try{
  const r=await fetch(`${accountPath}/messages?user=${encodeURIComponent(target)}`,{cache:'no-store'})
  if(!r.ok)return
  const d=await r.json()
  if(!v3ChatOpen||v3ChatPeer?.username!==target)return
  const prevLen=v3ChatMessages.length,prevLast=v3ChatMessages.at(-1)?.id
  v3ChatPeer=d.peer
  v3ChatMessages=d.messages||[]
  const nextLast=v3ChatMessages.at(-1)?.id
  if(!silent||prevLen!==v3ChatMessages.length||prevLast!==nextLast){
   const sc=$('#v3ChatMsgs'),nearBot=!sc||(sc.scrollHeight-sc.scrollTop-sc.clientHeight<80)
   const focused=document.activeElement?.id==='v3ChatInput'
   const draftVal=$('#v3ChatInput')?.value||''
   renderChatDrawer()
   const inp=$('#v3ChatInput')
   if(inp&&draftVal)inp.value=draftVal
   if(focused&&inp)inp.focus()
   const sc2=$('#v3ChatMsgs');if(sc2&&nearBot)sc2.scrollTop=sc2.scrollHeight
  }
  loadChatThreads(true)
 }catch{}
 finally{v3ChatLoading=false}
}
function startChatPolling(){
 clearInterval(v3ChatPollTimer)
 if(!v3ChatOpen)return
 v3ChatPollTimer=setInterval(()=>{
  if(!v3ChatOpen||document.hidden)return
  if(v3ChatPeer)refreshActiveChat(true)
  else loadChatThreads(true)
 },4000)
}
function closeChatDrawer(){
 if(!v3ChatOpen)return
 v3ChatOpen=false
 clearInterval(v3ChatPollTimer)
 renderChatDrawer()
 if(v3ChatReturnEl&&v3ChatReturnEl.isConnected)v3ChatReturnEl.focus({preventScroll:true})
 v3ChatReturnEl=null
}

/* ---- Mode Fokus (Pomodoro / Deep Work / Kustom + Suara & Animasi Hujan) ---- */
function ensureRainAudio(){
 if(v3Audio)return v3Audio
 const Ctx=window.AudioContext||window.webkitAudioContext
 if(!Ctx)return null
 const ctx=new Ctx(),len=ctx.sampleRate*2,buf=ctx.createBuffer(1,len,ctx.sampleRate),data=buf.getChannelData(0)
 let last=0
 for(let i=0;i<len;i++){const white=Math.random()*2-1;last=(last+0.04*white)/1.04;data[i]=last*3.2}
 const src=ctx.createBufferSource();src.buffer=buf;src.loop=true
 const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=900;filter.Q.value=0.6
 const gain=ctx.createGain();gain.gain.value=0
 src.connect(filter);filter.connect(gain);gain.connect(ctx.destination);src.start()
 v3Audio={ctx,filter,gain}
 return v3Audio
}
function syncRainAudio(){
 if(!v3Focus.rainSoundOn){if(v3Audio){v3Audio.gain.gain.setTargetAtTime(0,v3Audio.ctx.currentTime,0.12)}return}
 const a=ensureRainAudio();if(!a)return
 if(a.ctx.state==='suspended')a.ctx.resume().catch(()=>{})
 const prof={drizzle:[750,0.45,0.65],heavy:[1350,0.38,1.0],tin:[2200,1.2,0.55]}[v3Focus.rainProfile]||[900,0.6,0.7]
 a.filter.frequency.setTargetAtTime(prof[0],a.ctx.currentTime,0.15)
 a.filter.Q.setTargetAtTime(prof[1],a.ctx.currentTime,0.15)
 a.gain.gain.setTargetAtTime(v3Focus.rainVolume*prof[2]*0.32,a.ctx.currentTime,0.12)
}
function stopRainCanvas(){cancelAnimationFrame(v3RainRaf);v3RainRaf=0}
function startRainCanvas(){
 stopRainCanvas()
 const cv=$('#v3RainCanvas')
 if(!cv||!v3Focus.rainAnim||reduce.matches||document.hidden)return
 const ctx=cv.getContext('2d');if(!ctx)return
 const resize=()=>{cv.width=cv.offsetWidth;cv.height=cv.offsetHeight}
 resize()
 const drops=Array.from({length:65},()=>({x:Math.random()*cv.width,y:Math.random()*cv.height,l:14+Math.random()*18,v:5+Math.random()*5,o:0.1+Math.random()*0.25}))
 const draw=()=>{
  if(!cv.isConnected||!v3Focus.rainAnim||reduce.matches||route!=='focus'){stopRainCanvas();return}
  ctx.clearRect(0,0,cv.width,cv.height)
  const pal=state.themePalette||(document.body.classList.contains('dark')?'celestial':'light')
  ctx.lineWidth=1
  for(const d of drops){
   ctx.strokeStyle=pal==='black'?`rgba(242,242,245,${d.o*0.8})`:pal==='pink'?`rgba(178,22,87,${d.o*0.5})`:pal==='celestial'?`rgba(180,217,252,${d.o})`:`rgba(23,77,166,${d.o*0.55})`
   ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x-1.6,d.y+d.l);ctx.stroke()
   d.y+=d.v;d.x-=0.35
   if(d.y>cv.height){d.y=-d.l;d.x=Math.random()*(cv.width+40)}
  }
  v3RainRaf=requestAnimationFrame(draw)
 }
 v3RainRaf=requestAnimationFrame(draw)
}
async function loadFocusStats(){
 try{
  const res=await fetch(accountPath+'/focus',{cache:'no-store'})
  if(res.ok){
   const d=await res.json()
   v3Focus.todayMinutes=d.todayMinutes||0
   v3Focus.todaySessions=d.todaySessions||0
   v3Focus.weekMinutes=d.weekMinutes||0
   v3Focus.weekRank=d.weekRank||1
   if(route==='focus')render()
  }
 }catch{}
}
async function recordFocusSession(mins){
 const m=Math.max(1,Math.min(180,Math.round(mins)))
 v3Focus.todayMinutes+=m;v3Focus.todaySessions+=1;v3Focus.weekMinutes+=m;v3Focus.sessionsDone+=1
 try{
  const res=await fetch(accountPath+'/focus',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:v3Focus.mode,minutes:m,blockIdx:state.block})})
  if(res.ok){const d=await res.json();v3Focus.todayMinutes=d.todayMinutes;v3Focus.todaySessions=d.todaySessions;v3Focus.weekMinutes=d.weekMinutes}
 }catch{}
 showCalToast(`Sesi fokus ${m} menit tercatat ke Leaderboard Fokus.`,false)
}
function tickFocusTimer(){
 clearInterval(v3FocusTick)
 if(!v3Focus.running)return
 v3FocusTick=setInterval(()=>{
  const left=Math.max(0,Math.ceil((v3Focus.endAt-Date.now())/1000))
  v3Focus.remaining=left
  const el=$('#v3TimerText'),bar=$('#v3TimerFill')
  if(el)el.textContent=fmtClock(left)
  if(bar){const total=(v3Focus.phase==='focus'?v3Focus.focusMin:v3Focus.breakMin)*60;bar.style.transform=`scaleX(${Math.min(1,Math.max(0,1-left/total))})`}
  if(left<=0){
   v3Focus.running=false;clearInterval(v3FocusTick)
   if(v3Focus.phase==='focus'){
    recordFocusSession(v3Focus.focusMin)
    if(v3Focus.autoBreak){v3Focus.phase='break';v3Focus.remaining=v3Focus.breakMin*60}
    else{v3Focus.remaining=v3Focus.focusMin*60}
   }else{v3Focus.phase='focus';v3Focus.remaining=v3Focus.focusMin*60}
   if(route==='focus')render()
  }
 },250)
}
const fmtClock=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`
function setFocusFullscreen(on){
 v3Focus.fullscreen=!!on
 document.body.classList.toggle('is-focus-fullscreen',v3Focus.fullscreen)
 if(v3Focus.fullscreen){
  document.documentElement.requestFullscreen?.().catch(()=>{})
 }else if(document.fullscreenElement){
  document.exitFullscreen?.().catch(()=>{})
 }
 if(route==='focus'){render();requestAnimationFrame(()=>startRainCanvas())}
}
document.addEventListener('fullscreenchange',()=>{
 if(!document.fullscreenElement&&v3Focus.fullscreen){
  v3Focus.fullscreen=false
  document.body.classList.remove('is-focus-fullscreen')
  if(route==='focus'){render();requestAnimationFrame(()=>startRainCanvas())}
 }
})
function focusView(){
 const f=v3Focus,total=(f.phase==='focus'?f.focusMin:f.breakMin)*60
 const pct=Math.min(1,Math.max(0,1-f.remaining/total))
 const targetMin=f.targetSessions*f.focusMin,goalPct=Math.min(100,Math.round((f.todayMinutes/Math.max(1,targetMin))*100))
 const presets=[['pomodoro','Pomodoro 25/5',25,5],['deepwork','Deep Work 50/10',50,10],['custom','Kustom',f.focusMin,f.breakMin]]
 const customPanel=f.mode==='custom'?`<div class="v3-custom-timer card43">
  <div class="v3-quick-pills">${[[30,5],[45,15],[60,10],[90,20]].map(([fm,bm])=>`<button type="button" class="v2-rx-pill${f.focusMin===fm&&f.breakMin===bm?' is-active':''}" data-focus-preset="${fm},${bm}">${fm}/${bm}</button>`).join('')}</div>
  <div class="v3-steppers">
   <label>Durasi Fokus (mnt)<input type="number" id="v3FocusMin" min="10" max="120" value="${f.focusMin}"></label>
   <label>Istirahat (mnt)<input type="number" id="v3BreakMin" min="3" max="30" value="${f.breakMin}"></label>
   <label>Target Sesi<input type="number" id="v3TargetSes" min="1" max="8" value="${f.targetSessions}"></label>
  </div>
  <label class="v3-switch-row compact" for="v3AutoBreak"><span>Auto-mulai istirahat</span><span class="v3-toggle-wrap"><input type="checkbox" id="v3AutoBreak" class="v3-toggle-input"${f.autoBreak?' checked':''}><span class="v3-toggle-track" aria-hidden="true"><i class="v3-toggle-knob"></i></span></span></label>
 </div>`:''
 return header46('Mode Fokus',[['Mode Fokus']])+`
 <section class="wide46 v2-inner-page v3-focus-page${f.fullscreen?' is-fs':''}">
  <div class="row v2-page-head"><div><h1>Mode Fokus</h1><p>Menit fokusmu tercatat otomatis untuk Leaderboard Fokus &amp; badge waktu belajar.</p></div><div class="v3-focus-head-acts"><button type="button" class="btn v3-rain-toggle" data-do="toggleRainAnim">${icon('cloud-rain')}<span>Animasi hujan: ${f.rainAnim&&!reduce.matches?'Aktif':'Mati'}</span></button><button type="button" class="btn v3-fs-toggle" data-do="toggleFocusFullscreen" aria-pressed="${f.fullscreen}">${icon(f.fullscreen?'minimize':'maximize')}<span>${f.fullscreen?'Keluar layar penuh':'Layar penuh'}</span></button></div></div>
  <div class="v3-focus-stage${f.mode==='deepwork'?' is-deepwork':''}">
   <canvas id="v3RainCanvas" class="v3-rain-canvas" aria-hidden="true"></canvas>
   ${f.fullscreen?`<div class="v3-fs-topbar"><button type="button" class="btn v3-rain-toggle" data-do="toggleRainAnim">${icon('cloud-rain')}<span>Hujan: ${f.rainAnim&&!reduce.matches?'Aktif':'Mati'}</span></button><button type="button" class="btn v3-fs-toggle" data-do="toggleFocusFullscreen">${icon('minimize')}<span>Keluar layar penuh (Esc)</span></button></div>`:''}
   <div class="v3-focus-inner">
    <div class="v3-mode-pills" role="tablist" aria-label="Pilih mode fokus">${presets.map(([id,lbl])=>`<button type="button" role="tab" aria-selected="${f.mode===id}" data-focus-mode="${id}" class="${f.mode===id?'is-active':''}">${lbl}</button>`).join('')}</div>
    ${customPanel}
    <div class="v3-timer-block">
     <span class="v2-eyebrow">${f.phase==='focus'?'SESI FOKUS':'WAKTU ISTIRAHAT'} &nbsp;·&nbsp; BLOK ${labels48[state.block]}</span>
     <div id="v3TimerText" class="v3-timer-num">${fmtClock(f.remaining)}</div>
     <p>${f.phase==='focus'?`Istirahat ${f.breakMin} menit setelah sesi selesai`:`Kembali fokus setelah istirahat selesai`}</p>
    </div>
    <div class="v3-timer-track"><i id="v3TimerFill" style="transform:scaleX(${pct})"></i></div>
    <div class="v3-timer-controls">
     <button type="button" class="btn primary" data-do="toggleFocusTimer">${f.running?'Jeda Fokus':'Mulai Fokus'}</button>
     <button type="button" class="btn" data-do="resetFocusTimer">Reset</button>
     <button type="button" class="btn" data-do="completeFocusNow">Selesaikan sesi</button>
    </div>
    <div class="v3-sound-bar" aria-label="Pengaturan suara hujan">
     <button type="button" class="v3-sound-btn${f.rainSoundOn?' is-on':''}" data-do="toggleRainSound" aria-pressed="${f.rainSoundOn}">${icon(f.rainSoundOn?'volume':'volume-off')}<span>${f.rainSoundOn?'Suara hujan aktif':'Suara hujan'}</span></button>
     <div class="v3-sound-modes">${[['drizzle','Gerimis'],['heavy','Hujan Deras'],['tin','Atap Seng']].map(([id,lbl])=>`<button type="button" class="${f.rainProfile===id?'is-active':''}" data-rain-profile="${id}">${lbl}</button>`).join('')}</div>
     <label class="v3-vol"><span>Vol</span><input type="range" id="v3RainVol" min="0" max="1" step="0.05" value="${f.rainVolume}" aria-label="Volume suara hujan"></label>
    </div>
   </div>
  </div>
  <div class="v3-focus-stats">
   <div class="card43"><small>Fokus hari ini</small><b>${fmtMins(f.todayMinutes)}</b><span>${f.todaySessions} sesi selesai</span></div>
   <div class="card43"><small>Target harian</small><b>${fmtMins(targetMin)}</b><span>${goalPct}% tercapai</span></div>
   <button type="button" class="card43 v3-stat-link" data-do="lbJumpFocus"><small>Posisi Leaderboard Fokus</small><b>#${f.weekRank}</b><span>Minggu ini · ${fmtMins(f.weekMinutes)} total</span></button>
  </div>
 </section>`
}

/* ---- Flashcard (Admin, Komunitas, Deck Saya + Editor 2-Kolom + Impor Cepat ::) ---- */
async function loadFlashcardsV3(tab=v3FcTab){
 v3FcTab=tab
 if(tab==='admin')return
 try{
  const res=await fetch(`${accountPath}/flashcards?tab=${encodeURIComponent(tab)}`,{cache:'no-store'})
  if(res.ok){
   const data=await res.json()
   if(tab==='community')v3FcCommunityDecks=data.decks||[]
   else v3FcMyDecks=data.decks||[]
  }
 }catch{}
 if(route==='flashcards')render()
}
function saveFcProgress(){try{localStorage.setItem('rb-v3-fc-progress',JSON.stringify(v3FcProgress))}catch{}}
function flashcardsView(){
 const tabs=[['admin','Dari Admin'],['community','Komunitas'],['mine','Deck Saya']]
 const list=v3FcTab==='admin'?V3_ADMIN_DECKS:v3FcTab==='community'?v3FcCommunityDecks:v3FcMyDecks
 if(!v3FcActiveDeck&&list.length)v3FcActiveDeck=list[0]
 const cardsHtml=list.length?`<div class="v3-deck-grid">${list.map(d=>{
  const sel=v3FcActiveDeck?.id===d.id
  return `<article class="v3-deck-card${sel?' is-active':''}"><div class="v3-deck-top"><span class="v3-cat-badge">${esc(d.category)}</span>${d.visibility==='private'?'<span class="v3-vis-badge">Privat</span>':'<span class="v3-vis-badge is-pub">'+icon('globe')+'Publik</span>'}</div>
  <button type="button" class="v3-deck-open" data-select-deck="${esc(d.id)}"><h3>${esc(d.title)}</h3></button>
  <div class="v3-deck-bot"><span>${d.cardCount} kartu · ${d.isOwner?`<button type="button" class="link v3-inline-link" data-edit-deck="${esc(d.id)}">Edit</button>`:`<button type="button" class="link v3-inline-link" data-open-profile="${esc(d.author||'Admin')}">${esc(d.author||'Admin')}</button>`}</span><small>${d.learnersCount||0} pelajar</small></div></article>`
 }).join('')}</div>`:`<div class="card43 v3-empty-box"><p>${v3FcTab==='mine'?'Kamu belum membuat deck flashcard.':'Belum ada deck komunitas yang dipublikasikan.'}</p><button type="button" class="btn primary" data-do="newDeck">+ Buat Deck Pertama</button></div>`
 let stage=''
 if(v3FcActiveDeck&&v3FcActiveDeck.cards?.length){
  const curIdx=Math.min(v3FcIdx,v3FcActiveDeck.cards.length-1),card=v3FcActiveDeck.cards[curIdx]
  stage=`<section class="card43 v3-review-stage" aria-label="Area belajar flashcard">
   <div class="row v3-review-head"><span>Sedang dipelajari &nbsp;·&nbsp; <strong>${esc(v3FcActiveDeck.title)}</strong></span><span class="v3-num">Kartu ${curIdx+1} / ${v3FcActiveDeck.cards.length}</span></div>
   <button type="button" class="v3-flashcard${v3FcFlipped?' is-flipped':''}" data-do="flipCard" aria-label="Klik atau tekan Spasi untuk membalik kartu">
    <span class="v3-fc-label">${v3FcFlipped?'JAWABAN':'PERTANYAAN'}</span>
    <span class="v3-fc-text">${esc(v3FcFlipped?card.back:card.front)}</span>
    <span class="v3-fc-hint">${v3FcFlipped?'Nilai ingatanmu di bawah':'Tekan Spasi atau klik untuk menampilkan jawaban'}</span>
   </button>
   <div class="v3-recall-bar">
    <button type="button" class="btn v3-rate-again" data-rate-card="again">Lagi · 1m</button>
    <button type="button" class="btn v3-rate-hard" data-rate-card="hard">Sulit · 6m</button>
    <button type="button" class="btn primary" data-do="flipCard">${v3FcFlipped?'Lihat Pertanyaan':'Tampilkan Jawaban'}</button>
    <button type="button" class="btn v3-rate-easy" data-rate-card="easy">Mudah · 4h</button>
   </div>
  </section>`
 }
 return header46('Flashcard',[['Flashcard']])+`
 <section class="wide46 v2-inner-page v3-fc-page">
  <div class="row v2-page-head"><div><h1>Flashcard</h1><p>Pelajari deck resmi, jelajahi deck komunitas, atau buat deck sendiri (privat maupun publik).</p></div><button type="button" class="btn primary" data-do="newDeck">+ Buat Deck</button></div>
  <nav class="tabs43 v3-tabs" aria-label="Sumber flashcard">${tabs.map(([id,lbl])=>`<button data-do="fcTab-${id}" aria-current="${v3FcTab===id}">${lbl}</button>`).join('')}</nav>
  ${cardsHtml}
  ${stage}
 </section>`
}
function flashcardEditorView(){
 const d=v3EditorDeck||(v3EditorDeck={id:'',title:'',category:['KSI','KMS','KNP','MP II'][state.block]||'KSI',visibility:'private',cards:[{front:'',back:''},{front:'',back:''}]})
 const rows=(d.cards||[]).map((c,i)=>`<div class="v3-ed-row" data-ed-idx="${i}">
  <div class="v3-ed-row-head"><span class="v3-num">Kartu ${String(i+1).padStart(2,'0')}</span><div class="v3-ed-row-acts"><button type="button" data-ed-move="${i},-1" aria-label="Naikkan kartu ${i+1}">${icon('arrow-up')}</button><button type="button" data-ed-move="${i},1" aria-label="Turunkan kartu ${i+1}">${icon('arrow-down')}</button><button type="button" data-ed-del="${i}" aria-label="Hapus kartu ${i+1}">${icon('trash')}</button></div></div>
  <div class="v3-ed-cols"><label><span>Sisi Depan (Pertanyaan)</span><textarea data-ed-field="${i},front" rows="2" maxlength="500" placeholder="Tulis pertanyaan atau istilah…">${esc(c.front)}</textarea></label><label><span>Sisi Belakang (Jawaban)</span><textarea data-ed-field="${i},back" rows="2" maxlength="500" placeholder="Tulis jawaban ringkas…">${esc(c.back)}</textarea></label></div>
 </div>`).join('')
 return `<section class="wide46 v2-inner-page v3-editor-page">
  <div class="v3-ed-topbar">
   <div class="v3-ed-left"><button type="button" class="link" data-do="fcBack">‹ &nbsp;Flashcard</button><small id="v3EdStatus" role="status">${esc(v3EditorStatus||'Draf belum disimpan')}</small></div>
   <div class="v3-ed-right">
    <div class="v3-vis-toggle" role="group" aria-label="Visibilitas deck">
     <button type="button" class="${d.visibility==='private'?'is-active':''}" data-ed-vis="private">${icon('lock')}<span>Privat</span></button>
     <button type="button" class="${d.visibility==='public'?'is-active':''}" data-ed-vis="public">${icon('globe')}<span>Publik</span></button>
    </div>
    <button type="button" class="btn primary" data-do="saveAndStudyDeck">Selesai &amp; Pelajari</button>
   </div>
  </div>
  <div class="v3-ed-meta card43">
   <label><span>Judul deck</span><input id="v3EdTitle" maxlength="90" placeholder="Contoh: Kusta (Lepra) & Reaksi Kusta · Blok KSI" value="${esc(d.title)}"></label>
   <label><span>Blok / Kategori</span><select id="v3EdCat">${['KSI','KMS','KNP','MP II','Umum'].map(c=>`<option value="${c}"${d.category===c?' selected':''}>${c}</option>`).join('')}</select></label>
  </div>
  <div class="v3-ed-split">
   <div class="v3-ed-cards">${rows}<button type="button" class="btn v3-add-card-btn" data-do="edAddCard">+ Tambah kartu baru (Ctrl + Enter)</button></div>
   <section class="card43 v3-bulk-panel" aria-label="Impor cepat catatan">
    <h2>Impor cepat (::)</h2>
    <p>Tempel daftar catatan dari Word, Notion, atau Google Docs dengan pemisah <code>::</code> per baris.</p>
    <textarea id="v3BulkInput" rows="7" placeholder="Tanda kardinal Kusta :: Lesi hipopigmentasi anestesi, penebalan saraf tepi, BTA positif&#10;Regimen MDT-PB :: Rifampisin + Dapson selama 6 bulan"></textarea>
    <div id="v3BulkCount" class="v3-bulk-count">0 kartu terdeteksi</div>
    <button type="button" class="btn primary v2-btn-full" data-do="bulkImportCards">Impor ke deck</button>
   </section>
  </div>
 </section>`
}
async function saveEditorDeck(silent=false){
 const d=v3EditorDeck;if(!d)return null
 const cards=d.cards.filter(c=>c.front.trim()&&c.back.trim())
 if(!d.title.trim()){v3EditorStatus='Isi judul deck dulu.';if(!silent&&$('#v3EdStatus'))$('#v3EdStatus').textContent=v3EditorStatus;return null}
 try{
  const res=await fetch(accountPath+'/flashcards',{method:d.id?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:d.id||undefined,title:d.title.trim(),category:d.category,visibility:d.visibility,cards})})
  if(!res.ok)throw Error()
  const out=await res.json()
  d.id=out.id
  v3EditorStatus=`Tersimpan (${out.cardCount} kartu)`
  if($('#v3EdStatus'))$('#v3EdStatus').textContent=v3EditorStatus
  return {...d,cards,cardCount:cards.length,isOwner:true}
 }catch{
  v3EditorStatus='Belum tersimpan · periksa koneksi.'
  if($('#v3EdStatus'))$('#v3EdStatus').textContent=v3EditorStatus
  return null
 }
}
const v3RainIO=new IntersectionObserver(entries=>{
 for(const e of entries){
  if(route!=='focus')return
  if(e.isIntersecting)startRainCanvas()
  else stopRainCanvas()
 }
},{threshold:.05})
function loadVisits53(publish){
 if(visitLoad)return visitLoad
 const change=typeof publish==='boolean'
 const account=key
 visitLoad=fetch(accountPath+'/visits',change?{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({publish})}:{method:'POST'})
 .then(async res=>{
   if(!res.ok)throw Error()
   const result=await res.json()
   if(account===key)visitBoard=result
 }).catch(()=>{if(account===key)visitBoard={error:true}})
 .finally(()=>{
   visitLoad=null
   if(account!==key)return
   if(route==='rank')render()
   const badge=$('.streak43')
   if(badge&&visitBoard?.self)badge.outerHTML=streak43()
 })
 return visitLoad
}

function shell(content){
 const navMarkup=navs.map(([id,s,i])=>{
  const active=(id==='messages'&&v3ChatOpen)||id===route||(id==='flashcards'&&route==='flashcard-editor')||(id==='features'&&route.startsWith('feature')&&route!=='feature7')||(id==='home'&&route==='guest')
  const locked=!signed&&id!=='home'
  if(locked)return `<button class="v2-nav-item is-locked" title="${s}" aria-label="${s} · Masuk dengan Google untuk membuka" data-unlock="${id}">${icon(i)}<span>${s}</span><span class="v2-lock-ic" aria-hidden="true">${icon('lock')}</span></button>`
  const badge=id==='messages'?`<b class="v3-unread-pill v3-num"${v3UnreadCount>0?'':' hidden'}>${v3UnreadCount>99?'99+':v3UnreadCount}</b>`:''
  return `<button class="v2-nav-item${active?' active':''}" title="${s}" data-do="${!signed&&id==='home'?'guest':id}">${icon(i)}<span>${s}</span>${badge}</button>`
 }).join('')
 const mySt=v3SelfCustom.status||'online'
 const profilePop=signed&&v3ProfileMenuOpen?`<div class="v3-profile-pop" role="menu" aria-label="Menu profil"><button type="button" role="menuitem" class="${['account','customize'].includes(route)?'is-active':''}" data-do="account">${icon('user')}<span><strong>Edit profil</strong><small>Foto, banner, frame &amp; status</small></span></button><button type="button" role="menuitem" class="${route==='settings'?'is-active':''}" data-do="settings">${icon('sliders')}<span><strong>Pengaturan</strong><small>Tema tampilan</small></span></button></div>`:''
 const userCard=!signed
  ?'<button class="user v2-side-user is-guest" data-do="login"><b>T</b><span>Mode Tamu<small>Masuk Google →</small></span></button>'
  :`<div class="v3-side-prof-wrap"><button class="user v2-side-user v3-live-preview${v3ProfileMenuOpen?' is-open':''}" title="@${esc(person().username)} · ${esc(v3StatusMeta(mySt).short)}" aria-haspopup="menu" aria-expanded="${v3ProfileMenuOpen}" data-do="toggleProfileMenu">${framedAvatar(person().username,googlePicture,v3SelfCustom.frame,'profile-avatar',mySt)}<span class="v3-side-user-copy"><strong>${uname()}</strong><small>${esc(v3StatusMeta(mySt).short)}</small></span></button>${profilePop}</div>`
 return `<header class="mobile row">${fold}${brand}${/^feature\d+$/.test(route)?link('‹ Fitur','features'):''}${theme()}</header><div class="shade" data-do="toggle"></div>
<aside id="side" class="v2-side"><div class="row v2-side-head">${userCard}${fold}</div><nav class="v2-side-nav" aria-label="Menu utama">${navMarkup}</nav>${tools45()}<div class="v2-side-brand-foot">${brand}</div></aside>
<main><div class="content">${content}</div></main>`
}
function studyMessage(feedback){
 const heading=feedback?'Kritik dan saran':'Ajukan usulan'
 if(!signed){
   popup(heading,'<p>Masuk dengan Google untuk mengirim pesan ke Admin.</p>'+btn('Masuk dengan Google','google'))
   return
 }
 popup(heading,`<form class="stack" id="study-message">
 ${feedback?'':'<label>Jenis usulan<select name="kind"><option>Fitur baru</option><option>Materi baru</option></select></label>'}
 <label>Judul<input name="title" required maxlength="90"></label>
 <label>Pesan<textarea required name="details" rows="5" maxlength="1500"></textarea></label>
 <small role="status">Hanya Admin yang bisa membaca pesan ini. Jangan cantumkan data pasien.</small>
 <button class="btn primary">Kirim ke Admin</button></form>`)
 const form=$('#study-message')
 form.onsubmit=async e=>{
   e.preventDefault()
   const data=Object.fromEntries(new FormData(form))
   if(feedback)data.kind=heading
   const status=form.querySelector('small')
   if(!data.title.trim()||!data.details.trim()){status.textContent='Isi judul dan pesan.';return}
   const send=form.querySelector('button')
   send.disabled=true
   status.textContent='Mengirim…'
   try{
     const response=await fetch(accountPath+'/inbox',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
     if(!form.isConnected||!modal.open)return
     if(response.status===201&&(await response.json()).ok){
       popup('Pesan terkirim','<p>Pesanmu sudah masuk ke Admin.</p>'+btn('Tutup','close'))
       return
     }
     if(response.status===429){status.textContent='Batas lima pesan per jam tercapai. Coba lagi nanti.';return}
     if(response.status===401){status.textContent='Sesi berakhir. Salin pesanmu lalu masuk kembali.';return}
     throw Error()
   }catch{status.textContent='Pengiriman belum terkonfirmasi. Periksa koneksi dan coba lagi.'}
   finally{send.disabled=false}
 }
}

const day47=(d=new Date())=>new Date(+d+28800000).toISOString().slice(0,10)
const date47=s=>new Date(s+'T00:00:00Z'),shift47=(s,n)=>new Date(+date47(s)+86400000*n).toISOString().slice(0,10)
const fmt47=(s,opt={day:'numeric',month:'long',year:'numeric'})=>date47(s).toLocaleDateString('id-ID',{...opt,timeZone:'UTC'})
let chosen47=day47(),mode47='week',filter47='Semua'
let calendarItems=[]
const safe=esc
function events47(){return calendarItems}
function saveCalendar(){
 if(signed)return savePlan()
 try{localStorage.setItem('calendar:'+(key||'guest'),JSON.stringify(calendarItems))}
 catch{statusSync('Agenda hanya tersimpan sementara. Penyimpanan browser tidak tersedia.')}
}
function month47(step){const d=date47(chosen47);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+step);return d.toISOString().slice(0,10)}
const lectures48=/* CALENDAR */ [],labels48=['KSI','KMS','KNP','MP II']
function block48(){return lectures48[state.block]}
let googleEvents=[],googleState='disconnected',googlePending=false,googleTimer,googleRange=''
const calendarURL=accountPath+'/calendar'
async function googleSync(){
 if(!signed||!state.profile||googlePending||(!state.googleConnected&&googleState==='disconnected'))return
 if(planDirty||planBusy||planConflict)return
 googlePending=true
 const month=month47(0)
 const before=JSON.stringify([googleState,googleEvents,calendarItems])
 let repeat=45000
 try{
   const res=await fetch(calendarURL+'?date='+encodeURIComponent(month),{method:'POST',signal:AbortSignal.timeout(75000)})
   const data=await res.json()
   googleState=data.state||'error'
   if(data.state==='busy'){repeat=5000;return}
   if(data.state==='disconnected'){state.googleConnected=false;googleEvents=[]}
   if(data.state==='connected'){
     googleEvents=data.events.map((e,i)=>({...e,kind:'Google',id:'gcal'+i,time:e.time||''}))
     googleRange=month
     if(data.truncated)googleState='truncated'
     if(data.plannerRevision>planBase.revision||data.pulled){
       const account=await session()
       if(account?.planner&&key==='study-v3:'+account.accountRef&&!planDirty&&!planBusy)mergePlan(account.planner)
     }
     if(data.more)repeat=4500
   }
 }catch{googleState='error'}
 finally{
   googlePending=false
   if(!modal.open&&before!==JSON.stringify([googleState,googleEvents,calendarItems])){
     if(route==='calendar')render()
     else if(route==='home'&&$('.daily49'))$('.daily49').outerHTML=agenda47()
   }
   scheduleGoogle(repeat)
 }
}
function scheduleGoogle(delay=350){
 clearTimeout(googleTimer)
 if(signed&&state.googleConnected&&!document.hidden)googleTimer=setTimeout(googleSync,delay)
}
function calendarGoogle(){
 if(!signed)return ''
 const result=new URLSearchParams(location.search).get('calendar')
 if(!state.googleConnected)return '<div class="google-cal row"><p>'+(
   result==='denied'?'Koneksi dibatalkan atau izin belum diberikan. Pilih akun Google yang sama.':'Tampilkan agenda Google dan sinkronkan agenda pribadi Ruang Belajar.')+'</p>'+btn('Hubungkan Google Calendar','googleConnect',true)+'</div>'
 const label=({connected:'Google Calendar tersinkron',busy:'Sinkronisasi sedang berjalan',reconnect:'Izin Google berakhir. Hubungkan ulang.',
   truncated:'Google terhubung · 250 agenda pertama ditampilkan',google_error:'Google Calendar tidak bisa diakses. Coba hubungkan ulang.',error:'Sinkronisasi Google tertunda.'})[googleState]||'Google Calendar terhubung · memuat agenda'
 return '<div class="google-cal row"><p role="status">'+label+'</p><div class="flex">'+
   (googleState==='reconnect'||googleState==='google_error'?btn('Hubungkan ulang','googleConnect',true):btn('Sinkronkan','googleSync',true))+
   link('Putuskan','googleDisconnect')+'</div></div>'
}
function googleDetail(id){
 const item=googleEvents.find(e=>e.id===id)
 if(!item)return
 popup('Agenda Google Calendar','<h3>'+esc(item.title)+'</h3><p>'+fmt47(item.date)+' · '+(item.time?item.time+' WITA':'Sepanjang hari')+'</p>'+
   (item.note?'<p class="google-note">'+esc(item.note)+'</p>':'')+
   (item.href?'<a class="btn" href="'+esc(item.href)+'" target="_blank" rel="noopener noreferrer">Buka di Google Calendar ↗</a>':''))
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleGoogle()})


function combined48(){return [...events47(),...block48(),...googleEvents].sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.title.localeCompare(b.title))}
function closest48(){return (block48().find(x=>x.date>=day47())||block48().at(-1)).date}
function goClass48(){chosen47=block48().length?closest48():day47();filter47='Semua'}
function label48(x){return x.kind==='Kuliah'?(x.time?x.time+'–'+x.end:'Jam belum tersedia'):x.time}
function switch48(){
const list=block48(),key=labels48[state.block]
if(!list.length)return '<button class="btn" data-do="block">'+blocks[state.block]+' · Belum ada jadwal</button>'
return `<section class="block48"><button data-do="block" aria-label="Ganti blok aktif"><span>Blok aktif · ${key}</span><strong>${blocks[state.block]} ${icon('chevron-right')}</strong></button><div><small>${list.length} kuliah · ${fmt47(list[0].date,{day:'numeric',month:'short'})} – ${fmt47(list.at(-1).date)}</small>${btn('Lihat minggu kuliah','week48',true)}</div></section>`
}
function open48(id){
const x=block48().find(e=>e.id===id)
if(!x)return
const stamp=t=>new Date(x.date+'T'+t+':00+08:00').toISOString().replace(/[-:]/g,'').replace('.000','')
const params=new URLSearchParams({action:'TEMPLATE',text:x.title,location:x.room,details:[x.people,x.note].filter(Boolean).join('\n'),dates:x.time?stamp(x.time)+'/'+stamp(x.end):[x.date,shift47(x.date,1)].join('/').replaceAll('-','')})
popup(`<span class="v2-lecture-badge">Kuliah · ${labels48[state.block]}</span>`,`<div class="v2-lecture-title"><h3>${safe(x.title)}</h3><p>${fmt47(x.date)} &nbsp;·&nbsp; ${label48(x)}${x.time?' WITA':''}</p></div><div class="info48 v2-detail-box">${[['Lokasi',x.room||'Belum tersedia'],['Pengajar',x.people||'Belum tersedia'],['Keterangan',x.note||'Jadwal bisa berubah.']].filter(r=>r[1]).map(([k,v])=>`<div><small>${k}</small><div>${safe(v)}</div></div>`).join('')}</div><small class="v2-modal-note">Jadwal mengikuti blok aktif.${x.time?'':' Di Google Calendar, kuliah ini akan ditandai sepanjang hari.'}</small><div class="v2-modal-btns"><a class="btn primary v2-btn-full" href="https://calendar.google.com/calendar/render?${safe(params.toString())}" target="_blank" rel="noopener noreferrer">Tambahkan ke Google Calendar &nbsp;↗</a>${btn('Tutup','close',true)}</div>`,true)
}
function dayList48(active){
const personal=active.filter(x=>['Tugas','Kegiatan'].includes(x.kind)),count=active.filter(x=>x.kind==='Kuliah').length
return `<p>${count} kuliah · ${personal.filter(x=>x.done).length}/${personal.length} agenda pribadi selesai</p>${active.map(x=>x.kind==='Google'?`<div class="item47 google-item"><button data-do="${x.id}"><small>Google Calendar · ${x.time||'Sepanjang hari'}</small>${safe(x.title)}</button></div>`:x.kind==='Kuliah'?`<div class="item47 class48"><button data-do="${x.id}"><small>Kuliah · ${label48(x)}</small>${safe(x.title)}<small>${safe(x.room)}</small></button></div>`:`<div class="item47"><input type="checkbox" aria-label="Tandai selesai" data-do="done${x.id}" ${x.done?'checked':''}><button data-do="edit${x.id}">${safe(x.title)}<small>${x.time} · ${x.kind}</small></button></div>`).join('')||'<p>Belum ada agenda.</p>'}`
}
function cell48(x){
const c=x.kind==='Kuliah',g=x.kind==='Google',draggable=!c
const dragAttrs=draggable?` data-drag-event="${safe(x.id)}" data-drag-date="${safe(x.date)}" data-drag-kind="${g?'google':'local'}"`:''
return `<button class="event47 ${c?'lecture48':g?'google47':x.kind==='Tugas'?'task47':''}${draggable?' v2-draggable':''}" data-do="${c||g?x.id:'edit'+x.id}"${dragAttrs}><div class="v2-ev-top"><span>${c?'Kuliah':x.kind}${x.done?' ✓':''}</span>${draggable?'<span class="v2-grip" aria-hidden="true">⋮⋮</span>':''}</div><div class="v2-ev-time">${c&&x.time?x.time+'<span class="end48">–'+x.end+'</span>':label48(x)}</div><strong>${safe(x.title)}</strong>${c&&x.room?`<small>${safe(x.room)}</small>`:''}</button>`
}

async function moveGoogleEventDate(item,fromDate,toDate,prevStart,prevEnd){
 if(!item.googleId)return false
 try{
  const res=await fetch(calendarURL,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({googleId:item.googleId,fromDate,toDate,allDay:!!item.allDay,startRaw:prevStart||fromDate,endRaw:prevEnd||''})})
  if(!res.ok)return false
  const out=await res.json()
  if(out.startRaw)item.startRaw=out.startRaw
  if(out.endRaw)item.endRaw=out.endRaw
  return true
 }catch{return false}
}

let lastCalMove=null, calToastTimer=0, suppressCalClickUntil=0
function showCalToast(msg,withUndo=false){
 let el=$('#v2-cal-toast')
 if(!el){
  el=document.createElement('div')
  el.id='v2-cal-toast'
  el.className='v2-cal-toast'
  el.setAttribute('role','status')
  el.setAttribute('aria-live','polite')
  document.body.append(el)
 }
 clearTimeout(calToastTimer)
 el.innerHTML=`<span>${esc(msg)}</span>${withUndo?'<button type="button" class="v2-undo-btn" data-do="undoMove47">Urungkan</button>':''}`
 el.hidden=false
 requestAnimationFrame(()=>el.classList.add('show'))
 calToastTimer=setTimeout(()=>{el.classList.remove('show');calToastTimer=setTimeout(()=>{if(el.isConnected)el.hidden=true},220)},5000)
}
function initCalendarDrag(){
 let active=null
 document.addEventListener('pointerdown',e=>{
  if(active||e.button!==0||route!=='calendar'||modal.open)return
  const card=e.target.closest?.('[data-drag-event]')
  if(!card)return
  active={card,id:card.dataset.dragEvent,originDate:card.dataset.dragDate,kind:card.dataset.dragKind||'local',pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,dragging:false,ghost:null,hoverCell:null}
 })
 document.addEventListener('pointermove',e=>{
  if(!active||e.pointerId!==active.pointerId)return
  const dx=e.clientX-active.startX,dy=e.clientY-active.startY
  if(!active.dragging){
   if(Math.hypot(dx,dy)<6)return
   active.dragging=true
   suppressCalClickUntil=performance.now()+300
   const rect=active.card.getBoundingClientRect()
   const ghost=document.createElement('div')
   ghost.className='v2-drag-ghost'
   ghost.style.height=rect.height+'px'
   active.card.before(ghost)
   active.ghost=ghost
   active.card.classList.add('v2-is-dragging')
   active.card.style.position='fixed'
   active.card.style.left=rect.left+'px'
   active.card.style.top=rect.top+'px'
   active.card.style.width=rect.width+'px'
   active.card.style.margin='0'
   active.card.style.zIndex='55'
   active.card.style.pointerEvents='none'
   active.card.style.transition='none'
   try{active.card.setPointerCapture(e.pointerId)}catch{}
  }
  active.card.style.transform=`translate3d(${dx}px,${dy}px,0) scale(1.03)`
  const under=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('[data-cal-date]')
  if(under!==active.hoverCell){
   active.hoverCell?.classList.remove('v2-drop-target')
   active.hoverCell=under||null
   if(active.hoverCell&&active.hoverCell.dataset.calDate!==active.originDate)active.hoverCell.classList.add('v2-drop-target')
  }
 })
 function finishDrag(e,cancelled){
  if(!active||e.pointerId!==active.pointerId)return
  const drag=active;active=null
  if(!drag.dragging)return
  suppressCalClickUntil=performance.now()+300
  drag.hoverCell?.classList.remove('v2-drop-target')
  const targetDate=!cancelled&&drag.hoverCell?drag.hoverCell.dataset.calDate:null
  if(targetDate&&targetDate!==drag.originDate){
   if(drag.kind==='google'){
    const gv=googleEvents.find(x=>x.id===drag.id)
    if(gv){
     const prevDate=gv.date,prevStart=gv.startRaw,prevEnd=gv.endRaw
     gv.date=targetDate
     chosen47=targetDate
     lastCalMove={kind:'google',id:gv.id,googleId:gv.googleId,from:prevDate,to:targetDate,prevStart,prevEnd,title:gv.title}
     drag.ghost?.remove()
     drag.card.remove()
     render()
     const landed=$(`[data-drag-event="${CSS.escape(gv.id)}"]`)
     if(landed&&!reduce.matches){
      landed.animate([{transform:'translateY(-4px) scale(1.03)',opacity:.88},{transform:'none',opacity:1}],{duration:220,easing:'cubic-bezier(0.22, 1, 0.36, 1)'})
     }
     showCalToast(`Agenda Google dipindahkan ke ${fmt47(targetDate,{weekday:'long',day:'numeric',month:'short',year:'numeric'})}`,true)
     moveGoogleEventDate(gv,prevDate,targetDate,prevStart,prevEnd).then(ok=>{
      if(!ok){
       gv.date=prevDate;gv.startRaw=prevStart;gv.endRaw=prevEnd
       lastCalMove=null;if(route==='calendar')render()
       showCalToast('Agenda Google ini tidak bisa diubah (hanya baca atau koneksi terputus).',false)
      }
     })
     return
    }
   }
   const ev=events47().find(x=>x.id===drag.id)
   if(ev){
    const prevDate=ev.date
    ev.date=targetDate
    chosen47=targetDate
    lastCalMove={kind:'local',id:ev.id,from:prevDate,to:targetDate,title:ev.title}
    drag.ghost?.remove()
    drag.card.remove()
    saveCalendar()
    render()
    const landed=$(`[data-drag-event="${CSS.escape(ev.id)}"]`)
    if(landed&&!reduce.matches){
     landed.animate([{transform:'translateY(-4px) scale(1.03)',opacity:.88},{transform:'none',opacity:1}],{duration:220,easing:'cubic-bezier(0.22, 1, 0.36, 1)'})
    }
    showCalToast(`Agenda dipindahkan ke ${fmt47(targetDate,{weekday:'long',day:'numeric',month:'short',year:'numeric'})}${state.googleConnected?' · Tersinkron ke Google Calendar':''}`,true)
    return
   }
  }
  // Snap back on cancel or invalid drop
  const cleanup=()=>{
   if(!drag.card.isConnected)return
   drag.ghost?.remove()
   drag.card.classList.remove('v2-is-dragging')
   drag.card.removeAttribute('style')
  }
  if(reduce.matches){cleanup();return}
  drag.card.style.transition='transform 200ms cubic-bezier(0.165, 0.84, 0.44, 1)'
  drag.card.style.transform='translate3d(0,0,0) scale(1)'
  setTimeout(cleanup,205)
 }
 document.addEventListener('pointerup',e=>finishDrag(e,false))
 document.addEventListener('pointercancel',e=>finishDrag(e,true))
}
initCalendarDrag()

function calendar47(){
const today=day47(),first=month47(0),mon=s=>shift47(s,-((date47(s).getUTCDay()+6)%7)),list=combined48(),on=s=>list.filter(x=>x.date===s&&(filter47==='Semua'||filter47===x.kind))
const month=Array.from({length:42},(_,i)=>shift47(mon(first),i)),days=mode47==='month'?month:mode47==='week'?Array.from({length:7},(_,i)=>shift47(mon(chosen47),i)):[chosen47]
const active=on(chosen47),title=fmt47(first,{month:'long',year:'numeric'})
const syncBtn=signed?(state.googleConnected?btn('Sinkronkan Google','googleSync',true):btn('Hubungkan Google Calendar','googleConnect',true)):''
return header46('My Calendar',[['My Calendar']])+`<section class="wide46 cal47 v2-inner-page">
<div class="row v2-page-head"><div><h1>My Calendar</h1><p>${signed?uname():'Tamu'} &nbsp;·&nbsp; WITA &nbsp;·&nbsp; ${state.googleConnected?'Tersinkron dengan Google Calendar':signed?'Tersimpan di akun Ruang Belajar':'Tersimpan di browser ini'}</p></div><div class="flex">${syncBtn}${btn('+ Tambah agenda','new47')}</div></div>
${calendarGoogle()}${switch48()}<div class="layout47"><div><section class="paper47"><div class="row"><strong>${title}</strong><div>${link('‹','prevM47')}${link('›','nextM47')}</div></div><div class="mini47">${'Sen Sel Rab Kam Jum Sab Min'.split(' ').map(s=>`<small>${s}</small>`).join('')}${month.map(s=>`<button data-do="date${s}" title="${fmt47(s)}" class="${s===chosen47?'selected47':''} ${s.slice(0,7)!==first.slice(0,7)?'dim47':''} ${on(s).length?'has47':''}">${+s.slice(-2)}</button>`).join('')}</div></section>
<section class="paper47"><h3>${fmt47(chosen47,{weekday:'long',day:'numeric',month:'short'})}</h3>${dayList48(active)}${link('+ Tambah agenda','new47')}</section></div>
<div class="paper47"><div class="row bar47"><div>${link('‹','prev47')}${btn('Hari ini','today47',true)}${link('›','next47')}</div><div>${[['day','Harian'],['week','Mingguan'],['month','Bulanan']].map(([v,t])=>`<button aria-pressed="${mode47===v}" data-do="view${v}">${t}</button>`).join('')}</div><select aria-label="Filter kalender" id="filter47">${options(['Semua','Kuliah','Tugas','Kegiatan','Google'],filter47)}</select></div>
<div class="v2-cal-legend"><span><i class="dot-kuliah"></i>Kuliah (tetap)</span><span><i class="dot-tugas"></i>Tugas</span><span><i class="dot-kegiatan"></i>Kegiatan</span><span><i class="dot-google"></i>Google Calendar</span><span class="v2-drag-pill">Drag &amp; Drop aktif · Geser agenda pribadi &amp; Google ke tanggal lain</span></div>
<div class="dates47 ${mode47}">${days.map(s=>`<section data-cal-date="${s}" class="${s===today?'today47':''} ${s===chosen47?'focus47':''}"><button class="day47" data-do="date${s}">${fmt47(s,{weekday:'short'})} <b>${+s.slice(-2)}</b></button>${on(s).map(cell48).join('')}<button class="plus47" aria-label="Tambah ${fmt47(s)}" data-do="add${s}">+</button></section>`).join('')}</div><small class="v2-cal-foot">Geser kartu Tugas, Kegiatan, atau Google Calendar ke tanggal lain untuk menjadwal ulang. Jadwal kuliah mengikuti blok aktif dan tetap.</small></div></div></section>`
}
function form47(id){
const arr=events47(),x=arr.find(x=>x.id===id),e=x||{title:'',date:['home','guest'].includes(route)?day47():chosen47,time:'09:00',minutes:60,kind:'Tugas',notes:''}
popup(x?'Detail agenda':'Tambah agenda',`<form id="calForm47" class="stack v2-form"><label>Judul<input required name="title" maxlength="95" value="${safe(e.title)}" placeholder="Misalnya, latihan anamnesis KMS"></label><div class="v2-form-row"><label>Jenis<select name="kind">${options(['Tugas','Kegiatan'],e.kind)}</select></label><label>Tanggal<input type="hidden" required min="1900-01-01" max="2100-12-31" name="date" value="${e.date}"><button id="pick49" type="button" aria-expanded="false" aria-controls="days49"></button></label></div><div hidden id="days49"></div><div class="v2-form-row"><label>Mulai (WITA)<input type="time" required name="time" value="${e.time}"></label><label>Durasi (menit)<input type="number" required name="minutes" min="1" max="1440" value="${e.minutes}"></label></div><label>Catatan<textarea name="notes" rows="3" maxlength="800" placeholder="Catatan singkat (opsional)…">${safe(e.notes)}</textarea></label><button class="btn primary v2-btn-full">Simpan agenda</button>${state.googleConnected?'<small class="v2-modal-note">Perubahan agenda ini ikut tersinkron ke Google Calendar.</small>':'<button type="button" class="btn v2-btn-full" id="google47">Tambahkan ke Google Calendar ↗</button><small class="v2-modal-note">Hubungkan Google Calendar di My Calendar untuk menyimpan otomatis.</small>'}${x?'<button type="button" class="v2-danger-link" data-do="del'+id+'">Hapus agenda</button>':''}</form>`)
const form=$('#calForm47');picker49(form)
function commit(google){
if(!form.reportValidity())return
const v=Object.fromEntries(new FormData(form));v.title=v.title.trim();if(!v.title){form.elements.title.value='';form.reportValidity();return}
if(google){
const start=Date.parse(v.date+'T'+v.time+':00+08:00'),stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace('.000','')
const params=new URLSearchParams({action:'TEMPLATE',text:v.title,details:v.notes,dates:stamp(start)+'/'+stamp(start+60000*v.minutes)})
window.open('https://calendar.google.com/calendar/render?'+params,'_blank','noopener,noreferrer')
}
if(x)Object.assign(x,v);else arr.push({...v,id:String(Date.now()),done:false})
chosen47=v.date;filter47='Semua';saveCalendar();go(route==='home'?'home':'calendar')}
form.onsubmit=e=>{e.preventDefault();commit(false)}
if($('#google47'))$('#google47').onclick=()=>commit(true)
}
function action47(id){
if(id==='googleConnect'){location.assign(accountPath+'/login?return=%2Fruang-belajar%2F&calendar=1');return true}
if(id==='googleSync'){googleSync();return true}
if(id==='googleDisconnect'){
 popup('Putuskan Google Calendar?','<p>Agenda yang sudah tersimpan di Google tetap ada.</p>'+btn('Putuskan','googleDisconnectYes')+btn('Batal','close',true))
 return true
}
if(id==='googleDisconnectYes'){
 fetch(calendarURL,{method:'DELETE'}).then(r=>{if(!r.ok)throw Error();state.googleConnected=false;googleState='disconnected';googleEvents=[];modal.close();render()}).catch(()=>popup('Koneksi belum terputus',btn('Coba lagi','googleDisconnectYes')))
 return true
}
if(id.startsWith('gcal')){googleDetail(id);return true}
if(id==='calToday49'){chosen47=day47();filter47='Semua';go('calendar');return true}

if(['home','guest'].includes(route)&&id.startsWith('erase')){const list=events47(),i=list.findIndex(x=>x.id===id.slice(5));if(i>=0)list.splice(i,1);saveCalendar();go('home');return true}
if(id==='week48'){goClass48();mode47='week';render();return true}
if(id.startsWith('lecture48-')){open48(id);return true}
if(id==='new47')form47()
else if(/^add\d{4}-/.test(id)){chosen47=id.slice(3);form47()}
else if(/^edit\d+$/.test(id))form47(id.slice(4))
else if(/^del\d+$/.test(id))popup('Hapus agenda?',btn('Hapus','erase'+id.slice(3))+btn('Batal','close',true))

else if(route==='calendar'){
if(/^done\d+$/.test(id)){const x=events47().find(x=>x.id===id.slice(4));x.done=!x.done;saveCalendar()}
else if(/^erase\d+$/.test(id)){const a=events47(),j=a.findIndex(x=>x.id===id.slice(5));if(j>=0)a.splice(j,1);saveCalendar();modal.close()}
else if(id.startsWith('view'))mode47=id.slice(4)
else if(id.startsWith('date'))chosen47=id.slice(4)
else if(id==='today47')chosen47=day47()
else if(/^(next|prev)M?47$/.test(id)){const n=id.startsWith('next')?1:-1;chosen47=mode47==='month'||id.includes('M')?month47(n):shift47(chosen47,n*(mode47==='day'?1:7))}
else return false
render()
if(route==='calendar'&&googleRange!==month47(0))scheduleGoogle()
}else return false
return true}

document.addEventListener('change',e=>{if(e.target.id==='filter47'){filter47=e.target.value;render()}})
function agenda47(){
 const rows=combined48().filter(x=>x.date===day47()).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))
 if(!rows.length)return '<div class="v2-agenda-empty"><p>Belum ada agenda hari ini.</p><button class="btn v2-add-agenda" data-do="new47">+ Tambah agenda</button></div>'
 return '<div class="daily49">'+rows.map(x=>`<button class="slot49" title="${safe(x.title).replaceAll('"','&quot;')}" data-do="${['Kuliah','Google'].includes(x.kind)?x.id:'edit'+x.id}"><time>${x.time||'Tanpa jam'}</time><span><small>${x.kind}${x.done?' · Selesai':''}</small><strong>${safe(x.title)}</strong></span>›</button>`).join('')+'</div>'
}
function picker49(form){
 const input=form.elements.date,trigger=form.querySelector('#pick49'),grid=form.querySelector('#days49')
 let first=input.value.slice(0,7)+'-01'
 function paint(){
 trigger.textContent=fmt47(input.value,{day:'numeric',month:'short',year:'numeric'})+'　▾'
 const start=shift47(first,-((date47(first).getUTCDay()+6)%7))
 grid.innerHTML='<div class="row"><button type="button" aria-label="Bulan sebelumnya" data-delta="-1" '+(first==='1900-01-01'?'disabled':'')+'>‹</button><b aria-live="polite">'+fmt47(first,{month:'long',year:'numeric'})+'</b><button type="button" aria-label="Bulan berikutnya" data-delta="1" '+(first==='2100-12-01'?'disabled':'')+'>›</button></div>'+
 'Sen Sel Rab Kam Jum Sab Min'.split(' ').map(d=>'<small>'+d+'</small>').join('')+Array.from({length:42},(_,i)=>{
 const d=shift47(start,i)
 return `<button type="button" data-day="${d}" aria-label="${fmt47(d)}" aria-pressed="${d===input.value}" class="${d.slice(0,7)!==first.slice(0,7)?'dim49':''}" ${d<'1900-01-01'||d>'2100-12-31'?'disabled':''}>${+d.slice(-2)}</button>`}).join('')+'<button type="button" data-day="'+day47()+'">Hari ini</button>'
 }
 function toggle(open){grid.hidden=!open;trigger.setAttribute('aria-expanded',open);if(open){first=input.value.slice(0,7)+'-01';paint();grid.querySelector('[aria-pressed=true]').focus()}else trigger.focus()}
 trigger.onclick=()=>toggle(grid.hidden)
 grid.onclick=e=>{const {day,delta}=e.target.dataset;if(day){input.value=day;paint();toggle(false)}else if(delta){const d=date47(first);d.setUTCMonth(d.getUTCMonth()+Number(delta));first=d.toISOString().slice(0,10);paint();grid.querySelector('[data-delta="'+delta+'"]').focus()}}
 form.onkeydown=e=>{if(e.key==='Escape'&&!grid.hidden){e.preventDefault();toggle(false)}}
 paint()
}
function options(list,v){return list.map(x=>`<option ${x==v?'selected':''}>${safe(x)}</option>`).join('')}

const clean47=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
let topicRequest
function getStudyTopics(){
 if(!topicRequest)topicRequest=fetch('/generated/study-topics.json').then(response=>{
   if(!response.ok)throw Error('Indeks pencarian tidak tersedia')
   return response.json()
 }).catch(error=>{topicRequest=null;throw error})
 return topicRequest
}
const library47=[...features.map(([t,d],i)=>[i,t,'Fitur belajar','',d]),...[['Katalog Kuliah',9],['Arsip Kelas',10],['Sumber Belajar',11],['Flashcard','flashcards'],['Mode Fokus','focus'],['My Calendar','calendar'],['Rekap Nilai','grade'],['Leaderboard','rank']].map(([t,i])=>[i,t,'Menu','',''])]
let matches47=[],pending47
function search47(){return `<div class="search47"><div><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><input autocomplete="off" type="search" id="global47" placeholder="Cari skenario, penyakit, obat, jadwal, atau fitur…" aria-label="Cari di Ruang Belajar"><kbd>Ctrl K</kbd></div><section hidden id="results47"></section></div>`}
document.addEventListener('input',async e=>{
if(e.target.id!=='global47')return
const out=$('#results47'),q=clean47(e.target.value)
out.hidden=!q;if(!q)return
out.innerHTML='<small role="status">Mencari materi…</small>'
let topics=[]
let incomplete=false
try{topics=await getStudyTopics()}catch{incomplete=true}
if(!out.isConnected||q!==clean47(e.target.value)||out.hidden)return
const words=q.split(' ')
matches47=[...library47,...topics,...combined48().map(x=>['calendar',x.title,x.date,x.id,x.notes]),...state.records.map(x=>['grade',x.title,'Rapor Akademik',x.sem,x.code])].filter(r=>{const all=r[5]??=clean47([r[1],r[2],r[4]].join(' '));return words.every(w=>all.includes(w))}).sort((a,b)=>Number(b[5].startsWith(q))-Number(a[5].startsWith(q))||([1,5,7,6,8,3,2,4,0].indexOf(a[0])-[1,5,7,6,8,3,2,4,0].indexOf(b[0])))
out.innerHTML=`<small role="status">${matches47.length?matches47.length+' hasil':'Tidak ada hasil. Coba kata kunci lain.'}</small>`+matches47.slice(0,60).map(([,t,label],j)=>`<button data-do="find47-${j}"><span>${safe(t)}</span><small>${safe(label)}</small></button>`).join('')+(matches47.length>60?'<small>Persempit pencarian untuk melihat hasil lainnya.</small>':'')+(incomplete?'<small>Indeks materi belum tersedia. Ketik ulang untuk mencoba lagi.</small>':'')
})
document.addEventListener('keydown',e=>{
if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!modal.open&&!signed&&route==='guest'){e.preventDefault();unlockModal('search');return}
const input=$('#global47'),out=$('#results47')
if(!input||modal.open)return
if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();input.focus();input.select()}
if(!e.target.closest('.search47'))return
if(e.key==='Escape'){out.hidden=true;input.focus()}
if(e.key==='Enter'&&e.target===input&&!out.hidden)out.querySelector('button')?.click()
if(['ArrowDown','ArrowUp'].includes(e.key)&&!out.hidden){e.preventDefault();const items=[input,...out.querySelectorAll('button')];items[(items.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus()}
})
document.addEventListener('click',e=>{const o=$('#results47');if(o)o.hidden=!e.target.closest('.search47')||!$('#global47').value.trim()})
function jump47(j){
const r=matches47[j], [i,t,l,k]=r
if(i==='calendar'){if(k)chosen47=l;go(i);if(k?.startsWith('lecture48-'))open48(k);else if(k?.startsWith('gcal'))googleDetail(k);else if(k)form47(k);return}
if(i==='grade'){if(!signed)return go('login');if(k)state.sem=k;gradeSheet='report';go('grade');return}
if(typeof i==='string')return go(i)
pending47=l==='Fitur belajar'||l==='Menu'?null:r;go('feature'+i)
}
document.addEventListener('visibilitychange',()=>{
 document.documentElement.classList.toggle('paused43',document.hidden)
 $('#reader')?.contentDocument?.documentElement.classList.toggle('paused43',document.hidden)
})
function busyFrame(frame){
 const began=performance.now()
 const token=Symbol()
 frame.loadingToken=token
frame.classList.add('waiting47')
let cover=$('#cover47')
if(!cover){cover=document.createElement('div');cover.id='cover47';cover.setAttribute('role','status');cover.setAttribute('aria-label','Memuat fitur');cover.innerHTML='<i></i><i></i><i></i>';frame.before(cover)}
cover.hidden=false

 const done=()=>{
   if(frame.loadingToken!==token)return
   frame.classList.remove('waiting47')
   cover.hidden=true
 }
 const timeout=setTimeout(done,6000)
 return ()=>{clearTimeout(timeout);setTimeout(done,Math.max(0,180-(performance.now()-began)))}
}
async function locate47(d,[i,t,l,key]){
const $d=s=>d.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms)),change=(sel,val,type='input')=>{let n=$d(sel);if(n){n.value=val;n.dispatchEvent(new d.defaultView.Event(type,{bubbles:true}))}}
if(i===1){
$d('#openAnamnesisBtn')?.click()
for(let j=0;j<50;j++){const el=$d('.an-case-btn[data-id="'+key+'"]');if(el){el.click();el.scrollIntoView({block:'nearest',behavior:'instant'});return}await wait(30)}
}
if(i===5){change('#recipe-search',t);const target=[...d.querySelectorAll('.resep-sum-title')].find(el=>el.textContent===t);if(target)target.closest('details').open=true}
if(i===8){change('[data-skdi-edition]',key,'change');await wait(80);change('[data-skdi-query]',t)}
if(i===2)change('#searchScenarioInput',key)
if(i===6){$d('#toggleCatalogBtn[aria-expanded=false]')?.click();change('#catalogSearchInput',t)}
if(i===7){const [b,p]=key.split('|');change('#metpen-block',b,'change');change('#metpen-package',p,'change')}
if(i===4||i===0){const target=i===4?[...d.querySelectorAll('.exam-departments summary')].find(el=>clean47(el.textContent).startsWith(clean47(t.split(/\d+ soal/)[0]))):[...d.querySelectorAll('.study-slot')].find(el=>'jadwal-'+el.dataset.day===key&&el.textContent.includes(t))||d.getElementById(key);if(target){for(let a=target;a;a=a.parentElement)if(a.tagName==='DETAILS')a.open=true;target.scrollIntoView({behavior:'instant'})}}
}

function materiBar(locked=false){
 const items=[['Katalog Kuliah','feature9'],['Arsip Kelas','feature10'],['Sumber Belajar','feature11']]
 return `<section class="v2-materi-bar" aria-label="Materi blok"><strong>Materi blok</strong><div class="v2-materi-links">${items.map(([label,id])=>locked
  ?`<button class="btn v2-materi-btn is-locked" data-unlock="${id}" aria-label="${label} · Masuk dengan Google untuk membuka"><span>${label}</span><span class="v2-lock-ic" aria-hidden="true">${icon('lock')}</span></button>`
  :`<button class="btn v2-materi-btn" data-do="${id}"><span>${label}</span></button>`
 ).join('')}</div></section>`
}
function dashboard(){
 if(!signed){
  return `<div class="v2-guest-banner" role="region" aria-label="Mode pratinjau tamu"><div class="v2-guest-banner-copy"><span class="v2-preview-pill">Mode pratinjau</span><span>Masuk gratis dengan Google untuk membuka 11 fitur belajar, My Calendar, Rekap nilai, dan Leaderboard.</span></div><button class="btn primary v2-banner-cta" data-do="google">Masuk dengan Google</button></div>
  ${head3(true)}
  <div class="search47 v2-search-locked"><button type="button" class="v2-search-trigger" data-unlock="search" aria-label="Cari fitur atau topik · Masuk dengan Google untuk membuka"><span class="v2-search-q"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg><span>Cari fitur atau topik (masuk dengan Google untuk membuka hasil)…</span></span><kbd>Ctrl K</kbd></button></div>
  <div class="today4 v2-today">
   <section class="sky dashboard v2-osce-hero"><div class="meta">PRATINJAU OSCE &nbsp;/&nbsp; CONTOH PROGRES</div><h2>Pemeriksaan telinga</h2><p>Contoh progres · 6 dari 10 langkah selesai</p>${segMeter(6,10)}<div class="v2-hero-btn-wrap"><button class="btn primary" data-do="google">Masuk dengan Google untuk mulai &nbsp;→</button></div></section>
   <section class="panel plan4 v2-agenda-card"><div class="row"><h3>Agenda hari ini <small>· WITA</small></h3><button class="v2-preview-tag" data-unlock="calendar" aria-label="Agenda hari ini · Masuk dengan Google untuk membuka">${icon('lock')}<span>Pratinjau</span></button></div>
   <button class="v2-sample-slot" data-unlock="calendar" aria-label="Contoh agenda Praktikum THT · Masuk dengan Google untuk membuka"><strong>09.00 WITA · Praktikum THT</strong><small>Lab. Keterampilan Klinik · Sinkron Google Calendar</small></button>
   <button class="row recap-link v2-locked-recap" data-unlock="grade" aria-label="Rekap nilai · Masuk dengan Google untuk membuka"><span>Rekap nilai · 3,68 IPK</span><b>Masuk <span class="v2-lock-ic" aria-hidden="true">${icon('lock')}</span></b></button></section>
  </div>
  <div class="v2-feat-head"><h2 class="feature-heading">Fitur belajar</h2><span class="v2-lock-cue">${icon('lock')}<span>Masuk dengan Google untuk membuka semua fitur</span></span></div>
  ${grid(false,true)}
  ${materiBar(true)}`
 }
 return `${head3(true)}${search47()}<div class="today4 v2-today"><section class="sky dashboard v2-osce-hero"><div class="meta">Belajar OSCE &nbsp;/&nbsp; Skill Lab 4</div><h2>Pemeriksaan telinga</h2><p>6 dari 10 langkah selesai</p>${segMeter(6,10)}<div class="v2-hero-btn-wrap"><button class="btn primary" data-do="feature1">Lanjutkan latihan &nbsp;→</button></div></section><section class="panel plan4 v2-agenda-card"><div class="row"><h3>Agenda hari ini <small>· WITA</small></h3>${link('Kalender','calToday49')}</div>${agenda47()}<button class="row recap-link" data-do="showReport"><span>Rekap nilai</span><b>${stats(state.records).gpa} · IPK &nbsp; ›</b></button></section></div><div class="v2-feat-head"><h2 class="feature-heading">Fitur belajar</h2></div>${grid(false,false)}${materiBar(false)}`
}
function catalogue(){return header46('Fitur belajar',[['Fitur belajar']])+`<section class="wide46">${head3(false)}${grid(false,false)}<h2 class="sep">Materi blok</h2>${grid(true,false)}${materialLink()}</section>`}
function materialLink(){return `<a class="materi" href="/ruang-belajar/${blockPaths[state.block]||'materi/'}">Semua materi blok dan tutorial</a>`}
function content(){
 if(!signed&&route!=='guest')return dashboard()
 if(route.startsWith('feature')&&route!=='features')return toolView(+route.slice(7));if(route==='guest')return dashboard();
switch(route){
case 'calendar':return calendar47()
case 'home':return dashboard()
case 'features':return catalogue()
case 'grade':return gradeView()
case 'account':{const pm=v3SelfCustom.presenceMode||'online',st=v3SelfCustom.status||'online',curBio=(v3SelfCustom.bio||'').slice(0,160);return header46('Edit profil',[['Edit profil']])+`<div class="stack wide46 v3-account"><h1>Edit profil</h1><div class="panel row"><div class="account-person v3-live-preview">${framedAvatar(person().username,googlePicture,v3SelfCustom.frame,'profile-avatar',st)}<div><small>Akun Google</small><h3 class="wrap3">@${esc(person().username)}</h3><p class="wrap3">${esc(person().uni)}</p><p>${person().role}${person().role==='Mahasiswa'?' · Semester '+person().semester:''}</p>${curBio?`<p class="v3-prof-bio is-inline">${esc(curBio)}</p>`:''}<div class="profile-actions">${link("Edit biodata","editProfile")}${link("Muat foto dari Google","googlePicture53")}</div></div></div>${btn('Keluar','logout',true)}</div><section class="panel v3-bio-card" aria-labelledby="v3BioHeading"><div class="v3-bio-head"><h3 id="v3BioHeading">Bio profil</h3><span class="v3-bio-count v3-num" id="v3BioCount">${curBio.length}/160</span></div><textarea id="v3BioInput" maxlength="160" rows="2" placeholder="Misal: Mahasiswa semester 5 yang lagi fokus persiapan OSCE dan CBT.">${esc(curBio)}</textarea><div class="v3-bio-foot"><small>Tampil di profil publik saat teman mengklik namamu di Leaderboard.</small><button type="button" class="btn primary" data-do="saveBio">Simpan bio</button></div></section><section class="v3-cust-highlight v3-live-preview" aria-label="Kustomisasi banner dan frame"><div class="v3-cust-hi-banner" style="background-image:url(${bannerSrc(v3SelfCustom.banner)})"><span class="v3-banner-pill">${esc((V3_BANNERS.find(b=>b.id===v3SelfCustom.banner)||V3_BANNERS[0]).name)}</span></div><div class="v3-cust-hi-body"><div class="v3-cust-hi-left">${framedAvatar(person().username,googlePicture,v3SelfCustom.frame,'profile-avatar',st)}<div><strong>Kustomisasi Banner &amp; Frame Avatar</strong><p>Pilih banner, dekorasi avatar menyala, title profil, dan badge favoritmu — semua Rp0.</p></div></div><button type="button" class="btn primary v3-cust-hi-cta" data-do="openCustomize">${icon('sparkles')}<span>Kustomisasi Banner &amp; Frame</span></button></div></section><div class="stack v3-account-sec"><h3>Status kehadiran</h3><div class="v3-presence-picker" role="group" aria-label="Status kehadiran">${[['online','Online','Tampil aktif saat membuka Ruang Belajar'],['focus','Sedang Fokus','Tandai sedang fokus belajar'],['invisible','Tampil Offline','Sembunyikan status online dari teman']].map(([m,lbl,desc])=>`<button type="button" class="v3-presence-opt" data-presence-mode="${m}" aria-pressed="${pm===m}"><span class="v3-status-dot st-${m==='invisible'?'offline':m}" aria-hidden="true"></span><span><strong>${lbl}</strong><small>${desc}</small></span></button>`).join('')}</div></div></div>`}
case 'settings':return header46('Pengaturan',[['Pengaturan']])+`<div class="stack wide46 v3-account"><h1>Pengaturan</h1><div class="stack v3-account-sec"><h3>Tampilan</h3>${themeOptions()}</div><div class="stack v3-account-sec"><h3>Progres belajar</h3><p>Profil, agenda pribadi, rapor, durasi fokus, flashcard, dan rekap nilai mengikuti akun Google kamu.</p></div></div>`
case 'customize':return customizeView()
case 'focus':return focusView()
case 'flashcards':return flashcardsView()
case 'flashcard-editor':return flashcardEditorView()
case 'rank':return header46('Leaderboard',[['Leaderboard']])+rank53()
}}
function render(){stopPreview();stopPreview=()=>{};
wasMobileGate=needsDesktopMode()
if(wasMobileGate){
 document.body.className=(state.dark?'dark ':'')+'is-mobile-gate'
 if(state.themePalette==='pink'||state.themePalette==='black')document.body.dataset.rbTheme=state.themePalette
 else delete document.body.dataset.rbTheme
 app.innerHTML=mobileGate()
 return
}
document.body.className=(state.dark?'dark ':'')+(state.slim?'slim ':'')+(route==='focus'&&v3Focus.fullscreen?'is-focus-fullscreen':'')
if(state.themePalette==='pink'||state.themePalette==='black')document.body.dataset.rbTheme=state.themePalette
else delete document.body.dataset.rbTheme
app.innerHTML=route==='profile'?profile():route==='landing'?landing():['login','signup'].includes(route)?auth():shell(content())
if(route==='landing'){if(visitors){visitors.classList.add('stats');$('#visitors').append(visitors)}startV2Landing();schedule()}
if(route==='focus'){startRainCanvas();const rc=$('#v3RainCanvas');if(rc)v3RainIO.observe(rc)}else{stopRainCanvas();v3RainIO.disconnect()}
roleUI();syncNav();if($('#reader'))mount(+route.slice(7));if(route==='grade'&&gradeSheet==='calc')update()
}
function roleUI(){
 const form=$('#profileForm');if(!form)return
 const field=form.elements.semester,hide=form.elements.role.value!=='Mahasiswa'
 field.disabled=hide;field.closest('label').hidden=hide
}
function go(id){
 if(!signed&&!['landing','login','signup','guest','profile'].includes(id)){
  if(route!=='guest'&&route!=='landing'){route='guest';render()}
  unlockModal(id)
  return
 }
 if(location.hash)history.replaceState(null,'',location.href.split('#')[0]);if(signed&&!state.profile && id!=='profile')id='profile';v3ProfileMenuOpen=false;if(id!=='focus'&&v3Focus.fullscreen)setFocusFullscreen(false);modal.close();route=id;simulation=false;render();window.scrollTo(0,0)
}
function popup(title,body,rawTitle=false){
 if(!modal.open)unlockReturnEl=document.activeElement instanceof HTMLElement?document.activeElement:null
 modal.classList.remove('v2-unlock-dialog','v3-profile-dialog','v3-changelog-dialog')
 modal.innerHTML='<div class="row v2-modal-head">'+(rawTitle?title:'<h3>'+title+'</h3>')+'<button class="v2-unlock-x" data-do="close" aria-label="Tutup dialog">'+icon('x')+'</button></div><div class="stack" style="margin-top:16px">'+body+'</div>'
 if(!modal.open)modal.showModal()
}
let gradeSheet='report'
const semesters=[1,2,3,4,5,6,7,8]
function persistReport(){
 savePlan()
 go('grade')
}
function gradeView(){
 const tabs=[['showReport','report','Rapor Akademik'],['showCalc','calc','Hitung Nilai Akhir'],['showScale','scale','Skala nilai']]
 const title=tabs.find(([,sheet])=>sheet===gradeSheet)[2]
 const sub=gradeSheet==='report'?`Rapor Akademik &nbsp;·&nbsp; Semester ${state.sem} &nbsp;·&nbsp; Tersimpan di akun Google`:`Akun Ruang Belajar &nbsp;/&nbsp; Semester ${state.sem}`
 const headAction=gradeSheet==='report'?btn('+ Tambah nilai','new43'):gradeSheet==='calc'?`<div class="flex">${btn('Ganti blok','block',true)}${btn(simulation?'Tutup simulasi':'Simulasikan nilai','sim',true)}</div>`:btn('Ganti blok','block',true)
 return header46(title,[['Rekap nilai']])+
 `<section class="academic v2-inner-page"><div class="row v2-page-head"><div><h1>Rekap nilai</h1><p>${sub}</p></div>${headAction}</div>
 <nav class="tabs43" aria-label="Bagian rekap nilai">${tabs.map(([id,sheet,text])=>`<button data-do="${id}" aria-current="${gradeSheet===sheet}">${text}</button>`).join('')}</nav>
 ${gradeSheet==='report'?rapor():gradeSheet==='calc'?grades():scaleView()}</section>`
}
const letters=['A','A−','B+','B','B−','C+','C','D+','D','E'],points=[4,3.75,3.5,3,2.75,2.5,2,1.5,1,0]
const fmt=n=>Number(n).toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})
function stats(records){let credits=0,quality=0;for(let c of records){credits+=c.credit;quality+=c.credit*points[letters.indexOf(c.letter)]}return {credits,quality,gpa:credits?fmt(quality/credits):'—'}}
function rapor(){
let records=state.records.filter(c=>c.sem===state.sem),{credits,quality,gpa}=stats(records)
return `<div class="card43 stats43">${[['Semester',state.sem,state.sem%2?'Ganjil':'Genap'],['Kredit semester',credits+' SKS',records.length+' mata kuliah'],['Jumlah mutu',fmt(quality),'Kredit × bobot nilai'],['IP semester',gpa,'IPK simulasi  ·  '+stats(state.records).gpa]].map(([s,n,d])=>`<div><span>${s}</span><b>${n}</b><span>${d}</span></div>`).join('')}</div>
<div class="row courses"><h2>Mata kuliah</h2><div class="flex"><select id="semester43" aria-label="Semester">${semesters.map(n=>`<option value="${n}" ${n===state.sem?'selected':''}>Semester ${n}</option>`).join('')}</select>${btn('+ Tambah nilai','new43')}</div></div>
<div class="card43"><table><thead><tr>${['Kode','Mata kuliah','SKS (K)','Huruf','Bobot (N)','K × N'].map(s=>`<th>${s}</th>`).join('')}</tr></thead><tbody>${records.map(c=>`<tr><td>${safe(c.code)}</td><td><button data-do="edit43-${state.records.indexOf(c)}">${safe(c.title)}</button></td><td>${c.credit}</td><td><b>${c.letter}</b></td><td>${fmt(points[letters.indexOf(c.letter)])}</td><td>${fmt(c.credit*points[letters.indexOf(c.letter)])}</td></tr>`).join('')||'<tr><td colspan="6">Belum ada nilai di semester ini.</td></tr>'}</tbody><tfoot><tr><td></td><td>Total semester</td><td>${credits}</td><td></td><td></td><td>${fmt(quality)}</td></tr></tfoot></table></div>
<p class="muted foot43">Pilih nama mata kuliah untuk mengedit nilai. IPK simulasi mencakup semua semester yang diisi, termasuk mata kuliah yang diulang.</p>`
}
function courseForm(idx){
let c=state.records[idx]||{title:'',code:'',sem:state.sem,credit:3,letter:'A'}
popup(idx<0?'Tambah nilai':'Edit nilai',`<form id="course43" class="stack"><label>Nama mata kuliah<input required maxlength="90" name="title" value="${safe(c.title)}"></label><label>Kode<input required maxlength="16" name="code" value="${safe(c.code)}"></label><div class="flex"><label>Semester<select name="sem">${options(semesters,c.sem)}</select></label><label>SKS<input type="number" name="credit" min="1" max="40" required value="${c.credit}"></label><label>Huruf<select name="letter">${options(letters,c.letter)}</select></label></div><p role="alert"></p><button class="btn primary" type="submit">Simpan nilai</button></form>${idx>=0?link('Hapus mata kuliah','remove43-'+idx):''}`)
let form=$('#course43')
function collect(){let v=Object.fromEntries(new FormData(form));v.title=v.title.trim();v.code=v.code.trim().toUpperCase();v.sem=+v.sem;v.credit=+v.credit;if(!v.title||!v.code){form.querySelector('p').textContent='Lengkapi nama dan kode.';return}return v}
form.onsubmit=e=>{e.preventDefault();let v=collect();if(!v)return;if(state.records.some((a,j)=>j!==idx&&a.sem===v.sem&&a.code===v.code)){form.querySelector('p').textContent='Kode sudah dipakai pada semester ini.';return}state.records[idx<0?state.records.length:idx]=v;state.sem=v.sem;persistReport()}
}
document.addEventListener('change',e=>{
 if(e.target.id==='semester43'){state.sem=Number(e.target.value);render()}
})
const ulmScale=[['A',80],['A−',77],['B+',75],['B',70],['B−',67],['C+',64],['C',60],['D+',50],['D',40],['E',0]]
function current(){
return state.grades[state.block]??={rows:[['Tutorial',30,''],['OSCE',20,''],['Ujian blok',50,'']],scale:structuredClone(ulmScale),target:80}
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
function grades(){
 const d=data()
 return `<div class="v2-subhead"><h2>Komponen penilaian</h2><p>${blocks[state.block]}${simulation?' · Simulasi':''}</p></div>
 <div class="cols43 v2-calc-split"><div class="card43 weights43"><div class="line43 muted">${['Komponen','Bobot %','Nilai','Kontribusi'].map(t=>'<span>'+t+'</span>').join('')}</div>
 ${d.rows.map(([label,weight,score],i)=>`<div class="line43">${input('rows',i,0,label,'Komponen',false)}${input('rows',i,1,weight,'Bobot')}${input('rows',i,2,score,'Nilai')}<output id="r${i}"></output><button aria-label="Hapus komponen ${i+1}" data-do="del${i}">×</button></div>`).join('')}
 <div class="row calc-footer">${link('+ Tambah komponen','add')}<strong id="total" class="v2-weight-pill"></strong></div></div>
 <section class="card43 prediction v2-pred-card"><h2>Perkiraan nilai akhir</h2><div id="v2-calc-warn" class="v2-warn-box" hidden></div><strong id="value"></strong><label>Target nilai<select id="grade-target"></select></label><p id="hint"></p><button class="btn primary v2-btn-full" id="saveCalcBtn" data-do="saveCalcToReport" disabled>Simpan ke rapor</button></section></div>`
}
function scaleView(){
 const rows=data().scale
 const rangeLabel=(i)=>{
  const lo=Number(rows[i][1])
  if(!Number.isFinite(lo))return '—'
  if(i===0)return `${lo} – 100`
  const prev=Number(rows[i-1][1])
  if(!Number.isFinite(prev))return `≥ ${lo}`
  const hi=(prev-0.01).toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2})
  return `${lo} – ${hi}`
 }
 const weightLabel=(ltr)=>{
  const idx=letters.indexOf(String(ltr||'').trim())
  return idx>=0?fmt(points[idx]):'—'
 }
 return `<div class="v2-scale-split">
 <div class="card43 v2-scale-card"><table class="scale43"><thead><tr><th scope="col">Huruf</th><th scope="col">Batas bawah</th><th scope="col">Rentang skor</th><th scope="col">Bobot</th><th scope="col">Aksi</th></tr></thead><tbody>
 ${rows.map(([letter,score],i)=>`<tr><td>${input('scale',i,0,letter,'Huruf',false)}</td><td>${input('scale',i,1,score,'Batas')}</td><td class="v2-scale-range">${rangeLabel(i)}</td><td class="v2-scale-wt">${weightLabel(letter)}</td><td><button aria-label="Hapus huruf ${i+1}" data-do="cut${i}">×</button></td></tr>`).join('')}
 </tbody></table><div class="row calc-footer">${link('+ Tambah huruf','more')}<span class="muted">Urutkan batas menurun hingga 0</span></div></div>
 <section class="card43 v2-ulm-card" aria-label="Standar ULM"><h2>Standar Universitas Lambung Mangkurat</h2><p>Patokan awal dari pedoman blok ${labels48[state.block]}. Kamu bisa menyesuaikan ambang batas sesuai aturan mata kuliahmu.</p><div class="v2-nbl-box"><small>Nilai Batas Lulus (NBL)</small><strong>65 · Setara C+ / B−</strong><span>Minimal kelulusan blok &amp; evaluasi OSCE / CBT.</span></div><div class="v2-ulm-actions"><button class="btn primary v2-btn-full" data-do="applyScale">Terapkan skala</button><button class="btn v2-btn-full" data-do="resetScale">Pulihkan standar ULM</button></div></section></div>`
}
function update(){
const d=data(),r=calc(d)
const w=Number(r.weight.toFixed(2)),diff=Number((100-w).toFixed(2)),badWeight=Math.abs(diff)>0.001
const totalEl=$('#total'),warnEl=$('#v2-calc-warn'),valEl=$('#value'),saveBtn=$('#saveCalcBtn')
if(totalEl){
 totalEl.className='v2-weight-pill'+(badWeight?' is-warn':' is-ok')
 totalEl.textContent=badWeight?`Total ${w}% · ${diff>0?'Kurang '+diff+'%':'Lebih '+Math.abs(diff)+'%'}`:'Total 100% ✓'
}
if(warnEl){
 warnEl.hidden=!badWeight
 warnEl.innerHTML=badWeight?`<strong>Total bobot belum 100%</strong><span>${diff>0?`Tambahkan ${diff}% lagi`:`Kurangi ${Math.abs(diff)}%`} agar perkiraan nilai akhir dapat dihitung dan disimpan ke rapor.</span>`:''
}
if(valEl){
 valEl.hidden=badWeight
 valEl.textContent=r.summary
 valEl.style.fontSize=r.valid?'42px':'20px'
}
if(saveBtn){saveBtn.disabled=!r.valid}
$('#hint').textContent=badWeight?'':(r.hint||'')
$('#grade-target').innerHTML=d.scale.map(([s,v])=>'<option value="'+esc(v)+'" '+(+v===+d.target?'selected':'')+'>'+esc(s)+' · '+esc(v)+'</option>').join('')
d.rows.forEach((row,i)=>$('#r'+i).textContent=row[2]===''?'—':(row[1]*row[2]/100).toFixed(2))
}
app.oninput=e=>{const t=e.target;if(t.id==='grade-target')data().target=+t.value
else if(t.dataset.field){const [g,i,k]=t.dataset.field.split(',');data()[g][i][k]=t.value}else return
if(!simulation)save();if(gradeSheet==='calc')update()}

document.addEventListener('click',async e=>{
if(v3ProfileMenuOpen&&!e.target.closest('.v3-side-prof-wrap')){v3ProfileMenuOpen=false;render()}
const profBtn=e.target.closest('[data-open-profile]')
if(profBtn&&signed){openPublicProfile(profBtn.dataset.openProfile);return}
const studyDeckBtn=e.target.closest('[data-study-deck]')
if(studyDeckBtn){
 const did=studyDeckBtn.dataset.studyDeck
 modal.close()
 let found=[...V3_ADMIN_DECKS,...v3FcCommunityDecks,...v3FcMyDecks].find(d=>d.id===did)
 if(!found){try{const r=await fetch(`${accountPath}/flashcards?id=${encodeURIComponent(did)}`);if(r.ok)found=await r.json()}catch{}}
 if(found){
  v3FcActiveDeck=found;v3FcIdx=0;v3FcFlipped=false;
  v3FcTab=did.startsWith('admin-')?'admin':found.isOwner?'mine':'community';
  if(v3FcTab==='community'&&!v3FcCommunityDecks.some(d=>d.id===found.id))v3FcCommunityDecks.unshift(found);
  go('flashcards');
  loadFlashcardsV3(v3FcTab);
 }
 return
}
const openChatBtn=e.target.closest('[data-open-chat]')
if(openChatBtn){openChatWith(openChatBtn.dataset.openChat);return}
const presBtn=e.target.closest('[data-presence-mode]')
if(presBtn&&signed){
 const nextMode=presBtn.dataset.presenceMode
 v3SelfCustom.presenceMode=nextMode
 v3SelfCustom.status=nextMode==='invisible'?'offline':nextMode
 render()
 pingPresence(nextMode).then(()=>showCalToast(`Status diubah ke ${v3StatusMeta(v3SelfCustom.status).short}.`,false))
 return
}
const pickBan=e.target.closest('[data-pick-banner]')
if(pickBan&&v3CustomDraft){v3CustomDraft.banner=pickBan.dataset.pickBanner;render();return}
const pickFr=e.target.closest('[data-pick-frame]')
if(pickFr&&v3CustomDraft){
 const fr=V3_FRAMES.find(x=>x.id===pickFr.dataset.pickFrame)
 const stats=selfStatsForUnlock(v3CustomDraft)
 if(fr){
  if(!fr.unlock(stats)){
   const prog=fr.prog(stats)
   showCalToast(`Terkunci · Syarat ${fr.req} untuk membuka ${fr.name}${prog?' (saat ini '+prog+')':''}.`,false)
   return
  }
  v3CustomDraft.frame=fr.id;render()
 }
 return
}
const togBadge=e.target.closest('[data-toggle-badge]')
if(togBadge&&v3CustomDraft){
 const bid=togBadge.dataset.toggleBadge,badge=badgeById(bid),stats=selfStatsForUnlock(v3CustomDraft)
 if(badge&&!badge.unlock(stats)){
  showCalToast(`Badge terkunci · ${badge.req}.`,false)
  return
 }
 const arr=v3CustomDraft.pinnedBadges||[]
 const i=arr.indexOf(bid)
 if(i>=0)arr.splice(i,1)
 else if(arr.length<3)arr.push(bid)
 else showCalToast('Maksimal 3 badge dapat ditampilkan.',false)
 v3CustomDraft.pinnedBadges=arr;render();return
}
const fmBtn=e.target.closest('[data-focus-mode]')
if(fmBtn){
 const m=fmBtn.dataset.focusMode
 v3Focus.running=false;clearInterval(v3FocusTick);v3Focus.mode=m;v3Focus.phase='focus'
 if(m==='pomodoro'){v3Focus.focusMin=25;v3Focus.breakMin=5}
 else if(m==='deepwork'){v3Focus.focusMin=50;v3Focus.breakMin=10}
 v3Focus.remaining=v3Focus.focusMin*60;render();return
}
const fpBtn=e.target.closest('[data-focus-preset]')
if(fpBtn){
 const [fm,bm]=fpBtn.dataset.focusPreset.split(',').map(Number)
 v3Focus.running=false;clearInterval(v3FocusTick);v3Focus.phase='focus';v3Focus.focusMin=fm;v3Focus.breakMin=bm;v3Focus.remaining=fm*60;render();return
}
const rpBtn=e.target.closest('[data-rain-profile]')
if(rpBtn){v3Focus.rainProfile=rpBtn.dataset.rainProfile;syncRainAudio();render();return}
const sdBtn=e.target.closest('[data-select-deck]')
if(sdBtn){
 const did=sdBtn.dataset.selectDeck
 const found=[...V3_ADMIN_DECKS,...v3FcCommunityDecks,...v3FcMyDecks].find(d=>d.id===did)
 if(found){v3FcActiveDeck=found;v3FcIdx=0;v3FcFlipped=false;render()}
 return
}
const edBtn=e.target.closest('[data-edit-deck]')
if(edBtn){
 const found=v3FcMyDecks.find(d=>d.id===edBtn.dataset.editDeck)
 if(found){v3EditorDeck=structuredClone(found);v3EditorStatus='Siap diedit';go('flashcard-editor')}
 return
}
const rateBtn=e.target.closest('[data-rate-card]')
if(rateBtn&&v3FcActiveDeck){
 const rating=rateBtn.dataset.rateCard
 v3FcProgress[v3FcActiveDeck.id]=v3FcProgress[v3FcActiveDeck.id]||{}
 v3FcProgress[v3FcActiveDeck.id][v3FcIdx]=rating
 saveFcProgress()
 if(signed)fetch(accountPath+'/flashcards/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({deckId:v3FcActiveDeck.id,progress:v3FcProgress[v3FcActiveDeck.id]})}).catch(()=>{})
 v3FcFlipped=false
 v3FcIdx=(v3FcIdx+1)%Math.max(1,v3FcActiveDeck.cards.length)
 render();return
}
const edVis=e.target.closest('[data-ed-vis]')
if(edVis&&v3EditorDeck){v3EditorDeck.visibility=edVis.dataset.edVis;render();clearTimeout(v3EditorSaveTimer);v3EditorSaveTimer=setTimeout(()=>saveEditorDeck(true),500);return}
const edMove=e.target.closest('[data-ed-move]')
if(edMove&&v3EditorDeck){
 const [i,dir]=edMove.dataset.edMove.split(',').map(Number),j=i+dir
 if(j>=0&&j<v3EditorDeck.cards.length){const tmp=v3EditorDeck.cards[i];v3EditorDeck.cards[i]=v3EditorDeck.cards[j];v3EditorDeck.cards[j]=tmp;render()}
 return
}
const edDel=e.target.closest('[data-ed-del]')
if(edDel&&v3EditorDeck&&v3EditorDeck.cards.length>1){v3EditorDeck.cards.splice(Number(edDel.dataset.edDel),1);render();return}
const pvBtn=e.target.closest('[data-v2-preview]')
if(pvBtn){
 const next=pvBtn.dataset.v2Preview
 if(next===v2PreviewTab)return
 v2PreviewTab=next
 document.querySelectorAll('[data-v2-preview]').forEach(b=>{const on=b.dataset.v2Preview===next;b.setAttribute('aria-selected',on);b.classList.toggle('is-active',on)})
 const panel=$('#v2PreviewPanel')
 if(panel){
  clearTimeout(v2PreviewTimer)
  if(reduce.matches){panel.innerHTML=v2PreviewContent(next);return}
  panel.classList.add('is-swapping')
  v2PreviewTimer=setTimeout(()=>{if(!panel.isConnected)return;panel.innerHTML=v2PreviewContent(next);requestAnimationFrame(()=>panel.classList.remove('is-swapping'))},90)
 }
 return
}
const scBtn=e.target.closest('[data-v2-tab]')
if(scBtn){
 const next=Number(scBtn.dataset.v2Tab)
 if(next===v2ShowcaseTab)return
 v2ShowcaseTab=next
 document.querySelectorAll('[data-v2-tab]').forEach(b=>b.setAttribute('aria-selected',Number(b.dataset.v2Tab)===next))
 positionTabIndicator()
 const panel=$('#v2ShowcasePanel')
 if(panel){
  clearTimeout(v2ShowcaseTimer)
  if(reduce.matches){panel.innerHTML=v2ShowcasePanel(next);return}
  panel.classList.add('is-swapping')
  v2ShowcaseTimer=setTimeout(()=>{if(!panel.isConnected)return;panel.innerHTML=v2ShowcasePanel(next);requestAnimationFrame(()=>panel.classList.remove('is-swapping'))},90)
 }
 return
}
const cbtBtn=e.target.closest('[data-cbt]')
if(cbtBtn){
 v2CbtChoice=cbtBtn.dataset.cbt
 const panel=$('#v2ShowcasePanel')
 if(panel)panel.innerHTML=v2ShowcasePanel(1)
 return
}
const rxBtn=e.target.closest('[data-rx]')
if(rxBtn){
 v2RxChoice=Number(rxBtn.dataset.rx)
 const panel=$('#v2ShowcasePanel')
 if(panel)panel.innerHTML=v2ShowcasePanel(2)
 return
}
const unlockBtn=e.target.closest('[data-unlock]')
if(unlockBtn){
 unlockModal(unlockBtn.dataset.unlock)
 return
}
const t=e.target.closest('[data-do]');if(!t)return
if(performance.now()<suppressCalClickUntil&&t.matches('[data-drag-event]'))return
const id=t.dataset.do
if(id==='undoMove47'){
 if(lastCalMove){
  const m=lastCalMove;lastCalMove=null
  if(m.kind==='google'){
   const gv=googleEvents.find(x=>x.id===m.id)
   if(gv){
    const curStart=gv.startRaw,curEnd=gv.endRaw
    gv.date=m.from;gv.startRaw=m.prevStart;gv.endRaw=m.prevEnd;chosen47=m.from;render()
    showCalToast('Pemindahan agenda Google dibatalkan.',false)
    moveGoogleEventDate(gv,m.to,m.from,curStart,curEnd)
   }
  }else{
   const ev=events47().find(x=>x.id===m.id)
   if(ev){ev.date=m.from;chosen47=m.from;saveCalendar();render();showCalToast('Pemindahan agenda dibatalkan.',false)}
  }
 }
 return
}
if(id==='applyScale'){
 save()
 showCalToast('Skala nilai diterapkan untuk blok aktif.',false)
 return
}
if(id==='saveCalcToReport'){
 const r=calc(data());if(!r.valid)return
 const ltr=r.summary.split('·')[1]?.trim()||'A'
 const code=labels48[state.block].replace(/\s+/g,'')
 const existing=state.records.findIndex(x=>x.sem===state.sem&&x.code===code)
 if(existing>=0){state.records[existing].letter=letters.includes(ltr)?ltr:'A';persistReport();return}
 state.records.push({title:blocks[state.block],code,sem:state.sem,credit:3,letter:letters.includes(ltr)?ltr:'A'})
 persistReport()
 return
}
if(id==='recheckDesktop'){
 if(!needsDesktopMode()){render();return}
 showGateToast('Tampilan masih mode HP. Aktifkan “Situs desktop” di menu browser lalu muat ulang.')
 return
}
if(id==='copyLink'){
 const url=location.href
 const done=()=>showGateToast('Tautan berhasil disalin')
 if(navigator.clipboard?.writeText){navigator.clipboard.writeText(url).then(done,()=>{prompt('Salin tautan berikut:',url)})}
 else{try{const ta=document.createElement('textarea');ta.value=url;ta.style.position='fixed';ta.style.opacity='0';document.body.append(ta);ta.select();document.execCommand('copy');ta.remove();done()}catch{prompt('Salin tautan berikut:',url)}}
 return
}
if(id==='feedback45'||id==='request46'){studyMessage(id==='feedback45');return}
if(action47(id))return
if(id==='rank'){go('rank');loadLeaderboardV3();return}
if(id==='lbRetry'){v3LbData=null;render();loadLeaderboardV3();return}
if(id.startsWith('lbTab-')){loadLeaderboardV3(id.slice(6),v3LbPeriod);return}
if(id==='lbJumpFocus'){v3LbTab='focus';go('rank');loadLeaderboardV3('focus',v3LbPeriod);return}
if(id==='lbTogglePrivacy'){
 const next=v3LbData?.self?.publish===0
 fetch(accountPath+'/visits',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({publish:next})})
  .then(()=>loadLeaderboardV3(v3LbTab,v3LbPeriod)).catch(()=>{})
 return
}
if(id==='toggleProfileMenu'){v3ProfileMenuOpen=!v3ProfileMenuOpen;render();return}
if(id==='settings'){v3ProfileMenuOpen=false;go('settings');return}
if(id==='toggleFocusFullscreen'){setFocusFullscreen(!v3Focus.fullscreen);return}
if(id==='messages'){openChatWith('');return}
if(id==='closeChat'){closeChatDrawer();return}
if(id==='chatBack'){v3ChatPeer=null;renderChatDrawer();loadChatThreads(false);return}
if(id==='chatToRank'){closeChatDrawer();go('rank');loadLeaderboardV3();return}
if(id==='openCustomize'){modal.close();v3CustomDraft=structuredClone(v3SelfCustom);go('customize');loadSelfCustom(true);return}
if(id==='saveBio'){
 if(t.disabled)return
 t.disabled=true
 const inp=$('#v3BioInput')
 const bio=(inp?.value||'').replace(/\r?\n+/g,' ').replace(/\s+/g,' ').trim().slice(0,160)
 fetch(accountPath+'/profile',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({bio})}).then(async r=>{
  if(!r.ok)throw Error()
  const out=await r.json()
  v3SelfCustom={...v3SelfCustom,bio:out.bio??bio}
  if(v3CustomDraft)v3CustomDraft.bio=v3SelfCustom.bio
  try{localStorage.setItem('rb-v3-custom',JSON.stringify(v3SelfCustom))}catch{}
  showCalToast('Bio profil disimpan.',false)
  if(route==='account')render()
 }).catch(()=>{showCalToast('Gagal menyimpan bio. Periksa koneksi dan coba lagi.',false)}).finally(()=>{if(t.isConnected)t.disabled=false})
 return
}
if(id==='saveCustom'){
 if(!v3CustomDraft)return
 fetch(accountPath+'/profile',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(v3CustomDraft)}).then(async r=>{
  if(r.status===403){showCalToast('Item masih terkunci · penuhi syarat progres dulu.',false);loadSelfCustom(true);return}
  if(!r.ok)throw Error()
  const out=await r.json()
  v3SelfCustom={...v3SelfCustom,...v3CustomDraft,frame:out.frame,pinnedBadges:out.pinnedBadges||[]}
  try{localStorage.setItem('rb-v3-custom',JSON.stringify(v3SelfCustom))}catch{}
  v3CustomLoaded=true;showCalToast('Tampilan profil disimpan.',false);go('account')
 }).catch(()=>{showCalToast('Gagal menyimpan. Periksa koneksi dan coba lagi.',false)})
 return
}
if(id==='focus'){go('focus');loadFocusStats();return}
if(id==='toggleRainAnim'){v3Focus.rainAnim=!v3Focus.rainAnim;render();return}
if(id==='toggleRainSound'){v3Focus.rainSoundOn=!v3Focus.rainSoundOn;syncRainAudio();render();return}
if(id==='toggleFocusTimer'){
 if(v3Focus.running){v3Focus.running=false;clearInterval(v3FocusTick);if(v3SelfCustom.presenceMode!=='invisible')pingPresence('online')}
 else{v3Focus.running=true;v3Focus.endAt=Date.now()+v3Focus.remaining*1000;tickFocusTimer();if(v3SelfCustom.presenceMode!=='invisible')pingPresence('focus')}
 render();return
}
if(id==='resetFocusTimer'){v3Focus.running=false;clearInterval(v3FocusTick);v3Focus.phase='focus';v3Focus.remaining=v3Focus.focusMin*60;render();return}
if(id==='completeFocusNow'){
 v3Focus.running=false;clearInterval(v3FocusTick)
 recordFocusSession(v3Focus.phase==='focus'?v3Focus.focusMin:1)
 v3Focus.phase='focus';v3Focus.remaining=v3Focus.focusMin*60
 render();return
}
if(id==='flashcards'){go('flashcards');loadFlashcardsV3(v3FcTab);return}
if(id.startsWith('fcTab-')){v3FcActiveDeck=null;v3FcIdx=0;v3FcFlipped=false;const next=id.slice(6);v3FcTab=next;render();loadFlashcardsV3(next);return}
if(id==='flipCard'){v3FcFlipped=!v3FcFlipped;render();return}
if(id==='newDeck'){v3EditorDeck={id:'',title:'',category:['KSI','KMS','KNP','MP II'][state.block]||'KSI',visibility:'private',cards:[{front:'',back:''},{front:'',back:''}]};v3EditorStatus='Draf baru';go('flashcard-editor');return}
if(id==='fcBack'){go('flashcards');loadFlashcardsV3('mine');return}
if(id==='edAddCard'){if(v3EditorDeck){v3EditorDeck.cards.push({front:'',back:''});render()}return}
if(id==='bulkImportCards'){
 const raw=($('#v3BulkInput')?.value||'').split(/\r?\n/).map(l=>l.trim()).filter(l=>l.includes('::'))
 const parsed=raw.map(l=>{const idx=l.indexOf('::');return {front:l.slice(0,idx).trim().slice(0,500),back:l.slice(idx+2).trim().slice(0,500)}}).filter(c=>c.front&&c.back)
 if(parsed.length&&v3EditorDeck){v3EditorDeck.cards=[...v3EditorDeck.cards.filter(c=>c.front||c.back),...parsed].slice(0,200);showCalToast(`${parsed.length} kartu berhasil diimpor.`,false);render()}
 return
}
if(id==='saveAndStudyDeck'){
 const saved=await saveEditorDeck(false)
 if(saved){v3FcActiveDeck=saved;v3FcIdx=0;v3FcFlipped=false;v3FcTab='mine';go('flashcards');loadFlashcardsV3('mine')}
 return
}
if(id==='rankRetry53'){v3LbData=null;render();loadLeaderboardV3();return}
if(id==='rankShare53'){loadVisits53(!visitBoard?.self.publish);return}
if(id==='googlePicture53'){location.assign(accountPath+'/login'+authReturn);return}
if(id==='grade')gradeSheet='report'
if(['showReport','showCalc','showScale'].includes(id)){
 gradeSheet={showReport:'report',showCalc:'calc',showScale:'scale'}[id]
 if(route==='grade'){render();$('[data-do="'+id+'"]')?.focus({preventScroll:true})}
 else go('grade')
 return
}
if(id==='new43'){courseForm(-1);return}
if(/^edit43-\d+$/.test(id)){courseForm(Number(id.split('-')[1]));return}
if(id.startsWith('remove43-')){popup('Hapus nilai ini?',btn('Hapus',id.replace('remove43','yes43'))+btn('Batal','close',true));return}
if(id.startsWith('yes43-')){state.records.splice(Number(id.split('-')[1]),1);persistReport();return}
if(id==='lab46'){lab46=true;go('feature1');return}
if(id==='streak45'){show45();return}
if(id==='updates45'){
 popup('<div class="v3-changelog-title"><h3>Pembaruan Ruang Belajar</h3><span class="v3-ver-pill">v1.1.0</span></div>',`
  <p class="v3-changelog-lead">Ringkasan fitur dan perbaikan terbaru yang sudah bisa langsung kamu pakai.</p>
  <ul class="v3-changelog-list">
   <li><strong>Leaderboard, Status Online &amp; Pesan Teman</strong><p>Pantau posisi Paling Aktif, Mode Fokus, dan Kontribusi Flashcard, lihat teman yang sedang online atau fokus, lalu kirim pesan langsung dari profil mereka.</p></li>
   <li><strong>Bio, Banner &amp; Frame Profil</strong><p>Tulis bio singkat serta pasang banner dan frame avatar di Edit profil. Semua gratis dan terbuka otomatis mengikuti progres belajarmu.</p></li>
   <li><strong>Latihan Soal / CBT Komunitas &amp; Tampilan Baru</strong><p>Tampilan latihan soal lebih bersih dan nyaman dibaca. Kamu juga bisa membuat paket soal sendiri untuk dibagikan ke teman satu blok.</p></li>
   <li><strong>Flashcard &amp; Mode Fokus Layar Penuh</strong><p>Buat deck flashcard pribadi atau publik dengan impor cepat <code>::</code>, serta gunakan timer fokus layar penuh lengkap dengan suara hujan.</p></li>
   <li><strong>My Calendar Lebih Fleksibel</strong><p>Geser kartu tugas, kegiatan, dan agenda Google Calendar langsung ke tanggal lain. Jadwal kuliah tetap mengikuti blok aktif.</p></li>
   <li><strong>Empat Pilihan Tema Tampilan</strong><p>Pilih tema Celestial Blue, Putih, Pink, atau Full Hitam melalui menu profil di kiri atas lalu Pengaturan.</p></li>
  </ul>
  <div class="v3-modal-foot"><button type="button" class="btn" data-do="request46">Ajukan usulan</button><button type="button" class="btn primary" data-do="close">Mengerti, tutup</button></div>`,true)
 modal.classList.add('v3-changelog-dialog')
 return
}
if(id.startsWith('find47-')){jump47(+id.slice(7));return}
if(id==='reviewPlan'){reviewPlan();return}
if(id==='retryPlan'){flushPlan();return}
if(id==='resolve'){resolveConflict();return}
if(id==='retrySync'){flush();return}
if(['landing','login','signup','guest'].includes(id)){go(id==='signup'?'login':id);return}
if(navs.some(r=>r[0]===id)||id==='account'||id==='settings'){go(id);if(id==='calendar')scheduleGoogle();return}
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
 if(planDirty){if(planConflict)reviewPlan();else flushPlan();return}
 if(pending){if(conflict)resolveConflict();else flush();return}
 popup('Keluar dari akun?', '<form method="post" action="'+accountPath+'/logout'+authReturn+'"><button type="submit" class="btn primary">Keluar</button></form>'+btn('Batal','close',true));return
}
if(id==='toggle'){if(narrow.matches){drawer(!document.body.classList.contains('open'));return}state.slim=!state.slim;save();document.body.classList.toggle('slim',state.slim);syncNav();return}
if(id==='privacy'||id==='terms'){popup(t.textContent,'<p>'+(id==='privacy'?'Login menggunakan akun Google. Progres CBT, profil, agenda pribadi, rapor, durasi fokus, flashcard, dan rekap nilai mengikuti akun Google kamu dan tersimpan di browser ini. Jangan simpan data pasien asli.':'Materi ditujukan untuk belajar. Gunakan pedoman resmi untuk keputusan klinis dan periksa aturan kampus untuk penilaian.')+'</p>'+btn('Tutup','close'));return}
if(id==='block'){choose();return}
if(/^block\d/.test(id)){state.block=+id.slice(-1);if(route==="calendar")goClass48();modal.close();simulation=false}
if(id==='theme'||modes.includes(id)){
  updateTheme(id==='theme'?nextQuickTheme():id)
  return
}
if(id==='sim'){draft=structuredClone(current());simulation=!simulation}
if(id==='add')data().rows.push(['Komponen baru',0,''])
if(id==='more')data().scale.splice(-1,0,['', ''])
if(id.startsWith('del')&&data().rows.length>1)data().rows.splice(+id.slice(3),1)
if(id.startsWith('cut')&&data().scale.length>1)data().scale.splice(+id.slice(3),1)
if(id==='resetScale'){popup('Pulihkan skala ULM?',btn('Pulihkan','restoreScale')+btn('Batal','close',true));return}
if(id==='restoreScale'){data().scale=structuredClone(ulmScale);modal.close()}
if(id==='reset'){popup('Pulihkan nilai contoh?',btn('Pulihkan','restore')+btn('Batal','close',true));return}
if(id==='restore'){modal.close();if(simulation){const old=current();delete state.grades[state.block];draft=current();state.grades[state.block]=old}else delete state.grades[state.block]}
save();render()
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&v3ProfileMenuOpen){e.preventDefault();v3ProfileMenuOpen=false;render();return}
 if(e.key==='Escape'&&route==='focus'&&v3Focus.fullscreen){e.preventDefault();setFocusFullscreen(false);return}
 if(route==='focus'&&!modal.open&&!v3ChatOpen&&!e.target.matches('input,textarea,select')&&e.key.toLowerCase()==='f'){e.preventDefault();setFocusFullscreen(!v3Focus.fullscreen);return}
 if(e.key==='Escape'&&v3ChatOpen){e.preventDefault();closeChatDrawer();return}
 if(e.key==='Escape'&&!modal.open&&document.body.classList.contains('open'))drawer(false)
 if(route==='rank'&&e.key==='Enter'&&e.target.matches?.('.v3-lb-row[data-open-profile]')){openPublicProfile(e.target.dataset.openProfile);return}
 if(route==='flashcards'&&v3FcActiveDeck&&!modal.open&&!e.target.matches('input,textarea,select')){
  if(e.code==='Space'){e.preventDefault();v3FcFlipped=!v3FcFlipped;render()}
  else if(['1','2','3'].includes(e.key)&&v3FcFlipped){
   const r={1:'again',2:'hard',3:'easy'}[e.key]
   document.querySelector(`[data-rate-card="${r}"]`)?.click()
  }
 }
 if(route==='flashcard-editor'&&(e.ctrlKey||e.metaKey)&&e.key==='Enter'&&v3EditorDeck){
  e.preventDefault();v3EditorDeck.cards.push({front:'',back:''});render()
 }
})
document.addEventListener('change',e=>{
 if(e.target.id==='v3LbPeriod'){loadLeaderboardV3(v3LbTab,e.target.value);return}
 if(e.target.id==='v3TitleSel'&&v3CustomDraft){v3CustomDraft.title=e.target.value;render();return}
 if(e.target.id==='v3LbShow'&&v3CustomDraft){v3CustomDraft.showInLeaderboard=e.target.checked;return}
 if(e.target.id==='v3AutoBreak'){v3Focus.autoBreak=e.target.checked;return}
 if(e.target.id==='v3EdCat'&&v3EditorDeck){v3EditorDeck.category=e.target.value;clearTimeout(v3EditorSaveTimer);v3EditorSaveTimer=setTimeout(()=>saveEditorDeck(true),600);return}
 if(['v3FocusMin','v3BreakMin','v3TargetSes'].includes(e.target.id)){
  const v=Math.round(Number(e.target.value))
  if(e.target.id==='v3FocusMin')v3Focus.focusMin=Math.max(10,Math.min(120,v||25))
  if(e.target.id==='v3BreakMin')v3Focus.breakMin=Math.max(3,Math.min(30,v||5))
  if(e.target.id==='v3TargetSes')v3Focus.targetSessions=Math.max(1,Math.min(8,v||4))
  if(!v3Focus.running&&v3Focus.phase==='focus')v3Focus.remaining=v3Focus.focusMin*60
  render()
 }
})
document.addEventListener('input',e=>{
 if(e.target.id==='v3BioInput'){const el=$('#v3BioCount');if(el)el.textContent=`${(e.target.value||'').length}/160`;return}
 if(e.target.id==='v3RainVol'){v3Focus.rainVolume=Number(e.target.value);syncRainAudio();return}
 if(e.target.id==='v3EdTitle'&&v3EditorDeck){v3EditorDeck.title=e.target.value;v3EditorStatus='Mengetik…';clearTimeout(v3EditorSaveTimer);v3EditorSaveTimer=setTimeout(()=>saveEditorDeck(true),700);return}
 if(e.target.dataset.edField&&v3EditorDeck){
  const [i,f]=e.target.dataset.edField.split(',')
  if(v3EditorDeck.cards[i])v3EditorDeck.cards[i][f]=e.target.value
  v3EditorStatus='Mengetik…';clearTimeout(v3EditorSaveTimer);v3EditorSaveTimer=setTimeout(()=>saveEditorDeck(true),900);return
 }
 if(e.target.id==='v3BulkInput'){
  const count=(e.target.value||'').split(/\r?\n/).map(l=>l.trim()).filter(l=>{const i=l.indexOf('::');return i>0&&l.slice(i+2).trim().length>0}).length
  const el=$('#v3BulkCount');if(el)el.textContent=`${count} kartu terdeteksi`
 }
})
function start(){
  const initHash=location.hash
  document.body.append(syncBar,plannerBar)
  const account = session()
  loadState(null)
  setTheme(themePreference())
  render()
  account.then(user=>{
    if(user?.mode!=='account'){
      if(initHash==='#dukungan'){popup('Traktir kopi','<img class="qris" src="'+'/study-support/qris-poster.webp'+'" alt="Poster QRIS dukungan Ruang Belajar">'+btn('Tutup','close'))}
      return
    }
    loadState(user)
    if(!signed)return
    loadVisits53()
    loadSelfCustom()
    startPresenceLoop()
    scheduleGoogle()
    if(modal.open)modal.close()
    if(!state.profile) go('profile')
    else if(new URLSearchParams(location.search).has('calendar'))go('calendar')
    else if(initHash==='#jadwal-kuliah')go('feature0')
    else if(initHash==='#prioritas-ujian')go('feature4')
    else if(initHash==='#kuliah')go('feature9')
    else if(initHash==='#arsip-kelas')go('feature10')
    else if(initHash==='#sumber-belajar')go('feature11')
    else if(['landing','signup','login','guest'].includes(route))go('home')
    else if(!$('#reader'))render()
    else {
      const old=$('#side')
      const temp=document.createElement('template')
      temp.innerHTML=shell('')
      old.replaceWith(temp.content.querySelector('#side'))
      syncNav()
    }
    if(initHash==='#dukungan'){popup('Traktir kopi','<img class="qris" src="'+'/study-support/qris-poster.webp'+'" alt="Poster QRIS dukungan Ruang Belajar">'+btn('Tutup','close'))}
  })
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
  window.addEventListener('focus',async()=>{
    if(!signed || document.hidden)return
    const next=await session()
    if(!next)return
    if(next.mode!=='account'||key!=='study-v3:'+next.accountRef){refreshAccount();return}
    if(next.planner?.revision>planBase.revision&&!planDirty&&!planBusy&&!modal.open&&!simulation&&route!=='profile'){
      mergePlan(next.planner)
      if(['home','calendar','grade'].includes(route))render()
    }
    if(next.revision>revision && !pending && !saving && !modal.open && !simulation && route!=='profile'){
      restoreDashboard(next,null)
      if(!$('#reader'))render()
    }
  })
  const syncGate=()=>{if(needsDesktopMode()!==wasMobileGate)render()}
  window.addEventListener('resize',syncGate)
  coarsePointer.addEventListener('change',syncGate)
}
start()
}
