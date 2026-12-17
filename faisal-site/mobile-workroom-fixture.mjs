import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import worker from './dist/_worker.js';

// Local fixture using the same signed dummy identity pattern as check-workroom.cjs.
const root = resolve(import.meta.dirname,'dist');
const port = Number(process.argv[2] || 18682);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid local port');
const db = new DatabaseSync(':memory:');
db.exec('CREATE TABLE workroom_drive_shortcuts (id INTEGER PRIMARY KEY, title TEXT NOT NULL, href TEXT NOT NULL)');
const adapt = (sql, values=[]) => ({
  bind: (...more) => adapt(sql,more),
  first: async () => db.prepare(sql).get(...values),
  all: async () => ({results:db.prepare(sql).all(...values)}),
  run: async () => ({meta:db.prepare(sql).run(...values)})
});
const issuer = 'https://test.cloudflareaccess.com';
const pair = await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,
  publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const publicKey = await crypto.subtle.exportKey('jwk',pair.publicKey);
publicKey.kid = 'fixture';
global.fetch = async url => {
  if (url === issuer+'/cdn-cgi/access/certs') return Response.json({keys:[publicKey]});
  throw new Error('Fixture has no external services');
};
const unsigned = [{alg:'RS256',kid:publicKey.kid},{iss:issuer,aud:['lab-fixture'],
  email:'fixture@example.invalid',exp:Math.floor(Date.now()/1000)+3600}]
  .map(part=>Buffer.from(JSON.stringify(part)).toString('base64url')).join('.');
const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,Buffer.from(unsigned));
const token=unsigned+'.'+Buffer.from(signature).toString('base64url');
const cbtDb = new DatabaseSync(':memory:');
const cbtStatement = (sql, values=[]) => ({
  bind: (...more) => cbtStatement(sql, more),
  first: async () => cbtDb.prepare(sql).get(...values),
  all: async () => ({results: cbtDb.prepare(sql).all(...values)}),
  run: () => ({meta: cbtDb.prepare(sql).run(...values)}),
});
const cbtBinding = {
  prepare: cbtStatement,
  batch: async statements => {
    cbtDb.exec('BEGIN');
    try {
      const result = statements.map(statement => statement.run());
      cbtDb.exec('COMMIT');
      return result;
    } catch (error) {
      cbtDb.exec('ROLLBACK');
      throw error;
    }
  },
};
const types={'.mjs':'text/javascript','.html':'text/html','.wasm':'application/wasm',
  '.bcmap':'application/octet-stream','.icc':'application/octet-stream','.pfb':'application/octet-stream',
  '.ttf':'font/ttf','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml',
  '.json':'application/json','.ico':'image/x-icon','.png':'image/png','.webp':'image/webp'};
const assets = async request => {
  const path=new URL(request.url).pathname;
  if(path.startsWith('/study-schedule/')) return Response.json({});
  const local=resolve(root,'.'+path+(path.endsWith('/')?'index.html':''));
  if(!local.startsWith(root+sep)||!types[extname(local)]) return new Response('Not found',{status:404});
  try {return new Response(await readFile(local),{headers:{'Content-Type':types[extname(local)]}});}
  catch{return new Response('Not found',{status:404});}
};
const env={WORKROOM_ACCESS_ISSUER:issuer,WORKROOM_ACCESS_AUD:'lab-fixture',WORKROOM_OWNER_EMAIL:'fixture@example.invalid',
  WORKROOM_DB:{prepare:adapt,batch:async stmts=>Promise.all(stmts.map(stmt=>stmt.all()))},ASSETS:{fetch:assets}};
createServer(async (req,res) => {
  const host = /^127\.0\.0\.1:[0-9]{1,5}$/.test(req.headers.host || '') ? req.headers.host : '127.0.0.1:'+port;
  const url = new URL(req.url, 'http://'+host);
  if (url.host !== host) {res.writeHead(400).end();return;}
  try {
    const privateCbt = url.pathname.startsWith('/workroom/cbt/');
    const cbt = privateCbt || url.pathname.startsWith('/api/study-cbt');
    if (req.method !== 'GET' && !(privateCbt && req.method === 'POST')) {
      res.writeHead(405).end();
      return;
    }
    const headers = new Headers(req.headers);
    if (url.searchParams.get('tamu') !== '1') headers.set('Cf-Access-Jwt-Assertion', token);
    const buffers = [];
    if (req.method === 'POST') for await (const chunk of req) buffers.push(chunk);
    const target = new Request(url, {method: req.method, headers,
      body: req.method === 'POST' ? Buffer.concat(buffers) : undefined});
    const result=cbt ? await worker.fetch(target, {...env, WORKROOM_DB: cbtBinding}) : new Set(['/workroom/','/workroom/today/','/workroom/notes/','/workroom/tasks/','/workroom/review/','/workroom/goals/','/workroom/settings/','/workroom/drive/']).has(url.pathname) ? await worker.fetch(target,env) : await assets(target);
    res.writeHead(result.status,Object.fromEntries(result.headers)).end(Buffer.from(await result.arrayBuffer()));
  }catch{res.writeHead(500).end();}
}).listen(port,'127.0.0.1',()=>console.log('Workroom fixture listening on 127.0.0.1:'+port));
