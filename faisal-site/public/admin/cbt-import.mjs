import {parsePages, questionProblems} from './cbt-parser.mjs';
import {readPdfPage} from './cbt-pdf.mjs';

const el = id => document.getElementById(id);
const api = '/workroom/cbt/packages';
const quiz = '/ruang-belajar/latihan-soal/';
const pdfRoot = '/admin/pdfjs/';
const letters = 'ABCDE';
const blobCache = new Map();
let draft, sourceFile, pdf, engine, selected, page = 1;
let dirty = false, busy = false, ticket, renderTask, pageRequest = 0;

const writeStatus = (text, error = false) => {
  el('status').textContent = text;
  el('status').toggleAttribute('data-error', error);
};
const request = async (url, init) => {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Permintaan gagal. Silakan coba lagi.');
    error.status = response.status;
    throw error;
  }
  return data;
};
const element = (name, text) => Object.assign(document.createElement(name), {textContent: text});
function button(text, action) {
  const node = element('button', text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function confirmAction(title, detail, label) {
  const dialog = el('confirm');
  el('confirm-title').textContent = title;
  el('confirm-detail').textContent = detail;
  el('confirm-yes').textContent = label;
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), {once: true}));
}

function change() {
  dirty = true;
  updateActions();
}

function reasons(q) {
  const current = questionProblems(q);
  return [...new Set([...(q.reviewed ? [] : q.issues), ...current])];
}

function updateActions() {
  const kept = draft.questions.filter(q => q.included);
  const complete = kept.filter(q => !questionProblems(q).length).length;
  const published = draft.status === 'published';
  el('counts').textContent = `${draft.questions.length} kandidat · ${draft.questions.filter(q => reasons(q).length).length} Perlu diperiksa · ${kept.length} dalam paket`;
  el('save').hidden = published;
  el('save').disabled = busy || !dirty;
  el('preview').hidden = !draft.revision || dirty || !complete || busy;
  el('preview').href = quiz + '?pratinjau=' + draft.id;
  el('preview-note').hidden = !draft.revision || dirty || complete === kept.length;
  el('preview-note').textContent = `Pratinjau memuat ${complete} dari ${kept.length} soal yang dipertahankan. Soal yang belum lengkap perlu diperbaiki atau dikeluarkan sebelum terbit.`;
  el('publish').hidden = !draft.revision || dirty || published;
  el('publish').disabled = busy;
  el('public-link').hidden = !published;
  el('public-link').href = quiz + '?paket=impor-' + draft.id;
  el('package-fields').inert = busy || published;
  el('entry-fields').disabled = busy || published;
  el('exclude-invalid').hidden = published || kept.length === complete;
  el('exclude-invalid').disabled = busy;
}

function setPanel(panel, focus = false) {
  el('panes').dataset.mobile = panel;
  el('show-source').setAttribute('aria-pressed', String(panel === 'source'));
  el('show-editor').setAttribute('aria-pressed', String(panel === 'editor'));
  if (focus && matchMedia('(max-width: 780px)').matches) {
    el(panel === 'source' ? 'page' : 'candidate').focus();
  }
}

function renderCandidates() {
  const filter = el('filter').value;
  const candidates = draft.questions.filter(q => filter === 'all' ||
    (filter === 'review' && reasons(q).length) ||
    (filter === 'included' && q.included) || (filter === 'excluded' && !q.included));
  if (!candidates.includes(selected)) selected = candidates[0];
  el('candidate').replaceChildren(...candidates.map(q => new Option(
    `${q.id}. ${q.number ? 'No. ' + q.number : 'Tanpa nomor'} · Hal. ${q.pages.join(', ')}`, q.id)));
  el('candidate').disabled = !selected;
  if (selected) el('candidate').value = selected.id;
  renderEntry();
}

function renderIssues() {
  const issues = reasons(selected);
  el('issues').replaceChildren(...issues.map(reason => element('li', reason)));
  el('issues').hidden = !issues.length;
}

