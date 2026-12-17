import {questionProblems} from './public/admin/cbt-parser.mjs';
import editorHtml from './templates/cbt-import.html';

export const cbtAdmin = '/workroom/cbt/';
export const cbtPublic = '/api/study-cbt';
const blocks = new Set(['metpen', 'ksi', 'knp']);
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const imageId = /^\d{1,3}-\d{1,3}$/;
const pdfLimit = 10_000_000;
const maxFormSize = 24_000_000;
const chunkSize = 750_000;
const noStore = {'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff'};
const reply = (data, status = 200) => Response.json(data, {status, headers: noStore});
const fail = (error, status = 400) => reply({error}, status);

const schema = [
  `CREATE TABLE IF NOT EXISTS study_cbt_packages (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, block TEXT NOT NULL, source_name TEXT NOT NULL,
    status TEXT NOT NULL, revision TEXT NOT NULL, body TEXT NOT NULL,
    question_count INTEGER NOT NULL, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS study_cbt_files (
    package_id TEXT NOT NULL REFERENCES study_cbt_packages(id) ON DELETE CASCADE,
    asset TEXT NOT NULL, part INTEGER NOT NULL, bytes BLOB NOT NULL,
    PRIMARY KEY (package_id, asset, part)
  )`,
];
const missingTable = error => /no such table: study_cbt_packages/.test(String(error));
const rows = async statement => (await statement.all()).results;
const text = (value, limit) => typeof value === 'string' && value.length <= limit;
const between = (value, lo, hi) => Number.isInteger(value) && value >= lo && value <= hi;

function validDraft(data) {
  if (!data || !uuid.test(data.revision) || (data.base !== null && !uuid.test(data.base)) ||
      !text(data.title, 160) || !data.title.trim() || !blocks.has(data.block) || !text(data.sourceName, 240) ||
      !between(data.pageCount, 1, 250) || !Array.isArray(data.questions) || !between(data.questions.length, 1, 500) ||
      !Array.isArray(data.images) || data.images.length > 150 ||
      !Array.isArray(data.scannedPages) || !data.scannedPages.every(page => between(page, 1, data.pageCount))) return false;

  const images = data.images;
  const references = new Set(images.map(image => image?.id));
  if (references.size !== images.length || !images.every(image => image && imageId.test(image.id) &&
      between(image.page, 1, data.pageCount) && ['question', 'review', 'evidence'].includes(image.kind) &&
      ['x', 'y', 'right', 'bottom'].every(key => Number.isFinite(image[key]) && Math.abs(image[key]) <= 5000) &&
      image.right > image.x && image.bottom > image.y &&
      (image.suggested === null || between(image.suggested, 1, data.questions.length)))) return false;

  return data.questions.every((q, index) => q && q.id === index + 1 && text(q.number, 24) &&
    text(q.question, 16000) && text(q.explanation, 16000) && typeof q.included === 'boolean' &&
    typeof q.reviewed === 'boolean' && Array.isArray(q.options) && q.options.length <= 5 &&
    q.options.every(option => text(option, 4000)) && (q.correct === null || between(q.correct, 0, 4)) &&
    Array.isArray(q.pages) && q.pages.length > 0 && q.pages.every(page => between(page, 1, data.pageCount)) &&
    Array.isArray(q.issues) && q.issues.length <= 24 && q.issues.every(issue => text(issue, 250)) &&
    (q.image === null || references.has(q.image)));
}

function publicQuestion(q, imageBase, imageIds) {
  const image = imageIds.has(q.image) ? {image: imageBase + q.image} : {};
  return {id: q.id, topic: 'Impor PDF', source: `Hal. ${q.pages.join(', ')}`,
    question: q.question, options: q.options, correct: q.correct, explanation: q.explanation, ...image};
}

async function findPackage(db, id, publishedOnly = false) {
  return db.prepare('SELECT * FROM study_cbt_packages WHERE id = ?' + (publishedOnly ? " AND status = 'published'" : ''))
    .bind(id).first().catch(error => {
      if (!missingTable(error)) throw error;
      return null;
    });
}

async function bank(db, row, privateBank) {
  const saved = JSON.parse(row.body);
  const prefix = privateBank ? cbtAdmin + 'packages/' : cbtPublic + '/';
  const stored = new Set((await rows(db.prepare("SELECT asset FROM study_cbt_files WHERE package_id = ? AND asset <> 'pdf'")
    .bind(row.id))).map(file => file.asset));
  const questions = saved.questions.filter(q => q.included && !questionProblems(q).length)
    .map(q => publicQuestion(q, prefix + row.id + '/image/', stored));
  return reply({title: row.title, block: row.block, version: row.revision, questions});
}

