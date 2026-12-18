import {database,handleQuizAccount,quizHash} from './admin-db.mjs';
const {sql,db}=database();
const origin = 'https://local.invalid';
const env = {STUDY_ACCOUNTS_ENABLED:'1',STUDY_GOOGLE_ORIGIN:origin,STUDY_ACCOUNTS_DB:db,
  STUDY_GOOGLE_CLIENT_ID:'dummy',STUDY_GOOGLE_CLIENT_SECRET:'dummy',STUDY_ADMIN_OWNER:'owner@gmail.com'};
const owner = 'a'.repeat(64);
const editor = 'b'.repeat(64);
for (const [token,email] of [[owner,env.STUDY_ADMIN_OWNER],[editor,'editor@gmail.com']]) {
  sql.prepare('INSERT INTO quiz_login(token_hash,user_id,expires,admin_email_hash) VALUES (?,?,?,?)')
    .run(await quizHash(token),await quizHash('user'+token),Date.now()+86400000,await quizHash(email));
}
async function api(token,body,path='',from=origin) {
  const url = new URL('/api/study-account/admin'+path,origin);
  return handleQuizAccount(new Request(url,{method:body?'POST':'GET',body:JSON.stringify(body),
    headers:{Cookie:'__Host-study-session='+token,Origin:from,'Content-Type':'application/json'}}),env,url);
}
export {api,sql,owner,editor};