function updateEntry() {
  renderIssues();
  change();
}

function renderEntry() {
  el('entry').hidden = !selected;
  el('empty').hidden = Boolean(selected);
  if (!selected) return;
  el('entry-heading').textContent = `Kandidat ${selected.id} · ${selected.number ? 'Soal ' + selected.number : 'Tanpa nomor'}`;
  el('source-links').replaceChildren(...selected.pages.map(number => button('Buka hal. ' + number, () => {
    setPanel('source', true);
    void showPage(number);
  })));
  for (const field of ['included', 'reviewed']) el(field).checked = selected[field];
  for (const field of ['question', 'explanation']) el(field).value = selected[field];
  renderOptions();
  renderIssues();
  void renderAssignedImage();
}

function renderOptions() {
  el('options').replaceChildren(...selected.options.map((value, index) => {
    const row = element('div', '');
    row.className = 'option-row';
    const label = element('label', 'Opsi ' + letters[index]);
    const control = document.createElement('textarea');
    control.rows = 2;
    control.maxLength = 4000;
    control.value = value;
    control.addEventListener('input', () => {
      selected.options[index] = control.value;
      renderKeys();
      updateEntry();
    });
    const remove = button('Hapus', () => {
      selected.options.splice(index, 1);
      if (selected.correct === index) selected.correct = null;
      else if (selected.correct > index) selected.correct--;
      renderOptions();
      updateEntry();
    });
    remove.setAttribute('aria-label', 'Hapus opsi ' + letters[index]);
    label.append(control);
    row.append(label, remove);
    return row;
  }));
  el('add-option').hidden = selected.options.length >= letters.length;
  renderKeys();
}

function renderKeys() {
  const key = el('correct');
  key.replaceChildren(new Option('Belum dipilih', ''), ...selected.options.map((value, index) =>
    new Option(letters[index] + (value.trim() ? ' · ' + value.trim().slice(0, 90) : ''), index)));
  key.value = selected.correct ?? '';
}

async function openPdf(bytes) {
  if (!engine) {
    engine = await import(pdfRoot + 'pdf.mjs');
    engine.GlobalWorkerOptions.workerSrc = pdfRoot + 'pdf.worker.mjs';
  }
  return engine.getDocument({data: new Uint8Array(bytes), isEvalSupported: false,
    enableXfa: false, maxImageSize: 16_000_000, cMapUrl: pdfRoot + 'cmaps/',
    cMapPacked: true, standardFontDataUrl: pdfRoot + 'standard_fonts/', wasmUrl: pdfRoot + 'wasm/',
    iccUrl: pdfRoot + 'iccs/'}).promise;
}

async function cropImage(image, rendered) {
  if (!rendered && blobCache.has(image.id)) return blobCache.get(image.id);
  let canvas, scale;
  if (rendered) ({canvas, scale} = rendered);
  else {
    const source = await pdf.getPage(image.page);
    const unscaled = source.getViewport({scale: 1});
    scale = Math.min(2, 1200 / unscaled.width, 1600 / unscaled.height);
    const viewport = source.getViewport({scale});
    canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await source.render({canvas, viewport}).promise;
  }
  const crop = document.createElement('canvas');
  const x = Math.max(0, Math.ceil(image.x * scale)), y = Math.max(0, Math.ceil(image.y * scale));
  crop.width = Math.min(canvas.width, Math.floor(image.right * scale)) - x;
  crop.height = Math.min(canvas.height, Math.floor(image.bottom * scale)) - y;
  if (crop.width < 1 || crop.height < 1) throw new Error('Area gambar berada di luar halaman PDF.');
  crop.getContext('2d').drawImage(canvas, x, y, crop.width, crop.height, 0, 0, crop.width, crop.height);
  const blob = await new Promise(resolve => crop.toBlob(resolve, 'image/webp', .84));
  if (!blob || blob.type !== 'image/webp') throw new Error('Browser gagal menyiapkan gambar WebP.');
  return blob;
}