async function file(db, id, asset) {
  const chunks = await rows(db.prepare('SELECT bytes FROM study_cbt_files WHERE package_id = ? AND asset = ? ORDER BY part')
    .bind(id, asset));
  if (!chunks.length) return fail('Berkas tidak ditemukan.', 404);
  const type = asset === 'pdf' ? 'application/pdf' : 'image/webp';
  const body = new Blob(chunks.map(chunk => new Uint8Array(chunk.bytes)), {type});
  return new Response(body, {headers: {...noStore, 'Content-Type': type, 'Content-Length': String(body.size),
    ...(asset === 'pdf' ? {'Content-Disposition': 'attachment; filename="sumber.pdf"', 'Content-Security-Policy': 'sandbox'} : {})}});
}

async function save(request, db, id, current) {
  if (Number(request.headers.get('Content-Length')) > maxFormSize) return fail('Ukuran data impor terlalu besar.', 413);
  if (!request.headers.get('Content-Type')?.startsWith('multipart/form-data;')) return fail('Format penyimpanan tidak valid.');
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > maxFormSize) return fail('Ukuran data impor terlalu besar.', 413);
  let form, data;
  try {
    form = await new Response(bytes, {headers: {'Content-Type': request.headers.get('Content-Type')}}).formData();
    data = JSON.parse(form.get('draft'));
  } catch {
    return fail('Data draf tidak dapat dibaca.');
  }
  if (!validDraft(data)) return fail('Data draf tidak valid atau melebihi batas.');
  if (current?.revision === data.revision) return reply({id, revision: current.revision});
  if (current?.status === 'published') return fail('Paket sudah terbit.', 409);
  if ((current?.revision ?? null) !== data.base) return fail('Draf berubah di tab lain. Salin koreksi Anda sebelum membuka ulang draf.', 409);
  if (current && (current.source_name !== data.sourceName || JSON.parse(current.body).pageCount !== data.pageCount)) {
    return fail('Sumber PDF draf tidak dapat diganti.');
  }

  const files = [];
  if (!current) {
    const pdf = form.get('pdf');
    if (!(pdf instanceof Blob) || !pdf.size || pdf.size > pdfLimit ||
        !/^%PDF-\d\.\d/.test(await pdf.slice(0, 12).text())) return fail('Unggah PDF sumber yang valid (maksimal 10 MB).');
    for (let start = 0; start < pdf.size; start += chunkSize) {
      files.push(['pdf', start / chunkSize, await pdf.slice(start, start + chunkSize).arrayBuffer()]);
    }
  }
  const oldImages = current ? new Set((await rows(db.prepare("SELECT asset FROM study_cbt_files WHERE package_id = ? AND asset <> 'pdf'")
    .bind(id))).map(row => row.asset)) : new Set();
  for (const asset of new Set(data.questions.map(q => q.image).filter(Boolean))) {
    if (oldImages.has(asset)) continue;
    const upload = form.get('image-' + asset);
    if (!(upload instanceof Blob) || upload.size < 20 || upload.size > chunkSize) return fail('Gambar soal belum tersimpan atau terlalu besar.');
    const buffer = await upload.arrayBuffer();
    const header = new DataView(buffer);
    if (header.getUint32(0) !== 0x52494646 || header.getUint32(8) !== 0x57454250 ||
        header.getUint32(4, true) !== buffer.byteLength - 8) return fail('Format gambar soal tidak valid.');
    files.push([asset, 0, buffer]);
  }
  const {questions, images, scannedPages, pageCount} = data;
  const body = JSON.stringify({questions, images, scannedPages, pageCount});
  if (new TextEncoder().encode(body).byteLength > 1_500_000) return fail('Teks draf terlalu besar.', 413);
  const values = [data.title.trim(), data.block, data.sourceName, data.revision, body, questions.filter(q => q.included).length];
  const update = current
    ? db.prepare(`UPDATE study_cbt_packages SET title=?, block=?, source_name=?, revision=?, body=?,
        question_count=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='draft' AND revision=?`)
        .bind(...values, id, data.base)
    : db.prepare(`INSERT OR IGNORE INTO study_cbt_packages
        (title, block, source_name, revision, body, question_count, id, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'draft')`)
        .bind(...values, id);
  await db.batch([update, ...files.map(([asset, part, buffer]) => db.prepare(`INSERT OR IGNORE INTO study_cbt_files
    (package_id, asset, part, bytes) SELECT ?, ?, ?, ? WHERE EXISTS
      (SELECT 1 FROM study_cbt_packages WHERE id=? AND status='draft' AND revision=?)`)
    .bind(id, asset, part, buffer, id, data.revision))]);
  const saved = await findPackage(db, id);
  return saved?.revision === data.revision ? reply({id, revision: saved.revision})
    : fail('Draf sudah berubah. Salin koreksi Anda sebelum membuka ulang draf.', 409);
}

