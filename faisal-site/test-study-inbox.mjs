// Run after build.py. All requests stay in the bundled Worker with in-memory SQLite.
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import w from './dist/_worker.js'

test('Only signed-in students can send messages and only the owner can read them',async()=>{
  const sql=new DatabaseSync(':memory:')
  for(const file of fs.readdirSync('migrations/study-accounts').filter(s=>/^000[1-3]/.test(s)))sql.exec(fs.readFileSync('migrations/study-accounts/'+file,'utf8'))
  const db={prepare(q){const st=sql.prepare(q);let args=[];return {bind(...a){args=a;return this},first(){return st.get(...args)},run(){return {meta:st.run(...args)}},all(){return {results:st.all(...args)}}}}}
  const origin='https://abanggfaisal.my.id',env={STUDY_ACCOUNTS_ENABLED:'1',STUDY_ACCOUNTS_DB:db,STUDY_GOOGLE_CLIENT_ID:'fixture',STUDY_GOOGLE_CLIENT_SECRET:'fixture',STUDY_GOOGLE_ORIGIN:origin,ADMIN_SITE_DB:db,ADMIN_SITE_IMAGES:{},ADMIN_SITE_OWNER:'owner@gmail.com'}
  const hash=x=>crypto.createHash('sha256').update(x).digest('hex')
  for(const c of ['a','b'])sql.prepare('INSERT INTO quiz_login VALUES(?,?,?,?,?)').run(hash(c.repeat(64)),c,Date.now()+999999,'fixture',hash(c==='a'?env.ADMIN_SITE_OWNER:'other@gmail.com'))
  async function api(admin,c,body,from=origin){
  const text=body?JSON.stringify(body):undefined
  return w.fetch(new Request(origin+'/api/study-account/'+(admin?'admin-preview/':'')+'inbox',{method:text?'POST':'GET',headers:{Origin:from,'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(text||'')),Cookie:'__Host-'+(admin?'admin':'study')+'-session='+c.repeat(64)},body:text}),env,{})}
  let data={kind:'Kritik dan saran',title:'Judul',details:'<b>test</b>'}
  assert.equal((await api(false,'x',data)).status,401)
  assert.equal((await api(false,'b',data,'https://example.org')).status,403)
  assert.equal((await api(false,'b',{...data,title:''})).status,400)
  for(let i=0;i<5;i++)assert.equal((await api(false,'b',{...data,kind:i?'Materi baru':data.kind})).status,201)
  assert.equal((await api(false,'b',data)).status,429)
  assert.equal((await api(true,'x')).status,401)
  assert.equal((await api(true,'b')).status,403)
  const res=await api(true,'a');assert.equal(res.status,200);const {messages}=await res.json();assert.equal(messages.length,5);assert.equal(messages[4].details,data.details)
  sql.close()
})