function setImage(node, blob) {
  const url = URL.createObjectURL(blob);
  node.addEventListener('load', () => URL.revokeObjectURL(url), {once: true});
  node.addEventListener('error', () => URL.revokeObjectURL(url), {once: true});
  node.src = url;
}

async function renderAssignedImage() {
  const q = selected;
  const image = draft.images.find(image => image.id === q.image);
  el('entry-image').hidden = !image;
  el('question-image').removeAttribute('src');
  if (!image) return;
  el('image-label').textContent = 'Gambar dari hal. ' + image.page;
  try {
    const blob = await cropImage(image);
    if (selected === q && q.image === image.id) {
      blobCache.set(image.id, blob);
      setImage(el('question-image'), blob);
    }
  } catch (error) {
    if (selected === q) writeStatus(error.message, true);
  }
}

async function showPage(number) {
  if (!pdf) return;
  page = Math.min(pdf.numPages, Math.max(1, Number(number) || 1));
  page = Math.trunc(page);
  el('page').value = page;
  el('prev-page').disabled = page <= 1;
  el('next-page').disabled = page >= pdf.numPages;
  const token = ++pageRequest;
  const previous = renderTask;
  previous?.cancel();
  if (previous) await previous.promise.catch(() => {});
  if (token !== pageRequest) return;
  el('page-status').textContent = 'Memuat halaman…';
  el('source-images').hidden = true;
  try {
    const source = await pdf.getPage(page);
    if (token !== pageRequest) return;
    const unscaled = source.getViewport({scale: 1});
    const scale = Math.min(2, 1300 / unscaled.width, 1650 / unscaled.height);
    const viewport = source.getViewport({scale});
    const canvas = el('pdf-page');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    renderTask = source.render({canvas, viewport});
    await renderTask.promise;
    if (token !== pageRequest) return;
    el('page-status').textContent = draft.scannedPages.includes(page) ? 'Halaman ini tidak memiliki teks yang bisa diekstrak.' : '';
    const images = draft.images.filter(image => image.page === page);
    const list = el('source-images');
    list.replaceChildren();
    list.hidden = !images.length;
    if (images.length) list.append(element('h3', 'Gambar pada halaman ini'));
    for (const image of images) {
      const row = element('div', '');
      row.className = 'image-row';
      const preview = document.createElement('img');
      preview.alt = 'Cuplikan gambar dari PDF';
      const description = image.kind === 'evidence' ? 'Kolom bukti jawaban' :
        image.kind === 'question' ? 'Terkait kandidat ' + image.suggested :
        'Perlu dipasangkan' + (image.suggested ? ' · dekat kandidat ' + image.suggested : '');
      row.append(preview, element('span', description));
      list.append(row);
      const blob = await cropImage(image, {canvas, scale}).catch(() => null);
      if (token !== pageRequest) return;
      if (!blob) {
        preview.replaceWith(element('span', 'Cuplikan tidak tersedia.'));
        continue;
      }
      setImage(preview, blob);
      if (draft.status === 'published') continue;
      row.append(button('Pasangkan ke soal aktif', async () => {
        if (!selected || busy) return;
        const q = selected;
        if (image.kind === 'evidence' && !await confirmAction('Pakai gambar dari kolom bukti?',
          'Periksa cuplikan agar ilustrasi soal tidak memuat kunci atau pembahasan.', 'Pasangkan')) return;
        q.image = image.id;
        blobCache.set(image.id, blob);
        updateEntry();
        void renderAssignedImage();
        setPanel('editor', true);
      }));
    }
  } catch (error) {
    if (token === pageRequest) el('page-status').textContent = 'Halaman gagal ditampilkan. ' + error.message;
  }
}

function showDraft() {
  el('packages').hidden = true;
  el('draft').hidden = false;
  el('title').value = draft.title;
  el('block').value = draft.block;
  el('source-name').textContent = draft.sourceName;
  el('page').max = draft.pageCount;
  el('page-count').textContent = '/ ' + draft.pageCount;
  renderCandidates();
  updateActions();
  void showPage(selected?.pages[0] ?? 1);
}