async function publish(db, id, row, revision) {
  if (revision !== row.revision) return fail('Draf berubah. Buka ulang draf sebelum menerbitkan.', 409);
  if (row.status === 'published') return reply({id, status: row.status});
  const questions = JSON.parse(row.body).questions.filter(q => q.included);
  const invalid = questions.filter(q => questionProblems(q).length).map(q => q.id);
  if (!questions.length || invalid.length) return reply({error: questions.length
    ? 'Perbaiki atau keluarkan soal yang belum lengkap sebelum menerbitkan.'
    : 'Pertahankan minimal satu soal sebelum menerbitkan.', invalid}, 422);
  const result = await db.prepare(`UPDATE study_cbt_packages SET status='published', updated_at=CURRENT_TIMESTAMP
    WHERE id=? AND status='draft' AND revision=?`).bind(id, revision).run();
  if (!result.meta.changes && (await findPackage(db, id))?.status !== 'published') {
    return fail('Draf berubah. Buka ulang draf sebelum menerbitkan.', 409);
  }
  return reply({id, status: 'published'});
}

export async function serveCbt(request, env, url, owner) {
  const db = env.WORKROOM_DB;
  const isPublic = url.pathname === cbtPublic || url.pathname.startsWith(cbtPublic + '/');
  if (isPublic) {
    if (request.method !== 'GET') return fail('Metode tidak didukung.', 405);
    if (url.pathname === cbtPublic) {
      const packages = db ? await rows(db.prepare(`SELECT id, title, block, question_count AS count
        FROM study_cbt_packages WHERE status='published' ORDER BY updated_at DESC, id`)).catch(error => {
        if (!missingTable(error)) throw error;
        return [];
      }) : [];
      return reply({packages});
    }
    const [, , id, action, asset, extra] = url.pathname.slice(1).split('/');
    if (!db || !uuid.test(id) || extra) return fail('Paket tidak ditemukan.', 404);
    const row = await findPackage(db, id, true);
    if (!row) return fail('Paket tidak ditemukan.', 404);
    if (!action) return bank(db, row, false);
    if (action === 'image' && imageId.test(asset) && JSON.parse(row.body).questions.some(q => q.included && q.image === asset)) {
      return file(db, id, asset);
    }
    return fail('Berkas tidak ditemukan.', 404);
  }

  if (!await owner(request, env)) {
    if (url.pathname === cbtAdmin) return new Response('Impor PDF CBT hanya tersedia untuk pemilik Workroom.',
      {status: 403, headers: noStore});
    return fail('Masuk sebagai pemilik Workroom untuk melanjutkan.', 403);
  }
  if (!db) return fail('Penyimpanan CBT belum tersedia.', 503);
  if (request.method === 'POST' && request.headers.get('Origin') !== url.origin) return fail('Permintaan ditolak.', 403);
  if (url.pathname === cbtAdmin && request.method === 'GET') {
    return new Response(editorHtml, {headers: {...noStore,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; style-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' blob:; font-src 'self'; base-uri 'none'; frame-ancestors 'none'"}});
  }
  const [resource, id, action, asset, extra] = url.pathname.slice(cbtAdmin.length).split('/');
  if (resource !== 'packages' || (id && !uuid.test(id)) || extra) return fail('Paket tidak ditemukan.', 404);
  if (!id && request.method === 'GET') {
    const packages = await rows(db.prepare('SELECT id, title, block, status FROM study_cbt_packages ORDER BY updated_at DESC, id'))
      .catch(error => { if (!missingTable(error)) throw error; return []; });
    return reply({packages});
  }
  if (id && request.method === 'POST' && !action) {
    await db.batch(schema.map(sql => db.prepare(sql)));
    return save(request, db, id, await findPackage(db, id));
  }

  const row = id && await findPackage(db, id);
  if (!row) return fail('Paket tidak ditemukan.', 404);
  if (request.method === 'GET') {
    if (!action) return reply({id, title: row.title, block: row.block, sourceName: row.source_name, status: row.status,
      revision: row.revision, ...JSON.parse(row.body)});
    if (action === 'preview') return bank(db, row, true);
    if (action === 'source') return file(db, id, 'pdf');
    if (action === 'image' && imageId.test(asset)) return file(db, id, asset);
  }
  if (request.method === 'POST' && action === 'publish') return publish(db, id, row, url.searchParams.get('revision'));
  return fail('Metode atau jalur tidak didukung.', 404);
}
