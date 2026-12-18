// Local Google OAuth only. No fixture identities or unauthenticated filesystem proxy.
import {createServer} from 'node:http';
import {readFileSync,existsSync,rmSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,sep,extname,join,dirname,basename} from 'node:path';
import {tmpdir,homedir} from 'node:os';
import {base,createAdmin} from './admin-local.mjs';
const state=join(process.env.LOCALAPPDATA || homedir(),'.abanggfaisal-admin','8202');
mkdirSync(state,{recursive:true,mode:0o700});
let output,admin;
function build(data) {
  const result = spawnSync(process.env.ADMIN_PYTHON || 'python3',['admin-preview.py'],{
    input:JSON.stringify(data),encoding:'utf8',env:{...process.env,PYTHONUTF8:'1',PREVIEW_CONTENT:'0'}
  });
  if (result.status !== 0) {
    console.error(result.stderr?.slice(-900) || result.error);
    const detail = result.stderr?.match(/^ValueError: (Resep [a-z0-9-]+: [^\r\n]{1,300})$/m)?.[1];
    if (detail) throw Response.json({error: detail}, {status: 422});
    throw Error('Build gagal. Periksa log server lokal.');
  }
  const previous=output;
  output=result.stdout.trim();
  cleanup(previous);
}
function cleanup(directory) {
  if (directory && dirname(directory)===resolve(tmpdir()) && /^athena-render-[a-z0-9_]+$/i.test(basename(directory))) {
    try { rmSync(directory,{recursive:true,force:true}); } catch (error) { console.warn(error.message); }
  }
}
process.on('exit',()=>cleanup(output));
const types = {'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html',
  '.yml':'text/yaml','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.jpg':'image/jpeg',
  '.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'};
function loadAdmin() {
  if(admin) return admin;
  if(!existsSync(join(state,'oauth.json'))) return null;
  // Decrypt only in the local server process. Never send settings to the browser.
  const command=`
    $ErrorActionPreference='Stop'
    $config=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $env:LOCALAPPDATA '.abanggfaisal-admin/8202/oauth.json') | ConvertFrom-Json
    $key=ConvertTo-SecureString $config.secret
    $config.secret=[System.Net.NetworkCredential]::new('', $key).Password
    $config | ConvertTo-Json -Compress
  `;
  const encoded=Buffer.from(command,'utf16le').toString('base64');
  const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>key.toLowerCase()!=='psmodulepath'));
  const config=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',encoded],{encoding:'utf8',windowsHide:true,env});
  if(config.status!==0) throw Error('Local configuration unavailable');
  admin=createAdmin(JSON.parse(config.stdout),join(state,'admin.sqlite'),build);
  return admin;
}

function asset(path) {
  if ((/^\/(admin|api)(?:\/|$)/i.test(path) && !path.startsWith('/admin/')) || !/^\/[a-zA-Z0-9_./-]*$/.test(path) || path.includes('..') || path.includes('//') || path==='/_worker.js') return new Response(null,{status:404});
  const uploaded=/^\/quiz-images\/local\/[a-f0-9]{64}\.(?:jpg|png|webp)$/.test(path);
  const root=resolve(path.startsWith('/admin/')||uploaded?'public':output?join(output,'site'):'dist');
  const file=resolve(root,'.'+path+(path.endsWith('/')?'index.html':''));
  const type=types[extname(file)];
  if(!type || !file.startsWith(root+sep)||!existsSync(file)) return new Response(null,{status:404});
  return new Response(readFileSync(file),{headers:{'Content-Type':type+'; charset=utf-8'}});
}

export function serve(getAdmin=loadAdmin) {
  return createServer(async(req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','SAMEORIGIN');
    res.setHeader('Referrer-Policy','no-referrer');
    if(req.headers.host!==new URL(base).host || !req.url.startsWith('/') || req.url.includes('\\')) return res.writeHead(403).end();
    try {
      const url=new URL(req.url,base);
      if(url.origin!==base) return res.writeHead(403).end();
      if(!['GET','POST'].includes(req.method)) return res.writeHead(405).end();
      const app=getAdmin();
      if(!app) return res.writeHead(503,{'Content-Type':'text/plain; charset=utf-8'}).end('Login Google belum dikonfigurasi. Jalankan setup-admin.ps1 di komputer ini, lalu muat ulang halaman.');
      const chunks=[];
      let length=0;
      for await(const chunk of req) {
        length+=chunk.length;
        if(length>15*1024*1024) return res.writeHead(413).end();
        chunks.push(chunk);
      }
      const request=new Request(url,{method:req.method,headers:req.headers,body:req.method==='POST'?Buffer.concat(chunks):undefined});
      const result=await app(request) ?? asset(url.pathname);
      result.headers.forEach((value,key)=>{if(key!=='set-cookie') res.setHeader(key,value);});
      if(result.headers.has('set-cookie')) res.setHeader('Set-Cookie',result.headers.getSetCookie());
      res.writeHead(result.status);
      res.end(Buffer.from(await result.arrayBuffer()));
    } catch {
      res.writeHead(400).end('Tidak dapat memproses permintaan lokal.');
    }
  });
}
if(import.meta.main) serve().listen(8202,'127.0.0.1',()=>console.log(base+'/admin/'));