el('upload').addEventListener('submit', async event => {
  event.preventDefault();
  const file = el('pdf').files[0];
  if (!file) return;
  if (file.size > 10_000_000 || !/^%PDF-\d\.\d/.test(await file.slice(0, 12).text())) {
    writeStatus('Pilih PDF yang valid dengan ukuran maksimal 10 MB.', true);
    return;
  }
  const submit = event.submitter;
  submit.disabled = true;
  try {
    writeStatus('Membuka PDF…');
    pdf = await openPdf(await file.arrayBuffer());
    if (pdf.numPages > 250) throw new Error('PDF melebihi batas 250 halaman.');
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      writeStatus(`Mengekstrak halaman ${n} dari ${pdf.numPages}…`);
      const source = await pdf.getPage(n);
      pages.push(await readPdfPage(source, engine));
      source.cleanup();
    }
    const result = parsePages(pages);
    if (result.scannedPages.length === pdf.numPages) throw new Error('Teks PDF tidak dapat diekstrak. Gunakan PDF dengan teks yang dapat disalin. OCR belum tersedia.');
    if (!result.questions.length) throw new Error('Teks ditemukan, tetapi batas soal tidak dapat dikenali dari susunan halaman PDF ini.');
    if (result.questions.length > 500 || result.images.length > 150) throw new Error('Paket melebihi batas 500 kandidat atau 150 gambar.');
    sourceFile = file;
    draft = {id: crypto.randomUUID(), title: file.name.replace(/\.pdf$/i, '').slice(0, 160),
      block: 'ksi', pageCount: pdf.numPages, sourceName: file.name.slice(0, 240), revision: null, status: 'draft', ...result};
    for (const q of draft.questions) q.reviewed = false;
    dirty = true;
    writeStatus(result.scannedPages.length ? `Teks tidak terbaca pada hal. ${result.scannedPages.join(', ')}. Periksa PDF sumber.` : '');
    showDraft();
  } catch (error) {
    if (pdf) await pdf.destroy();
    pdf = null;
    const message = error.name === 'PasswordException' ? 'PDF terkunci. Unggah salinan yang dapat dibuka tanpa kata sandi.' : error.message;
    writeStatus('Ekstraksi gagal. ' + message, true);
  } finally {
    submit.disabled = false;
  }
});

for (const field of ['title', 'block']) el(field).addEventListener('input', () => {
  draft[field] = el(field).value;
  change();
});
for (const field of ['question', 'explanation', 'included', 'reviewed', 'correct']) {
  el(field).addEventListener('input', () => {
    const control = el(field);
    selected[field] = field === 'correct' ? (control.value === '' ? null : Number(control.value))
      : control.type === 'checkbox' ? control.checked : control.value;
    updateEntry();
    if (field === 'included' || field === 'reviewed') renderCandidates();
  });
}
el('add-option').addEventListener('click', () => {
  selected.options.push('');
  renderOptions();
  el('options').querySelector('.option-row:last-child textarea').focus();
  updateEntry();
});
el('remove-image').addEventListener('click', () => {
  selected.image = null;
  updateEntry();
  void renderAssignedImage();
});
el('filter').addEventListener('change', renderCandidates);
el('candidate').addEventListener('change', () => {
  selected = draft.questions[Number(el('candidate').value) - 1];
  renderEntry();
  void showPage(selected.pages[0]);
});
el('show-source').addEventListener('click', () => setPanel('source'));
el('show-editor').addEventListener('click', () => setPanel('editor'));
el('page').addEventListener('change', () => void showPage(el('page').value));
el('prev-page').addEventListener('click', () => void showPage(page - 1));
el('next-page').addEventListener('click', () => void showPage(page + 1));

