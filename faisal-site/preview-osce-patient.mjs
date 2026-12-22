import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import worker from './dist/_worker.js';

const origin = 'http://127.0.0.1:8483';
const db = new DatabaseSync(':memory:');
const env = {
  OSCE_BROWSER_VOICE_ONLY: '1',
  STUDY_ACCOUNTS_DB: {
    prepare(sql) {
      if (sql.startsWith('SELECT user_id, account_hint FROM quiz_login')) {
        return {bind: () => ({first: () => ({user_id:'fixture'})})};
      }
      const run = (...args) => ({meta:{changes:db.prepare(sql).run(...args).changes}});
      return {run, bind:(...args) => ({run:() => run(...args)})};
    }
  },
  AI: {
    async run(_model, {messages}) {
      const question = messages.at(-1).content.toLowerCase();
      const matches = {
        identity:/nama|umur|usia|kerja/,
        onset:/sejak|kapan|berapa lama/,
        trigger:/mulanya|bermula|kejadian|setelah|awalnya|sebelumnya/,
        location:/di mana|dimana|bagian mana|menjalar|menyebar|lokasi/,
        quality:/skala|rasanya|seberapa sakit|angka|ringan|berat/,
        pattern:/hilang timbul|sering|terus|polanya/,
        worsening:/memberat|memperberat|makin|bertambah|lebih sakit/,
        relief:/meringan|membaik|berkurang|enakan|reda/,
        associated:/demam|sakit kepala|lemas|kesemutan|penyerta/,
        injury:/trauma|cedera|jatuh|kecelakaan/,
        impact:/aktivitas|tidur malam|mengganggu|kuliah/,
        attempts:/usaha|sudah coba|diobati|sudah dilakukan/,
        history:/pernah|riwayat|obat rutin/,
        family:/keluarga/,
        habit:/kebiasaan|postur|posisi/
      };
      const topics = Object.keys(matches).filter(id => matches[id].test(question));
      return {response:{topics:topics.slice(0,3)}};
    }
  }
};
const contentTypes = {
  html:'text/html', css:'text/css', js:'text/javascript', svg:'image/svg+xml',
  woff2:'font/woff2', ttf:'font/ttf', mp3:'audio/mpeg'
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, origin);
    if (url.pathname === '/api/osce/pasien-kms') {
      let body = '';
      for await (const part of req) {
        body += part.toString();
        if (body.length > 4096) {res.writeHead(413).end(); return;}
      }
      const headers = new Headers(Object.entries(req.headers));
      headers.set('Cookie', '__Host-study-session=' + 'a'.repeat(64));
      const response = await worker.fetch(new Request(url, {method:req.method, headers, body:body || undefined}), env);
      res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
      return;
    }
    const path = url.pathname === '/' ? '/modul/osce-pasien-kms.html' : url.pathname;
    if (!/^\/(?:[\w-]+\/)*[\w-]+\.[\w-]+$/.test(path)) {res.writeHead(404).end(); return;}
    const kind = path.split('.').at(-1);
    let content = await readFile(new URL('./dist' + path, import.meta.url));
    if (path === '/modul/osce-pasien-kms.html') {
      content = content.toString().replace('<head>', '<head><meta name="osce-local-fixture">');
    }
    res.writeHead(200, {'Content-Type':(contentTypes[kind] || 'application/octet-stream') + '; charset=utf-8'}).end(content);
  } catch {
    res.writeHead(404).end();
  }
}).listen(8483, '127.0.0.1', () => console.log(origin + '/modul/osce-pasien-kms.html'));