el('exclude-invalid').addEventListener('click', async () => {
  const incomplete = draft.questions.filter(q => q.included && questionProblems(q).length);
  if (!await confirmAction('Keluarkan soal yang belum lengkap?',
    `${incomplete.length} soal akan dikeluarkan. Anda masih bisa memasukkannya kembali dari editor.`, 'Keluarkan')) return;
  for (const q of incomplete) q.included = false;
  change();
  renderCandidates();
});

async function sendTicket() {
  const {body, snapshot} = ticket;
  const data = await request(api + '/' + draft.id, {method: 'POST', body});
  draft.revision = data.revision;
  sourceFile = null;
  if (snapshot === JSON.stringify(draft, (key, value) => key === 'revision' ? undefined : value)) dirty = false;
  ticket = null;
  history.replaceState(null, '', '?paket=' + draft.id);
}

el('save').addEventListener('click', async () => {
  if (busy || !dirty) return;
  if (!draft.title.trim()) {
    writeStatus('Isi judul paket sebelum menyimpan.', true);
    el('title').focus();
    return;
  }
  busy = true;
  updateActions();
  writeStatus('Menyimpan draf…');
  try {
    if (ticket) await sendTicket();
    if (dirty) {
      const body = new FormData();
      const snapshot = JSON.stringify(draft, (key, value) => key === 'revision' ? undefined : value);
      body.set('draft', JSON.stringify({...draft, base: draft.revision, revision: crypto.randomUUID()}));
      if (sourceFile) body.set('pdf', sourceFile);
      for (const id of new Set(draft.questions.map(q => q.image).filter(Boolean))) {
        const image = draft.images.find(image => image.id === id);
        body.set('image-' + id, await cropImage(image), id + '.webp');
      }
      ticket = {body, snapshot};
      await sendTicket();
    }
    writeStatus('Draf tersimpan.');
  } catch (error) {
    if ([400, 413].includes(error.status)) ticket = null;
    writeStatus('Draf belum tersimpan. Koreksi masih terbuka. ' + error.message, true);
  } finally {
    busy = false;
    updateActions();
  }
});
el('publish').addEventListener('click', async () => {
  const count = draft.questions.filter(q => q.included).length;
  if (!await confirmAction('Terbitkan paket CBT?', `${count} soal akan diperiksa. Jika valid, paket tampil di Latihan Soal & CBT.`, 'Terbitkan paket')) return;
  busy = true;
  updateActions();
  try {
    await request(api + '/' + draft.id + '/publish?revision=' + draft.revision, {method: 'POST'});
    draft.status = 'published';
    writeStatus('Paket terbit di Latihan Soal & CBT.');
    void showPage(page);
  } catch (error) {
    writeStatus(error.message, true);
  } finally {
    busy = false;
    updateActions();
  }
});
window.addEventListener('beforeunload', event => {
  if (!dirty) return;
  event.preventDefault();
  event.returnValue = '';
});
async function init() {
  const id = new URLSearchParams(location.search).get('paket');
  try {
    if (id) {
      writeStatus('Membuka paket tersimpan…');
      draft = await request(api + '/' + encodeURIComponent(id));
      const response = await fetch(api + '/' + draft.id + '/source');
      if (!response.ok) throw new Error('PDF sumber gagal dimuat.');
      pdf = await openPdf(await response.arrayBuffer());
      showDraft();
      writeStatus(draft.status === 'published' ? 'Paket sudah terbit.' : 'Draf dibuka.');
    } else {
      const {packages} = await request(api);
      el('saved').replaceChildren(...packages.map(pkg => {
        const link = element('a', pkg.title);
        link.href = '?paket=' + pkg.id;
        const entry = element('li', '');
        entry.append(link, pkg.status === 'published' ? ' · Terbit' : ' · Draf');
        return entry;
      }));
      if (!packages.length) el('saved').append(element('li', 'Belum ada paket impor.'));
    }
  } catch (error) {
    writeStatus(error.message, true);
  }
}
void init();
