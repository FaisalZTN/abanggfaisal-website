const { createServer } = require('node:http');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
module.exports = async function checkWorkroom(browser, origin) {
  const worker = (await import('./dist/_worker.js')).default;
  const db = new DatabaseSync(':memory:');
  const folderUrl = process.env.WORKROOM_DRIVE_TEST_URL || 'https://drive.google.com/drive/folders/test-folder?hl=ID';
  db.exec('CREATE TABLE workroom_drive_shortcuts (id INTEGER PRIMARY KEY, title TEXT NOT NULL, href TEXT NOT NULL)');
  db.prepare('INSERT INTO workroom_drive_shortcuts (title, href) VALUES (?, ?)').run('Pintasan lama', folderUrl);
  const adapt = (sql, values = []) => ({
    bind: (...args) => adapt(sql, args.map(value => value instanceof ArrayBuffer ? new Uint8Array(value) : value)),
    run: async () => {
      const { changes, lastInsertRowid } = db.prepare(sql).run(...values);
      return { meta: { changes: Number(changes), last_row_id: Number(lastInsertRowid) } };
    },
    all: async () => ({results:db.prepare(sql).all(...values)}),
    first: async () => db.prepare(sql).get(...values),
  });
  const issuer = 'https://test.cloudflareaccess.com';
  const pair = await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const key = await crypto.subtle.exportKey('jwk', pair.publicKey);
  key.kid = 'test';
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    if (url === 'https://formspree.io/f/xrpqaorq') return Response.json({ ok: true });
    if (url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
      assert.equal(options.body.get('secret'), 'fixture-secret');
      return Response.json({
        success: options.body.get('response') === 'valid-fixture',
        action: 'study_comment',
        hostname: new URL(origin).hostname,
      });
    }
    assert.equal(url, issuer+'/cdn-cgi/access/certs');
    return Response.json({keys:[key]});
  };
  const tokenData = [{alg:'RS256',kid:key.kid},{iss:issuer,aud:['test'],email:'test@example.com',exp:Math.floor(Date.now()/1000)+300}]
    .map(item=>Buffer.from(JSON.stringify(item)).toString('base64url')).join('.');
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,Buffer.from(tokenData));
  const token = tokenData+'.'+Buffer.from(signature).toString('base64url');
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Makassar' }).format(new Date());
  const tomorrow = new Date(Date.parse(today + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
  const session = title => ({ title, start: '08:00', end: '09:30', location: 'Ruang 1', block: 'Blok Uji', url: '/ruang-belajar/#jadwal-kuliah' });
  const env = {ASSETS: { fetch: request => {
      const month = new URL(request.url).pathname.match(/^\/study-schedule\/(\d{4}-\d{2})\.json$/)?.[1];
      assert.ok(month);
      const days = { [today]: [session('Kuliah hari ini')], [tomorrow]: [session('Kuliah besok')] };
      return Response.json(Object.fromEntries(Object.entries(days).filter(([day]) => day.startsWith(month))));
    } }, WORKROOM_ACCESS_ISSUER:issuer, WORKROOM_ACCESS_AUD:'test',WORKROOM_OWNER_EMAIL:'test@example.com',
    WORKROOM_PRIVATE_NOTES_PASSWORD: 'local-test-password', WORKROOM_PRIVATE_NOTES_KEY: 'a'.repeat(64),
    WORKROOM_DB:{prepare:adapt,batch:async statements=>Promise.all(statements.map(statement => statement.all()))}};
  const page = await browser.newPage();
  // Simulate denied access without Playwright touching the getter inside PDF frames.
  await page.addInitScript(() => {
    if (window === window.top) {
      Object.defineProperty(navigator, 'serviceWorker', {
        get() { throw new DOMException('Service workers blocked', 'SecurityError'); },
      });
    }
  });
  try {
    const commentsEnv = { ...env, COMMENTS_DB: env.WORKROOM_DB };
    const commentsUrl = origin + '/api/study-comments';
    const submitComment = message => worker.fetch(new Request(commentsUrl, {
      method: 'POST', headers: { Origin: origin },
      body: new URLSearchParams({ name: 'Penguji', message, category: 'Materi', public_comment: 'yes' }),
    }), commentsEnv);
    const approveComment = (id, action, signedIn = true) => worker.fetch(new Request(
      origin + '/workroom/settings/?comments=moderate', {
        method: 'POST',
        headers: { Origin: origin, ...(signedIn ? { 'Cf-Access-Jwt-Assertion': token } : {}) },
        body: new URLSearchParams({ id, action }),
      }), commentsEnv);
    assert.equal((await submitComment('Tinjau sebelum terbit')).status, 202);
    const queued = db.prepare('SELECT id FROM study_comments_pending').get().id;
    assert.deepEqual(await (await worker.fetch(new Request(commentsUrl), commentsEnv)).json(), { comments: [] });
    assert.equal((await approveComment(queued, 'approve', false)).status, 403);
    const settings = await worker.fetch(new Request(origin + '/workroom/settings/', {
      headers: { 'Cf-Access-Jwt-Assertion': token },
    }), commentsEnv);
    assert.match(await settings.text(), /Tinjau sebelum terbit/);
    assert.equal((await approveComment(queued, 'approve')).status, 303);
    assert.match((await approveComment(queued, 'approve')).headers.get('Location'), /comment=missing/);
    assert.equal((await submitComment('Jangan terbitkan')).status, 202);
    assert.equal((await approveComment(db.prepare('SELECT id FROM study_comments_pending').get().id, 'reject')).status, 303);
    assert.deepEqual(await (await worker.fetch(new Request(commentsUrl), commentsEnv)).json(),
      { comments: [{ name: 'Penguji', message: 'Tinjau sebelum terbit' }] });
    for (let attempt = 0; attempt < 3; attempt++) {
      assert.equal((await submitComment('Uji pembatasan laju')).status, 202);
    }
    const limited = await submitComment('Coba lagi');
    assert.equal(limited.status, 429);
    assert.equal(limited.headers.get('Retry-After'), '600');
    const challengedEnv = {
      ...commentsEnv, STUDY_TURNSTILE_SITE_KEY: 'fixture-site-key', STUDY_TURNSTILE_SECRET: 'fixture-secret',
    };
    const challenged = token => worker.fetch(new Request(commentsUrl, {
      method: 'POST', headers: { Origin: origin, 'CF-Connecting-IP': '192.0.2.2' },
      body: new URLSearchParams({ name: 'Penguji', message: 'Periksa tantangan', category: 'Materi',
        public_comment: 'yes', 'cf-turnstile-response': token }),
    }), challengedEnv);
    assert.equal((await challenged('invalid-fixture')).status, 400);
    assert.equal((await challenged('valid-fixture')).status, 202);
    const errors = [];
    page.on('pageerror', error=>errors.push(error.message));
    await page.route('**/workroom/**', async route => {
      const incoming = route.request();
      const headers = {
        ...await incoming.allHeaders(),
        'Cf-Access-Jwt-Assertion': token,
      };
      let result = await worker.fetch(new Request(incoming.url(), {
        method: incoming.method(), headers, body: incoming.postDataBuffer(),
      }), env);
      if (result.status === 303 && incoming.method() === 'POST') {
        const destination = new URL(result.headers.get('Location'), incoming.url());
        result = await worker.fetch(new Request(destination, { headers }), env);
      }
      await route.fulfill({
        status: result.status,
        headers: Object.fromEntries(result.headers),
        body: Buffer.from(await result.arrayBuffer()),
      });
    });
    await page.goto(origin+'/workroom/review/');
    await page.waitForSelector('.workroom-review h1');
    assert.equal(await page.locator('main h1').count(), 1);
    const skip = page.getByRole('link', { name: 'Lewati ke konten' });
    await skip.focus();
    await skip.press('Enter');
    await page.waitForFunction(() => document.activeElement.id === 'workroom-main');
    await page.waitForSelector('.workroom-route-status',{state:'attached'});
    const olderText = 'Pembuka '.repeat(30) + 'Kata unik di akhir catatan';
    db.prepare("INSERT INTO workroom_entries (kind, title, body, status, due, priority) VALUES ('note', ?, ?, 'active', '', 'normal')")
      .run('Catatan tambahan', olderText);
    db.prepare("INSERT INTO workroom_entries (kind, title, body, status, due, priority) VALUES ('note', ?, ?, 'active', '', 'normal')")
      .run('Catatan lama', '## Judul lama\n**Tebal**\n- [x] Sudah selesai');

    await page.evaluate(()=>{ window.testDocument = true; });
    const reviewDestination = page.locator('.workroom-nav > a[aria-label="Review"]');
    const notesDestination = page.locator('.workroom-nav > a[aria-label="Catatan"]');
    const notesUrl = origin + '/workroom/notes/';
    let releaseNavigation;
    const navigationGate = new Promise(resolve => { releaseNavigation = resolve; });
    await page.route(notesUrl, async route => {
      await navigationGate;
      await route.fallback();
    }, { times: 1 });
    const notesResponse = page.waitForResponse(response => response.url() === notesUrl && response.request().method() === 'GET');
    await notesDestination.click();
    try {
      await page.getByText('Memuat halaman…', { exact: true }).waitFor();
      const pulse = page.locator('.workroom-route-status .workroom-ekg-trace');
      assert.equal(await pulse.evaluate(element => getComputedStyle(element).animationName), 'workroom-ekg-sweep');
      assert.equal(await reviewDestination.getAttribute('aria-current'), 'page');
      assert.equal(await notesDestination.getAttribute('aria-current'), null);
      assert.equal(await notesDestination.getAttribute('data-pending'), '');
    } finally {
      releaseNavigation();
    }
    await page.waitForSelector('#note-query');
    assert.equal(await notesDestination.getAttribute('aria-current'), 'page');
    assert.equal(await notesDestination.getAttribute('data-pending'), null);
    assert.equal(await page.locator('main').evaluate(element => getComputedStyle(element).animationName), 'workroom-page-cover');
    await page.evaluate(() => document.fonts.ready);
    assert.match(await page.locator('.notes-head h1').evaluate(element => getComputedStyle(element).fontFamily), /Inter/);
    const newNote = page.locator('[data-new-note]');
    const [icon, label] = await Promise.all([
      newNote.locator('svg').boundingBox(), newNote.locator('span').boundingBox(),
    ]);
    assert.ok(Math.abs((icon.y + icon.height / 2) - (label.y + label.height / 2)) <= 1);
    assert.equal(await page.evaluate(()=>window.testDocument), true);
    const bootstrapHtml = await (await notesResponse).text();
    assert.match(bootstrapHtml, /Catatan tambahan/);
    assert.doesNotMatch(bootstrapHtml, /Kata unik di akhir catatan/);
    await page.getByRole('searchbox', { name: 'Cari catatan' }).fill('Kata unik di akhir catatan');
    await page.getByRole('button', { name: /Catatan tambahan/ }).click();
    await page.locator('#edit-body').getByText(/Kata unik di akhir catatan/).waitFor();
    await page.getByRole('searchbox', { name: 'Cari catatan' }).fill('');

    await page.locator('#add-category').click();
    const categoryDialog = page.getByRole('dialog', { name: 'Nama kategori baru' });
    await categoryDialog.getByLabel('Nama kategori').fill('Belajar');
    await categoryDialog.getByRole('button', { name: 'Buat kategori' }).click();
    await categoryDialog.getByRole('alert').waitFor();
    await categoryDialog.getByLabel('Nama kategori').fill('Kategori uji');
    await categoryDialog.getByRole('button', { name: 'Buat kategori' }).click();
    await page.getByText('Kategori dibuat.', { exact: true }).waitFor();
    const categoryPane = page.getByRole('region', { name: 'Kategori', exact: true });
    await categoryPane.getByRole('button', { name: /Kategori uji/ }).click();
    await categoryPane.getByRole('button', { name: 'Hapus kategori', exact: true }).click();
    await page.getByRole('dialog', { name: /Hapus kategori/ }).getByRole('button', { name: 'Hapus kategori' }).click();
    await page.getByRole('status').filter({ hasText: 'Kategori dihapus. Catatan tersedia di Tanpa kategori.' }).waitFor();
    await categoryPane.getByRole('button', { name: /^Semua/ }).click();
    await page.getByRole('button', { name: /Catatan lama/ }).click();
    const noteAttachment = page.getByRole('region', { name: 'Lampiran catatan' });
    const noteFile = noteAttachment.getByLabel(/Pilih file/);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jq14AAAAASUVORK5CYII=', 'base64');
    await noteFile.setInputFiles({ name: 'Gambar.png', mimeType: 'image/png', buffer: png });
    const notePreview = noteAttachment.getByRole('dialog', { name: 'Gambar.png' });
    await notePreview.waitFor();
    const attachmentImageUrl = await notePreview.getByRole('img', { name: 'Gambar.png' }).getAttribute('src');
    const attachmentHeaders = { 'Cf-Access-Jwt-Assertion': token };
    const imageDownload = await worker.fetch(new Request(attachmentImageUrl, { headers: attachmentHeaders }), env);
    assert.equal(imageDownload.headers.get('Content-Type'), 'image/png');
    assert.deepEqual(Buffer.from(await imageDownload.arrayBuffer()), png);
    assert.equal((await worker.fetch(new Request(attachmentImageUrl), env)).status, 403);
    await notePreview.getByRole('button', { name: 'Tutup' }).click();
    const largePng = Buffer.from(await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1800;
      canvas.height = 900;
      const context = canvas.getContext('2d');
      const pixels = context.createImageData(canvas.width, canvas.height);
      for (let offset = 0; offset < pixels.data.length; offset += 65536) {
        crypto.getRandomValues(pixels.data.subarray(offset, offset + 65536));
      }
      context.putImageData(pixels, 0, 0);
      const blob = await new Promise(resolve => canvas.toBlob(resolve));
      return await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(blob);
      });
    }), 'base64');
    assert.ok(largePng.length > 1000000 && largePng.length <= 10000000);
    await noteFile.setInputFiles({ name: 'Foto besar.png', mimeType: 'image/png', buffer: largePng });
    const photoPreview = noteAttachment.getByRole('dialog', { name: 'Foto besar.webp' });
    const photo = photoPreview.getByRole('img', { name: 'Foto besar.webp' });
    await photoPreview.waitFor();
    await page.waitForFunction(() => document.querySelector('#note-attachment img')?.naturalWidth > 0);
    assert.ok(await photo.evaluate(image => image.naturalWidth <= 1600));
    const compressedPhoto = await worker.fetch(new Request(await photo.getAttribute('src'), { headers: attachmentHeaders }), env);
    assert.equal(compressedPhoto.headers.get('Content-Type'), 'image/webp');
    assert.ok((await compressedPhoto.arrayBuffer()).byteLength <= 1000000);
    await photoPreview.getByRole('button', { name: 'Tutup' }).click();
    await noteFile.setInputFiles({ name: 'Ringkasan.txt', mimeType: 'text/plain', buffer: Buffer.from('Isi lampiran') });
    const downloadFile = noteAttachment.getByRole('link', { name: 'Unduh: Ringkasan.txt' });
    await downloadFile.waitFor();
    const downloadUrl = await downloadFile.getAttribute('href');
    const downloaded = await worker.fetch(new Request(downloadUrl, { headers: attachmentHeaders }), env);
    assert.match(downloaded.headers.get('Content-Disposition'), /^attachment;.*Ringkasan.txt/);
    assert.equal(await downloaded.text(), 'Isi lampiran');
    const wrongKind = new URL(downloadUrl);
    wrongKind.pathname = '/workroom/tasks/';
    assert.equal((await worker.fetch(new Request(wrongKind, { headers: attachmentHeaders }), env)).status, 404);
    assert.equal(await noteAttachment.getByRole('listitem').count(), 3);
    await noteAttachment.getByText('3 dari 3 lampiran', { exact: true }).waitFor();
    assert.ok(await noteFile.isDisabled());
    const extra = new URL(downloadUrl);
    extra.searchParams.delete('file');
    extra.searchParams.delete('download');
    extra.searchParams.set('name', 'Keempat.txt');
    const overLimit = await worker.fetch(new Request(extra, {
      method: 'POST', headers: { ...attachmentHeaders, Origin: origin }, body: 'keempat',
    }), env);
    assert.equal(overLimit.status, 409);
    const firstFile = noteAttachment.getByRole('listitem').filter({ hasText: 'Gambar.png' });
    await firstFile.getByLabel('Hapus Gambar.png', { exact: true }).click();
    await firstFile.getByRole('button', { name: 'Konfirmasi hapus lampiran' }).click();
    await noteAttachment.getByText('Lampiran dihapus.', { exact: true }).waitFor();
    assert.equal(await noteAttachment.getByRole('listitem').count(), 2);
    assert.equal((await worker.fetch(new Request(attachmentImageUrl, { headers: attachmentHeaders }), env)).status, 404);
    assert.ok(await downloadFile.isVisible());
    assert.ok(await noteAttachment.getByRole('button', { name: 'Lihat gambar: Foto besar.webp' }).isVisible());
    assert.ok(await notePreview.isHidden());
    await page.locator('#edit-body h2').filter({ hasText: 'Judul lama' }).waitFor();
    assert.equal(await page.locator('#edit-body strong').textContent(), 'Tebal');
    assert.equal(await page.locator('#edit-body input[type=checkbox]').isChecked(), true);
    const heading = page.locator('#edit-body h2');
    const linkControl = page.getByRole('button', { name: 'Sisipkan tautan', exact: true });
    await heading.click();
    await heading.evaluate(element => {
      const range = document.createRange();
      range.selectNodeContents(element);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
    });
    await linkControl.click();
    const linkDialog = page.getByRole('dialog', { name: 'Sisipkan tautan' });
    const linkInput = linkDialog.getByLabel('Alamat URL');
    assert.equal(await linkInput.evaluate(input => document.activeElement === input), true);
    await linkInput.fill('http://example.test');
    await linkInput.press('Enter');
    await linkDialog.getByRole('alert').waitFor();
    assert.equal(await linkInput.getAttribute('aria-invalid'), 'true');
    await linkInput.fill('https://example.test/catatan');
    await linkInput.press('Enter');
    await linkDialog.waitFor({ state: 'hidden' });
    const insertedLink = heading.getByRole('link', { name: 'Judul lama' });
    assert.equal(await insertedLink.getAttribute('href'), 'https://example.test/catatan');
    await page.getByText('Tersimpan otomatis.', { exact: true }).waitFor();

    await insertedLink.evaluate(element => {
      getSelection().collapse(element.firstChild, 2);
      document.dispatchEvent(new Event('selectionchange'));
    });
    await linkControl.click();
    const editLink = page.getByRole('dialog', { name: 'Edit tautan' });
    assert.equal(await editLink.getByLabel('Alamat URL').inputValue(), 'https://example.test/catatan');
    await editLink.getByLabel('Alamat URL').press('Escape');
    await editLink.waitFor({ state: 'hidden' });
    assert.equal(await insertedLink.getAttribute('href'), 'https://example.test/catatan');
    await linkControl.click();
    await editLink.getByLabel('Alamat URL').fill('https://example.test/baru');
    await editLink.getByRole('button', { name: 'Simpan tautan' }).click();
    assert.equal(await insertedLink.getAttribute('href'), 'https://example.test/baru');
    await linkControl.click();
    await editLink.getByRole('button', { name: 'Hapus tautan' }).click();
    assert.equal(await heading.getByRole('link').count(), 0);
    assert.equal(await heading.textContent(), 'Judul lama');
    await page.getByText('Tersimpan otomatis.', { exact: true }).waitFor();

    await page.locator('[data-new-note]').click();
    async function pasteScreenshot(target, layout) {
      const uploaded = page.waitForResponse(response => response.url() === origin + '/workroom/images/' &&
        response.request().method() === 'POST');
      await target.evaluate(async element => {
        const canvas = document.createElement('canvas');
        canvas.width = 80;
        canvas.height = 60;
        const context = canvas.getContext('2d');
        context.fillStyle = '#3355aa';
        context.fillRect(0, 0, 80, 60);
        const blob = await new Promise(resolve => canvas.toBlob(resolve));
        const transfer = new DataTransfer();
        transfer.items.add(new File([blob], 'screenshot.png', { type: 'image/png' }));
        element.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: transfer }));
      });
      if (layout) {
        const crop = page.getByRole('dialog', { name: 'Siapkan gambar' });
        await crop.getByLabel('Kiri (%)').fill('25');
        await crop.getByLabel('Posisi gambar').selectOption(layout);
        await crop.getByRole('button', { name: 'Sisipkan gambar' }).click();
      }
      const result = await uploaded;
      assert.equal(result.status(), 201, await result.text());
    }
    const editor = page.getByRole('textbox', { name: 'Isi catatan', exact: true });
    await editor.click();
    await page.keyboard.type('Teks sebelum gambar');
    await pasteScreenshot(editor, 'inline');
    await editor.locator('img').waitFor();
    await page.keyboard.press('Enter');
    await page.keyboard.type('Teks setelah gambar');
    const imageParagraph = editor.locator('img + p').filter({ hasText: 'Teks setelah gambar' });
    await imageParagraph.waitFor();
    assert.equal(await imageParagraph.locator('xpath=following-sibling::p').count(), 0);
    const pastedImage = editor.locator('img');
    const imageGap = () => pastedImage.evaluate(image =>
      image.nextElementSibling.getBoundingClientRect().top - image.getBoundingClientRect().bottom);
    const initialGap = await imageGap();
    await pastedImage.click();
    const pastedImageFrame = page.getByRole('group', { name: 'Pindah dan potong gambar' });
    await pastedImageFrame.waitFor();
    await dragImageControl(pastedImageFrame, 0, -24);
    await editor.locator('img[src*="&y=-"]').waitFor();
    assert.equal(await imageGap(), initialGap);
    await page.getByText('Tersimpan otomatis.', { exact: true }).waitFor();
    await page.locator('[data-new-note]').click();
    await editor.click();
    await page.keyboard.type('# Judul blok');
    await editor.locator('h1').filter({ hasText: 'Judul blok' }).waitFor();
    await page.keyboard.press('Enter');
    await page.keyboard.type('/table');
    await page.getByRole('option', { name: 'Tabel' }).waitFor();
    await page.keyboard.press('Enter');
    await editor.locator('table').waitFor();
    // Finish creating the draft before exercising later edits and viewport changes.
    await page.getByText('Tersimpan otomatis.', { exact: true }).waitFor();
    await page.setViewportSize({ width: 360, height: 720 });
    await editor.locator('h1').click();
    await page.getByRole('button', { name: 'Tambah blok', exact: true }).click();
    await page.getByRole('option', { name: 'Gambar', exact: true }).click();
    const imageDialog = page.getByRole('dialog', { name: 'Sisipkan gambar dari URL' });
    await imageDialog.waitFor();
    const imageBounds = await imageDialog.boundingBox();
    assert.ok(imageBounds.x >= 0 && imageBounds.x + imageBounds.width <= 360);
    await imageDialog.getByRole('button', { name: 'Batal' }).click();
    await imageDialog.waitFor({ state: 'hidden' });
    const imageUrl = 'https://example.test/diagram.svg';
    await page.route(imageUrl, route => route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"/>',
    }));
    await page.getByRole('button', { name: 'Tambah blok', exact: true }).click();
    await page.getByRole('option', { name: 'Gambar', exact: true }).click();
    await imageDialog.getByLabel('Alamat URL').fill(imageUrl);
    await imageDialog.getByRole('button', { name: 'Sisipkan gambar' }).click();
    await editor.locator('img[src="' + imageUrl + '"]').waitFor({ state: 'attached' });
    await pasteScreenshot(editor, 'right');
    const croppedNote = editor.locator('img[data-image-layout="right"]');
    await croppedNote.waitFor();
    await page.waitForFunction(() => document.querySelector('#edit-body img[data-image-layout="right"]')?.naturalWidth === 60);
    async function dragImageControl(control, dx, dy, position) {
      const box = await control.boundingBox();
      const x = box.x + box.width * (position ?? .5);
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, { steps: 5 });
      await page.mouse.up();
    }
    const imageFrame = page.getByRole('group', { name: 'Pindah dan potong gambar' });
    await croppedNote.click();
    await imageFrame.waitFor();
    const leftHandle = imageFrame.getByRole('button', { name: 'Potong dari kiri', exact: true });
    assert.equal(await leftHandle.evaluate(element => getComputedStyle(element).cursor), 'ew-resize');
    assert.equal(await imageFrame.getByRole('button', { name: 'Potong dari atas', exact: true }).evaluate(element => getComputedStyle(element).cursor), 'ns-resize');
    assert.equal(await imageFrame.getByRole('button', { name: 'Potong dari kanan bawah' }).evaluate(element => getComputedStyle(element).cursor), 'nwse-resize');
    await dragImageControl(leftHandle, -Math.ceil((await imageFrame.boundingBox()).width / 3), 0);
    await page.waitForFunction(() => document.querySelector('#edit-body img[data-image-layout="right"]')?.naturalWidth === 80);
    // The image may finish rendering before the debounced save has settled.
    await page.getByText('Tersimpan otomatis.', { exact: true }).waitFor();
    await page.setViewportSize({ width: 1280, height: 720 });
    const draftTitle = 'Draf tersimpan otomatis';
    const draftSaved = page.waitForResponse(response => {
      const request = response.request();
      return request.method() === 'POST' &&
        new URL(request.url()).pathname === '/workroom/notes/' &&
        request.postDataJSON()?.title === draftTitle;
    });
    await page.locator('#edit-title').fill(draftTitle);
    const draftResponse = await draftSaved;
    assert.equal(draftResponse.status(), 200);
    const savedDraft = await draftResponse.json();
    assert.equal(savedDraft.title, draftTitle);
    await page.getByText('Tersimpan otomatis.', { exact: true }).waitFor();
    const countDraft = db.prepare("SELECT COUNT(*) AS total FROM workroom_entries WHERE title = ? AND kind = 'note'");
    const deadline = Date.now() + 5000;
    while (countDraft.get(draftTitle).total === 0 && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.equal(countDraft.get(draftTitle).total, 1, 'Autosave must persist the exact draft title');
    await page.locator('.workroom-nav > a[aria-label="Tugas"]').click();
    await page.waitForSelector('#workspace');
    assert.equal(await page.evaluate(()=>window.testDocument), true);
    assert.equal(await page.locator('.workroom-link-options').count(),1);
    assert.equal(await page.locator('#edit-body .tiptap').count(),0);
    await page.goBack();
    await page.waitForSelector('#note-query');
    assert.equal(await page.locator('.note-block-menu').count(),1);
    await page.getByRole('button', { name: /Catatan lama/ }).click();
    await editor.locator('strong').click();
    await page.keyboard.press('End');
    await page.keyboard.type(' disunting');
    await page.getByLabel('Format lainnya', { exact: true }).click();
    for (const [label, option] of [
      ['Perataan paragraf', 'Rata kiri-kanan (Justify)'],
      ['Spasi antarbaris', '1,5'],
      ['Jarak antarparagraf', 'Lebar'],
    ]) {
      const trigger = page.getByRole('button', { name: label, exact: true });
      const choice = page.getByRole('group', { name: label, exact: true })
        .getByRole('button', { name: option, exact: true });
      await trigger.click();
      await choice.click();
      await trigger.click();
      assert.equal(await choice.getAttribute('aria-pressed'), 'true');
      await page.keyboard.press('Escape');
    }
    const formatted = editor.locator('p[data-note-alignment="justify"]');
    assert.equal(await formatted.getAttribute('data-note-leading'), '1.5');
    assert.equal(await formatted.getAttribute('data-note-spacing'), 'wide');
    assert.equal(await page.getByRole('button', { name: 'Simpan', exact: true }).count(), 0);
    await page.getByText('Tersimpan otomatis.', { exact: true }).waitFor();
    const stored = db.prepare("SELECT body FROM workroom_entries WHERE title = ?").get('Catatan lama').body;
    assert.match(stored, /^workroom-blocks-v1:/);
    await page.getByRole('button', { name: /Catatan lama/ }).click();
    assert.match(await formatted.textContent(), /disunting/);

    await page.goForward();
    await page.waitForSelector('#workspace');
    await page.locator('.workroom-nav > a[aria-label="Catatan"]').click();
    await page.getByRole('button', { name: /Catatan lama/ }).click();
    const checkTitleControls = () => page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const title = document.querySelector('#edit-title');
      const button = document.querySelector('.note-title-row [data-note-fullscreen]');
      const short = title.getBoundingClientRect();
      const icon = button.getBoundingClientRect();
      const radius = getComputedStyle(title).borderRadius;
      const titleField = title.parentElement;
      const original = titleField.dataset.title;
      titleField.dataset.title = 'Judul catatan yang panjang '.repeat(10);
      const long = title.getBoundingClientRect();
      const longIcon = button.getBoundingClientRect();
      titleField.dataset.title = original;
      return {
        sameHeight: Math.abs(short.height - icon.height) <= 1,
        sameTop: Math.abs(short.top - icon.top) <= 1,
        rounded: parseFloat(radius) > 0 && radius === getComputedStyle(button).borderRadius,
        wraps: long.height > short.height && long.right <= longIcon.left,
      };
    });
    const expectedTitleControls = { sameHeight: true, sameTop: true, rounded: true, wraps: true };
    assert.deepEqual(await checkTitleControls(), expectedTitleControls);
    const desktopViewport = page.viewportSize();
    await page.setViewportSize({ width: 360, height: 800 });
    assert.deepEqual(await checkTitleControls(), expectedTitleControls);
    await page.setViewportSize(desktopViewport);
    const sidePanels = await page.evaluate(() => {
      const editor = document.querySelector('#edit-body');
      return [...document.querySelectorAll('.note-categories, .note-index')].map(panel => {
        const spacer = document.createElement('div');
        spacer.style.height = '1400px';
        panel.append(spacer);
        const pageScroll = window.scrollY;
        const editorScroll = editor.scrollTop;
        panel.scrollTop = 160;
        const result = panel.scrollTop === 160 && window.scrollY === pageScroll && editor.scrollTop === editorScroll;
        panel.scrollTop = 0;
        spacer.remove();
        return result;
      });
    });
    assert.deepEqual(sidePanels, [true, true]);
    const noteViewport = await page.evaluate(() => {
      const body = document.querySelector('#edit-body');
      const title = document.querySelector('#edit-title');
      const button = document.querySelector('.note-title-row [data-note-fullscreen]');
      const content = body.querySelector('.tiptap');
      content.style.minHeight = '1200px';
      const pageScroll = window.scrollY;
      body.scrollTop = 160;
      const result = {
        bodyScrolled: body.scrollTop === 160,
        pageStayed: window.scrollY === pageScroll,
        controlsSeparated: title.getBoundingClientRect().right <= button.getBoundingClientRect().left,
      };
      body.scrollTop = 0;
      content.style.removeProperty('min-height');
      return result;
    });
    assert.deepEqual(noteViewport, { bodyScrolled: true, pageStayed: true, controlsSeparated: true });
    await page.getByRole('button', { name: 'Layar penuh', exact: true }).click();
    await page.locator('.note-split-menu summary').click();
    await page.getByRole('button', { name: 'Catatan sekarang', exact: true }).click();
    const right = page.locator('#note-split-body .tiptap');
    assert.equal(await right.getAttribute('contenteditable'), 'false');
    await page.locator('#note-mode-right').click();
    assert.equal(await right.getAttribute('contenteditable'), 'true');
    await page.locator('#note-mode-left').click();
    assert.equal(await editor.getAttribute('contenteditable'), 'false');
    await right.locator('p').first().click();
    await page.keyboard.press('End');
    await page.keyboard.type(' dari kanan');
    await editor.getByText(/dari kanan/).waitFor();
    await page.getByText('Tersimpan otomatis.', { exact: true }).waitFor();
    const scrollState = await page.evaluate(() => {
      const view = document.querySelector('#view');
      const left = document.querySelector('#edit-body');
      const right = document.querySelector('#note-split-body');
      for (const pane of [left, right]) pane.querySelector('.tiptap').style.minHeight = '1200px';
      left.scrollTop = 160;
      const leftOnly = [left.scrollTop, right.scrollTop, view.scrollTop];
      right.scrollTop = 240;
      return [leftOnly, [left.scrollTop, right.scrollTop, view.scrollTop]];
    });
    assert.deepEqual(scrollState, [[160, 0, 0], [160, 240, 0]]);
    await page.getByRole('button', { name: 'Keluar layar penuh', exact: true }).click();
    assert.equal(await editor.getAttribute('contenteditable'), 'true');

    await page.locator('.workroom-nav > a[aria-label="Review"]').click();
    await page.waitForSelector('.workroom-review h1');
    assert.equal(await page.evaluate(()=>window.testDocument), true);
    for (const [label, panel] of [
      ['Ringkasan', 'home'], ['Tugas', 'task'],
      ['Goals', 'goal'], ['Pengaturan', 'settings'],
    ]) {
      await page.locator(`.workroom-nav > a[aria-label="${label}"]`).click();
      await page.locator(`main[data-workroom-panel="${panel}"]`).waitFor();
      assert.equal(await page.evaluate(() => window.testDocument), true);
    }
    async function initialCalendar(day, full = false) {
      const params = new URLSearchParams({ view: 'overview', day });
      if (full) params.set('calendar', 'full');
      const response = await worker.fetch(new Request(origin + '/workroom/?' + params, { headers: attachmentHeaders }), env);
      assert.equal(response.status, 200);
      return page.evaluate(html => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const dates = [...doc.querySelectorAll('.calendar-week [data-calendar-date]')];
        return {
          week: dates.map(link => link.dataset.calendarDate),
          marked: dates.filter(link => link.classList.contains('marked')).map(link => link.dataset.calendarDate),
          selected: dates.find(link => link.classList.contains('selected'))?.dataset.calendarDate,
          current: dates.find(link => link.getAttribute('aria-current') === 'date')?.dataset.calendarDate,
          count: doc.querySelector('[data-mobile-due-count]')?.textContent,
          fallbackDay: doc.querySelector('.calendar-month-switch [name="day"]')?.value,
          full: doc.querySelector('#agenda').hasAttribute('data-calendar-full'),
        };
      }, await response.text());
    }

    db.exec('SAVEPOINT initial_calendar_fixture');
    try {
      db.exec("DELETE FROM workroom_entries WHERE kind = 'task'");
      const empty = await initialCalendar(today);
      assert.equal(empty.week.length, 7);
      assert.equal(empty.current, today);
      assert.equal(empty.selected, today);
      assert.equal(empty.count, 'Tidak ada tugas terbuka');
      assert.deepEqual(empty.marked, []);
      const insert = db.prepare("INSERT INTO workroom_entries (kind, title, body, status, due, priority) VALUES ('task', ?, '', ?, ?, 'normal')");
      const yesterday = new Date(Date.parse(today + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);
      insert.run('Tugas selesai dummy', 'done', today);
      assert.equal((await initialCalendar(today)).count, 'Tidak ada tugas terbuka');
      insert.run('Tugas lewat tenggat dummy', 'doing', yesterday);
      insert.run('Tugas hari ini dummy', 'doing', today);
      insert.run('Tugas besok dummy', 'doing', tomorrow);
      assert.equal((await initialCalendar(today)).count, '2 tugas terbuka');
      const next = await initialCalendar(tomorrow);
      assert.equal(next.selected, tomorrow);
      assert.equal(next.count, '1 tugas terbuka');
      assert.ok(next.marked.includes(tomorrow));
      assert.equal(next.fallbackDay, tomorrow);
      const yearBoundary = await initialCalendar('2026-01-01');
      assert.deepEqual(yearBoundary.week, ['2025-12-28', '2025-12-29', '2025-12-30', '2025-12-31',
        '2026-01-01', '2026-01-02', '2026-01-03']);
      const full = await initialCalendar(tomorrow, true);
      assert.equal(full.full, true);
      assert.equal(full.week.length, 0);
    } finally {
      db.exec('ROLLBACK TO initial_calendar_fixture; RELEASE initial_calendar_fixture');
    }
    console.log('PASS server-rendered Workroom calendar and task count with empty and seeded fixtures');

    await page.setViewportSize({ width: 360, height: 800 });
    db.prepare("INSERT INTO workroom_entries (kind, title, body, status, due, priority) VALUES ('task', 'Tugas Ringkasan', '', 'doing', ?, 'high')").run(today);
    db.prepare("INSERT INTO workroom_entries (kind, title, body, status, due, priority, note_updated) VALUES ('note', 'Catatan disunting terakhir', '', 'active', '', 'normal', ?)").run(Date.now() + 1000);
    for (let index = 0; index < 3; index++) {
      db.prepare("INSERT INTO workroom_entries (kind, title, body, status, due, priority) VALUES ('note', ?, '', 'active', '', 'normal')").run('Catatan tanpa tanggal ' + index);
    }
    await page.getByRole('link', { name: 'Ringkasan', exact: true }).first().click();
    const dashboard = page.locator('.overview-shell');
    await dashboard.getByRole('heading', { name: 'Ringkasan', exact: true }).waitFor();
    await dashboard.getByRole('form', { name: 'Catat cepat' }).waitFor();
    assert.equal(await dashboard.locator('.recent-notes li strong').first().textContent(), 'Catatan disunting terakhir');
    const edited = db.prepare("SELECT id, note_updated FROM workroom_entries WHERE title = ?")
      .get('Catatan disunting terakhir');
    const saveNote = body => worker.fetch(new Request(origin + '/workroom/notes/?notes-data=', {
      method: 'POST',
      headers: { Origin: origin, 'Cf-Access-Jwt-Assertion': token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save', id: edited.id, title: 'Catatan disunting terakhir',
        body, category: 'none', baseUpdated: edited.note_updated }),
    }), env);
    assert.equal((await saveNote('Isi dari tab pertama')).status, 200);
    assert.equal((await saveNote('Isi dari tab kedua')).status, 409);
    assert.equal(db.prepare('SELECT body FROM workroom_entries WHERE id = ?').get(edited.id).body,
      'Isi dari tab pertama');
    await dashboard.getByRole('link', { name: 'Kuliah hari ini' }).waitFor();
    await dashboard.getByRole('link', { name: 'Kuliah besok' }).waitFor();
    const agendaLink = dashboard.getByRole('link', { name: 'Lihat agenda', exact: true });
    const agendaBox = await agendaLink.boundingBox();
    assert.ok(agendaBox.height >= 44 && agendaBox.y + agendaBox.height <= 800);
    assert.equal(await agendaLink.getAttribute('href'), '#agenda');
    const calendar = dashboard.locator('.overview-calendar');
    const schedule = dashboard.locator('.workroom-study-schedule');
    const exams = dashboard.locator('.overview-exams');
    const tasks = dashboard.locator('.overview-tasks');
    const week = calendar.getByRole('group', { name: 'Kalender mingguan' });
    const month = calendar.getByRole('region', { name: 'Kalender bulanan' });
    await week.waitFor();
    assert.equal(await week.getByRole('link').count(), 7);
    const weekDate = await week.getByRole('link').first().boundingBox();
    assert.ok(weekDate.width >= 44 && weekDate.height >= 44);
    assert.ok(await month.isHidden());
    const mobileTaskJump = dashboard.locator('.overview-mobile-tasks');
    assert.ok((await mobileTaskJump.boundingBox()).y < 740);
    await calendar.getByRole('button', { name: 'Lihat bulan' }).click();
    await month.waitFor();
    await calendar.getByRole('button', { name: 'Lihat minggu' }).click();
    assert.ok(await month.isHidden());
    const [phoneCalendar, phoneSchedule, phoneExams, phoneTasks] = await Promise.all(
      [calendar, schedule, exams, tasks].map(panel => panel.boundingBox()));
    assert.ok(phoneCalendar.y < phoneSchedule.y && phoneSchedule.y < phoneExams.y && phoneExams.y < phoneTasks.y);
    await page.setViewportSize({ width: 1280, height: 800 });
    await month.waitFor();
    assert.ok(await week.isHidden());
    const [desktopCalendar, desktopSchedule, desktopExams, desktopTasks] = await Promise.all(
      [calendar, schedule, exams, tasks].map(panel => panel.boundingBox()));
    assert.equal(desktopCalendar.y, desktopSchedule.y);
    assert.ok(desktopCalendar.x > desktopSchedule.x);
    assert.equal(desktopSchedule.x, desktopExams.x);
    assert.equal(desktopSchedule.x, desktopTasks.x);
    assert.ok(desktopSchedule.y < desktopExams.y && desktopExams.y < desktopTasks.y);
    await page.setViewportSize({ width: 360, height: 800 });
    assert.ok((await dashboard.locator('.workroom-study-heading a').boundingBox()).height >= 44);
    const emptyTasksLink = dashboard.getByRole('link', { name: 'Lihat semua tugas', exact: true });
    assert.ok(await emptyTasksLink.isHidden());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    assert.equal(await page.evaluate(() => window.testDocument), true);
    const count = dashboard.locator('[data-overview-open-count]');
    const before = Number(await count.textContent());
    const overviewPriority = dashboard.locator('.due-list .task-badge-priority').first();
    assert.equal(await overviewPriority.evaluate(badge => getComputedStyle(badge).color), 'rgb(255, 255, 255)');
    const overviewCheckbox = dashboard.getByRole('checkbox', { name: 'Tandai selesai: Tugas Ringkasan' });
    const pixel = overviewCheckbox.locator('.task-pixel-checkbox');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const layout = await overviewCheckbox.evaluate(button => {
      const face = button.querySelector('.task-pixel-checkbox');
      const a = button.getBoundingClientRect();
      const b = face.getBoundingClientRect();
      const root = document.documentElement;
      const original = root.getAttribute('data-workroom-theme');
      const colors = ['graphite', 'midnight', 'blue', 'light'].map(theme => {
        root.setAttribute('data-workroom-theme', theme);
        return getComputedStyle(face).borderTopColor;
      });
      if (original === null) root.removeAttribute('data-workroom-theme');
      else root.setAttribute('data-workroom-theme', original);
      return {
        centered: Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2) < .5 &&
          Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < .5,
        outlined: colors.every(color => color !== "rgba(0, 0, 0, 0)"),
        empty: getComputedStyle(face).backgroundColor === "rgba(0, 0, 0, 0)",
        width: a.width, height: a.height, faceSize: b.width,
      };
    });
    assert.deepEqual(layout, { centered: true, outlined: true, empty: true, width: 44, height: 44, faceSize: 16 });
    assert.equal(await pixel.evaluate(element => getComputedStyle(element).transitionDuration), '0s');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    assert.match(await pixel.locator('.task-pixel-checkmark').evaluate(element => getComputedStyle(element).transform), /^matrix\(0,/);
    await overviewCheckbox.press('Space');
    await dashboard.getByText('Tugas selesai.', { exact: true }).waitFor();
    assert.equal(Number(await count.textContent()), before - 1);
    const completedLabel = 'Buka kembali: Tugas Ringkasan';
    await dashboard.getByRole('checkbox', { name: completedLabel }).waitFor();
    await page.waitForFunction(() => {
      const completed = document.querySelector('.due-list [role="checkbox"][aria-checked="true"] .task-pixel-checkmark');
      return completed && getComputedStyle(completed).transform === 'matrix(1, 0, 0, 1, 0, 0)';
    });
    const completedTask = dashboard.getByRole('link', { name: 'Tugas Ringkasan', exact: true });
    assert.equal(await completedTask.evaluate(element => getComputedStyle(element).textDecorationLine), 'line-through');
    assert.equal(await page.locator('.workroom-nav a[aria-label="Hari Ini"]').count(), 0);
    for (const path of ['/workroom/', '/workroom/today/']) {
      const initial = await worker.fetch(new Request(origin + path, { headers: { 'Cf-Access-Jwt-Assertion': token } }), env);
      assert.equal(initial.status, 302);
      assert.equal(initial.headers.get('Location'), origin + '/workroom/?view=overview');
    }
    await page.getByRole('link', { name: 'Tugas', exact: true }).first().click();
    const dailyTask = page.locator('.daily-task-card').filter({ hasText: 'Tugas Ringkasan' });
    const misalignment = await dailyTask.evaluate(card => {
      const center = element => {
        const box = element.getBoundingClientRect();
        return box.top + box.height / 2;
      };
      const title = new Range();
      title.selectNodeContents(card.querySelector('.daily-task-title'));
      const line = title.getClientRects()[0];
      return [
        Math.abs(center(card.querySelector('.task-checkbox')) - line.top - line.height / 2),
        Math.abs(center(card.querySelector('summary')) - center(card.querySelector('.daily-task-add'))),
      ];
    });
    assert.ok(misalignment.every(offset => offset < 1.5), 'Task controls should align: ' + misalignment);
    await dailyTask.getByRole('checkbox', { name: completedLabel }).click();
    await dailyTask.getByText('Dikerjakan', { exact: true }).waitFor();
    assert.equal(db.prepare("SELECT status FROM workroom_entries WHERE title = 'Tugas Ringkasan'").get().status, 'doing');
    await page.getByRole('link', { name: 'Ringkasan', exact: true }).first().click();
    await dashboard.getByRole('checkbox', { name: 'Tandai selesai: Tugas Ringkasan' }).click();
    await dashboard.getByText('Tugas selesai.', { exact: true }).waitFor();
    await page.reload();
    assert.equal(await dashboard.getByRole('checkbox', { name: completedLabel }).getAttribute('aria-checked'), 'true');
    await dashboard.getByRole('checkbox', { name: completedLabel }).click();
    await dashboard.getByText('Tugas dibuka kembali.', { exact: true }).waitFor();
    assert.equal(Number(await count.textContent()), before);
    await page.setViewportSize({ width: 1280, height: 800 });
    const project = db.prepare("INSERT INTO workroom_entries (kind, title, body, status, due, priority) VALUES ('project', 'Tugas Akhir', '', 'active', '', 'normal')").run().lastInsertRowid;
    db.prepare("INSERT INTO workroom_entries (kind, title, body, status, due, priority, project_id) VALUES ('task', 'Baca jurnal', '', 'active', '2027-09-30', 'high', ?), ('task', 'Buat kerangka', '', 'done', '', 'normal', ?)").run(project, project);
    const legacyTask = db.prepare("SELECT id FROM workroom_entries WHERE title = 'Baca jurnal'").get().id;
    db.prepare('INSERT INTO workroom_task_pdfs (task_id, name, bytes, media_type) VALUES (?, ?, ?, ?)')
      .run(legacyTask, 'Lampiran lama.txt', Buffer.from('Isi lama'), 'application/octet-stream');
    const legacyResponse = await worker.fetch(new Request(origin + '/workroom/tasks/?pdf=' + legacyTask + '&download', { headers: attachmentHeaders }), env);
    assert.equal(await legacyResponse.text(), 'Isi lama');
    await page.locator('.workroom-nav > a[aria-label="Tugas"]').click();
    db.prepare("UPDATE workroom_entries SET body = ? WHERE title = 'Baca jurnal'").run('# Referensi lama');
    await page.getByRole('link', { name: 'Baca jurnal' }).click();
    await page.locator('.workspace-editor').locator('select[name=status]').waitFor();
    await page.locator('[data-task-list-back]').click();
    await page.getByRole('link', { name: 'Baca jurnal' }).waitFor();
    await page.getByRole('link', { name: 'Baca jurnal' }).click();
    await page.locator('[data-task-proof-link]').waitFor();
    const priorityColors = await page.evaluate(() => {
      const root = document.documentElement;
      const original = root.getAttribute('data-workroom-theme');
      const badge = document.querySelector('.task-badge-priority');
      const select = document.querySelector('#task-editor-form [name="priority"]');
      const colors = ['graphite', 'midnight', 'blue', 'light'].map(theme => {
        root.setAttribute('data-workroom-theme', theme);
        return [badge, select].map(element => {
          const style = getComputedStyle(element);
          return [style.backgroundColor, style.color];
        });
      });
      if (original === null) root.removeAttribute('data-workroom-theme');
      else root.setAttribute('data-workroom-theme', original);
      return colors;
    });
    for (const pair of priorityColors) assert.deepEqual(pair, Array(2).fill(['rgb(167, 29, 50)', 'rgb(255, 255, 255)']));
    const pdfSection = page.getByRole('region', { name: 'Bukti tugas' });
    await pdfSection.getByRole('link', { name: 'Unduh: Lampiran lama.txt' }).waitFor();
    const pdfInput = pdfSection.getByLabel(/Pilih file/);
    await pdfInput.setInputFiles({ name: 'rusak.pdf', mimeType: 'application/pdf', buffer: Buffer.from('bukan PDF') });
    await pdfSection.getByText(/File gagal diunggah/).waitFor();
    await pdfSection.getByRole('button', { name: 'Tutup pesan untuk rusak.pdf' }).click();
    const dropTransfer = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['Isi hasil drop'], 'Catatan drop.txt', { type: 'text/plain' }));
      transfer.items.add(new File(['format contoh'], 'Program.exe', { type: 'application/octet-stream' }));
      return transfer;
    });
    const dropZone = pdfSection.locator('.task-pdf-picker');
    await dropZone.dispatchEvent('dragover', { dataTransfer: dropTransfer });
    assert.notEqual(await dropZone.getAttribute('data-drag-over'), null);
    let releaseDrop;
    const pendingDrop = new Promise(resolve => { releaseDrop = resolve; });
    await page.route(url => url.searchParams.get('name') === 'Catatan drop.txt', async route => {
      await pendingDrop;
      await route.fallback();
    }, { times: 1 });
    try {
      await dropZone.dispatchEvent('drop', { dataTransfer: dropTransfer });
      await pdfSection.getByRole('progressbar', { name: 'Unggah Catatan drop.txt' }).waitFor();
    } finally {
      releaseDrop();
    }
    await dropTransfer.dispose();
    await pdfSection.getByRole('link', { name: 'Unduh: Catatan drop.txt' }).waitFor();
    await pdfSection.getByRole('alert').filter({ hasText: 'Format file belum didukung.' }).waitFor();
    assert.equal(await dropZone.getAttribute('data-drag-over'), null);
    await pdfSection.getByRole('button', { name: 'Tutup pesan untuk Program.exe' }).click();
    const droppedFile = pdfSection.getByRole('listitem').filter({ hasText: 'Catatan drop.txt' });
    assert.match(await droppedFile.textContent(), /14 B/);
    await droppedFile.getByLabel('Hapus Catatan drop.txt').click();
    await droppedFile.getByRole('button', { name: 'Konfirmasi hapus lampiran' }).click();
    await droppedFile.waitFor({ state: 'detached' });

    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] >>',
    ];
    let pdfDocument = '%PDF-1.4\n' + '% padding for the upload test\n'.repeat(75000);
    const offsets = objects.map((object, index) => {
      const offset = pdfDocument.length;
      pdfDocument += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
      return offset;
    });
    const xref = pdfDocument.length;
    pdfDocument += 'xref\n0 4\n0000000000 65535 f \n' +
      offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('') +
      'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    await pdfInput.setInputFiles({ name: 'Bukti.pdf', mimeType: 'application/pdf', buffer: Buffer.from(pdfDocument) });
    const pdfDialog = pdfSection.getByRole('dialog', { name: 'Bukti.pdf' });
    await pdfDialog.waitFor();
    const previewUrl = await pdfDialog.getByRole('link', { name: 'Buka PDF di tab baru' }).getAttribute('href');
    assert.equal(await pdfDialog.locator('iframe').getAttribute('src'), previewUrl);
    const preview = await worker.fetch(new Request(previewUrl, { headers: { 'Cf-Access-Jwt-Assertion': token } }), env);
    assert.equal(preview.headers.get('Content-Type'), 'application/pdf');
    assert.equal(await preview.text(), pdfDocument);
    assert.match(await pdfSection.getByRole('listitem').filter({ hasText: 'Bukti.pdf' }).locator('[data-attachment-uploaded]').textContent(), /Diunggah .*\d{2}[.:]\d{2} WITA/);
    assert.equal((await worker.fetch(new Request(previewUrl), env)).status, 403);
    const closePdf = pdfDialog.getByRole('button', { name: 'Tutup' });
    assert.equal((await closePdf.textContent()).trim(), '');
    assert.equal(await closePdf.locator('svg').count(), 1);
    const [closeBox, titleBox] = await Promise.all([closePdf.boundingBox(), pdfDialog.getByRole('heading').boundingBox()]);
    assert.ok(closeBox.x >= titleBox.x + titleBox.width);
    await closePdf.click();
    await page.reload();
    await pdfSection.getByRole('button', { name: /Lihat PDF/ }).click();
    await pdfDialog.getByRole('button', { name: 'Tutup' }).click();
    db.prepare("UPDATE workroom_entries SET status = 'doing' WHERE title = 'Baca jurnal'").run();
    const autosave = page.waitForResponse(response => response.request().method() === 'POST' && response.request().postData()?.includes('autosave=1'));
    await page.locator('.workspace-editor').getByLabel('Area', { exact: true }).fill('Akademik');
    const savedTask = await autosave;
    assert.equal(savedTask.status(), 200, (await savedTask.text()).slice(0, 400));
    assert.equal((await savedTask.json()).status, 'doing');
    assert.equal(db.prepare("SELECT status FROM workroom_entries WHERE title = 'Baca jurnal'").get().status, 'doing');
    assert.equal(await page.locator('.workspace-editor').getByRole('button', { name: 'Simpan perubahan' }).count(), 0);
    await page.locator('.workspace-editor').getByText('Tersimpan otomatis.', { exact: true }).waitFor();
    const taskBody = page.locator('.workspace-editor').getByRole('textbox', { name: 'Detail tugas' });
    const detailSummary = page.locator('.task-detail-disclosure > summary');
    await taskBody.waitFor();
    assert.ok(await taskBody.evaluate(editor => {
      const scroller = editor.closest('.note-rendered');
      const spacer = document.createElement('div');
      spacer.style.height = '100vh';
      scroller.append(spacer);
      scroller.scrollTop = scroller.scrollHeight;
      const scrollsInside = scroller.scrollTop > 0 && scroller.scrollHeight > scroller.clientHeight;
      spacer.remove();
      return scrollsInside;
    }));
    const taskViewport = page.viewportSize();
    const taskPanel = page.locator('.workspace-editor');
    const format = taskPanel.getByRole('group', { name: 'Format detail tugas' });
    assert.equal(await format.locator('.note-icon-field').count(), 6);
    for (const width of [1280, 360]) {
      await page.setViewportSize({ width, height: 800 });
      const { beside, below } = await taskPanel.evaluate(panel => {
        const fields = panel.querySelector('#task-editor-form').getBoundingClientRect();
        const proof = panel.querySelector('.task-pdf').getBoundingClientRect();
        const gap = parseFloat(getComputedStyle(panel).rowGap);
        return {
          beside: proof.left >= fields.right && Math.abs(proof.top - fields.top) < 1,
          below: Math.abs(proof.top - fields.bottom - gap) < 2,
        };
      });
      assert.equal(width === 1280 ? beside : below, true, 'Task cards at ' + width + 'px');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const fileCard = pdfSection.getByRole('listitem').filter({ hasText: 'Bukti.pdf' });
      const previewButton = fileCard.getByRole('button', { name: 'Lihat PDF: Bukti.pdf' });
      assert.equal(await previewButton.locator('svg').count(), 1);
      await previewButton.click();
      await pdfDialog.getByRole('button', { name: 'Tutup' }).click();
      const remove = pdfSection.getByLabel('Hapus Lampiran lama.txt', { exact: true });
      await remove.click();
      const confirm = pdfSection.getByRole('button', { name: 'Konfirmasi hapus lampiran' });
      await confirm.waitFor();
      if (width === 1280) await remove.click();
      else {
        await confirm.click();
        await pdfSection.getByText('Lampiran dihapus.', { exact: true }).waitFor();
        assert.ok(await previewButton.isVisible());
      }
    }
    await page.setViewportSize(taskViewport);
    await detailSummary.click();
    await taskBody.waitFor({ state: 'hidden' });
    await detailSummary.click();
    await taskBody.waitFor();
    const deleteControl = page.locator('.workspace-editor > .task-delete');
    assert.equal(await deleteControl.locator('summary').getAttribute('aria-label'), 'Hapus tugas');
    assert.equal(await deleteControl.locator('button').evaluate(button => button.form.getAttribute('id')), 'task-editor-form');
    await taskBody.getByRole('heading', { name: 'Referensi lama' }).waitFor();
    await taskBody.getByRole('heading', { name: 'Referensi lama' }).click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.workspace-editor textarea[name="body"]').isVisible(), false);
    await page.locator('.workspace-editor').getByRole('button', { name: 'Tebal' }).click();
    await page.keyboard.type('Detail berformat');
    await taskBody.locator('strong').filter({ hasText: 'Detail berformat' }).waitFor();
    await pasteScreenshot(taskBody);
    await page.locator('.workspace-editor [data-task-detail-input] img').waitFor();
    assert.equal(await page.getByRole('dialog', { name: 'Siapkan gambar' }).count(), 0);
    assert.doesNotMatch(await taskBody.textContent(), /〔Gambar 1〕|workroom\/images/);
    const taskImageSave = page.waitForResponse(response => response.request().method() === 'POST' &&
      response.request().postData()?.includes('layout%3Dinline'));
    assert.equal((await taskImageSave).status(), 200);
    assert.match(db.prepare("SELECT body FROM workroom_entries WHERE title = 'Baca jurnal'").get().body, /#layout=inline/);
    const uploadedTaskImage = page.locator('.workspace-editor [data-task-detail-input] img');
    await uploadedTaskImage.click();
    await imageFrame.waitFor();
    const editedTaskImageSave = page.waitForResponse(response => response.request().method() === 'POST' &&
      response.request().postData()?.includes('%26x%3D30'));
    await dragImageControl(imageFrame, 30, 0);
    assert.equal((await editedTaskImageSave).status(), 200);
    const updatedTaskBody = db.prepare("SELECT body FROM workroom_entries WHERE title = 'Baca jurnal'").get().body;
    assert.match(updatedTaskBody, /#layout=inline.*&x=30/);
    assert.equal(updatedTaskBody.match(/"type":"image"/g).length, 1);
    assert.equal(db.prepare("SELECT task_area FROM workroom_entries WHERE title = 'Baca jurnal'").get().task_area, 'Akademik');
    await page.getByLabel('Filter area', { exact: true }).selectOption('Akademik');
    await page.getByRole('button', { name: 'Filter area', exact: true }).click();
    await page.waitForURL('**/*area=Akademik*');
    await page.getByRole('link', { name: 'Baca jurnal' }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'Buat kerangka' }).count(), 0);
    await page.evaluate(() => { window.testDocument = true; });
    await page.getByRole('navigation', { name: 'Kelola tugas' }).getByRole('link', { name: 'Proyek' }).click();
    await page.locator('main[data-workroom-panel="project"]').waitFor();
    assert.equal(await page.locator('.workroom-nav-menu a[aria-label="Proyek"]').getAttribute('aria-current'), 'page');
    await page.locator('.project-card').getByText('1 dari 2 tugas selesai', { exact: true }).waitFor();
    await page.getByRole('link', { name: 'Baca jurnal' }).waitFor();
    await page.locator('.workroom-nav > a[aria-label="Pengaturan"]').click();
    await page.getByRole('radio', { name: 'Grafit' }).waitFor();
    assert.equal(await page.getByRole('radio', { name: 'Grafit' }).isChecked(), true);
    await page.getByRole('radio', { name: 'Midnight' }).check();
    assert.equal(await page.locator('html').getAttribute('data-workroom-theme'), 'midnight');
    await page.getByRole('radio', { name: 'Terang' }).check();
    assert.equal(await page.locator('html').getAttribute('data-workroom-theme'), 'light');

    await page.setViewportSize({ width: 360, height: 800 });
    await page.locator('.workroom-nav > a[aria-label="Catatan"]').click();
    const privateLink = page.locator('.notes-head').getByRole('link', { name: 'Catatan Rahasia' });
    await privateLink.waitFor();
    await privateLink.locator('span').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#edit-body .tiptap').count(), 0);
    assert.ok((await privateLink.boundingBox()).width >= 44);
    await privateLink.click();
    await page.getByLabel('Sandi Catatan Rahasia').waitFor();
    assert.equal(await page.evaluate(() => window.testDocument), true);
    const moreControl = page.getByLabel('Lainnya', { exact: true });
    await moreControl.press('Enter');
    const mobileMenu = page.locator('.workroom-nav-menu');
    await mobileMenu.waitFor();
    assert.equal(await mobileMenu.evaluate(element => getComputedStyle(element).animationName), 'workroom-sidebar-enter');
    await mobileMenu.getByRole('link', { name: 'Pengaturan' }).focus();
    await page.keyboard.press('Escape');
    await mobileMenu.waitFor({ state: 'hidden' });
    assert.equal(await moreControl.evaluate(element => element === document.activeElement), true);
    await moreControl.click();
    await mobileMenu.getByRole('link', { name: 'Pengaturan' }).click();
    await page.getByRole('radio', { name: 'Terang' }).waitFor();
    assert.equal(await page.getByRole('radio', { name: 'Terang' }).isChecked(), true);
    assert.equal(await page.evaluate(() => window.testDocument), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    await page.getByRole('radio', { name: 'Mona Sans' }).check();
    assert.match(await page.locator('main h1').evaluate(element => getComputedStyle(element).fontFamily), /Mona Sans/);
    assert.match(await page.locator('.workroom-header .workroom-wordmark').evaluate(element => getComputedStyle(element).fontFamily), /Mona Sans/);
    await page.getByRole('radio', { name: 'Plus Jakarta Sans' }).check();
    await page.reload();
    await page.getByRole('radio', { name: 'Terang' }).waitFor();
    assert.equal(await page.getByRole('radio', { name: 'Terang' }).isChecked(), true);
    assert.equal(await page.locator('html').getAttribute('data-workroom-theme'), 'light');
    assert.equal(await page.getByRole('radio', { name: 'Plus Jakarta Sans' }).isChecked(), true);
    await page.evaluate(() => document.fonts.load('400 16px "Plus Jakarta Sans"'));
    assert.match(await page.locator('main h1').evaluate(element => getComputedStyle(element).fontFamily), /Plus Jakarta Sans/);
    assert.match(await page.locator('.workroom-nav .workroom-wordmark').evaluate(element => getComputedStyle(element).fontFamily), /Plus Jakarta Sans/);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const editedUrl = 'https://drive.google.com/drive/folders/another-folder?hl=ID';
    const overview = origin + '/workroom/?view=overview';
    const drivePageUrl = origin + '/workroom/drive/';
    const unauthenticated = await worker.fetch(new Request(drivePageUrl), env);
    assert.equal(unauthenticated.status, 403);
    assert.doesNotMatch(await unauthenticated.text(), /pintasan-drive/);

    await page.setViewportSize({ width: 1280, height: 900 });
    const desktopDrive = page.locator('.workroom-nav > a[aria-label="Pintasan Link"]');
    assert.match(await desktopDrive.locator('use').getAttribute('href'), /^\/workroom-tabler\.[a-f0-9]{12}\.svg#link$/);
    await desktopDrive.click();
    await page.waitForURL(drivePageUrl);
    await page.getByRole('heading', { name: 'Pintasan Link', exact: true }).waitFor();
    assert.equal(await page.locator('main').evaluate(element => getComputedStyle(element).animationName), 'none');
    for (const name of ['Proyek', 'Akademik', 'TBM-Cs', 'Tugas Akhir', 'Lainnya']) {
      await page.getByRole('region', { name, exact: true }).waitFor();
    }
    const legacy = page.getByRole('region', { name: 'Lainnya', exact: true });
    await legacy.getByRole('link', { name: /Pintasan lama/ }).waitFor();
    const index = page.getByRole('navigation', { name: 'Kategori pintasan' });
    await index.getByRole('link', { name: /Tugas Akhir/ }).click();
    await page.waitForURL(drivePageUrl + '#drive-tugas-akhir');
    await page.getByText('Tambah pintasan', { exact: true }).click();
    const add = page.locator('.workroom-drive-toolbar');
    const addForm = add.locator('form[action$="drive=save"]');
    assert.equal(await addForm.evaluate(form => getComputedStyle(form).animationName), 'none');
    await addForm.getByLabel('Nama pintasan').fill('Folder Drive');
    await addForm.getByLabel('URL tautan').fill(folderUrl + '&test=1');
    await addForm.getByLabel('Kategori').selectOption('proyek');
    await addForm.getByRole('button', { name: 'Simpan pintasan' }).click();
    await add.getByRole('status').filter({ hasText: 'Pintasan tersimpan.' }).waitFor();

    const checkShortcut = async (link, title, href) => {
      await link.waitFor();
      assert.equal(await link.getAttribute('aria-label'), title + ' (dibuka di tab baru)');
      assert.equal(await link.getAttribute('href'), href);
      assert.equal(await link.getAttribute('target'), '_blank');
      assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
    };
    const driveProject = page.getByRole('region', { name: 'Proyek', exact: true });
    const projectLink = driveProject.getByRole('link', { name: /Folder Drive/ });
    await checkShortcut(projectLink, 'Folder Drive', folderUrl + '&test=1');
    await page.context().route(folderUrl + '&test=1', route => route.fulfill({ body: 'Drive fixture' }));
    const popupReady = page.waitForEvent('popup');
    await projectLink.click();
    const popup = await popupReady;
    await popup.waitForURL(folderUrl + '&test=1');
    assert.equal(await popup.evaluate(() => window.opener), null);
    await popup.close();

    await page.goto(overview);
    const card = page.locator('#pintasan-drive');
    await checkShortcut(card.getByRole('link', { name: /Folder Drive/ }), 'Folder Drive', folderUrl + '&test=1');
    await card.getByLabel('Edit pintasan Folder Drive').click();
    const edit = card.locator('details[open] form[action$="drive=save"]');
    await edit.getByLabel('Nama pintasan').fill('Folder Kerja');
    await edit.getByLabel('URL tautan').fill(editedUrl);
    await edit.getByLabel('Kategori').selectOption('akademik');
    await edit.getByRole('button', { name: 'Simpan pintasan' }).click();
    await checkShortcut(card.getByRole('link', { name: /Folder Kerja/ }), 'Folder Kerja', editedUrl);
    assert.equal(db.prepare('SELECT COUNT(*) AS total FROM workroom_drive_shortcuts').get().total, 2);

    await page.setViewportSize({ width: 360, height: 800 });
    assert.equal(await desktopDrive.isVisible(), false);
    await page.getByLabel('Lainnya', { exact: true }).click();
    await page.locator('.workroom-nav-menu').getByRole('link', { name: 'Pintasan Link' }).click();
    await page.waitForURL(drivePageUrl);
    const academic = page.getByRole('region', { name: 'Akademik', exact: true });
    await checkShortcut(academic.getByRole('link', { name: /Folder Kerja/ }), 'Folder Kerja', editedUrl);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await academic.getByLabel('Edit pintasan Folder Kerja').click();
    assert.equal(await academic.locator('form[action$="drive=save"]').evaluate(form => getComputedStyle(form).animationName), 'workroom-drive-reveal');
    await page.getByText('Tambah kategori', { exact: true }).first().click();
    const addCategory = page.locator('form[action$="drive=category-add"]');
    await addCategory.getByLabel('Nama kategori').fill('Referensi web');
    await addCategory.getByRole('button', { name: 'Tambah kategori' }).click();
    const newCategory = page.getByRole('region', { name: 'Referensi web', exact: true });
    await newCategory.waitFor();
    const categoryId = db.prepare("SELECT id FROM workroom_shortcut_categories WHERE name = ? AND active = 1").get('Referensi web').id;
    await page.getByText('Tambah pintasan', { exact: true }).click();
    await addForm.getByLabel('Nama pintasan').fill('PubMed');
    await addForm.getByLabel('URL tautan').fill('https://pubmed.ncbi.nlm.nih.gov/');
    await addForm.locator('select[name=category]').selectOption(categoryId);
    await addForm.getByRole('button', { name: 'Simpan pintasan' }).click();
    await checkShortcut(newCategory.getByRole('link', { name: /PubMed/ }), 'PubMed', 'https://pubmed.ncbi.nlm.nih.gov/');
    await newCategory.getByLabel('Kelola kategori Referensi web').click();
    const rename = newCategory.locator('form[action$="drive=category-rename"]');
    await rename.getByLabel('Nama kategori').fill('Penelitian');
    await rename.getByRole('button', { name: 'Simpan kategori' }).click();
    const renamed = page.getByRole('region', { name: 'Penelitian', exact: true });
    await checkShortcut(renamed.getByRole('link', { name: /PubMed/ }), 'PubMed', 'https://pubmed.ncbi.nlm.nih.gov/');
    await renamed.getByLabel('Kelola kategori Penelitian').click();
    await renamed.getByRole('button', { name: 'Hapus kategori' }).click();
    await checkShortcut(legacy.getByRole('link', { name: /PubMed/ }), 'PubMed', 'https://pubmed.ncbi.nlm.nih.gov/');
    assert.equal(await renamed.count(), 0);
    await legacy.getByLabel('Edit pintasan PubMed').click();
    await legacy.getByRole('button', { name: 'Hapus pintasan PubMed' }).click();
    await page.getByText('Pintasan dihapus.', { exact: true }).waitFor();
    assert.equal(db.prepare("SELECT COUNT(*) AS total FROM workroom_drive_shortcuts WHERE title = ?").get('PubMed').total, 0);
    assert.equal(db.prepare("SELECT COUNT(*) AS total FROM workroom_drive_shortcuts").get().total, 2);
    const shortcutPost = (action, data) => worker.fetch(new Request(drivePageUrl + '?drive=' + action, {
      method: 'POST', headers: { Origin: origin, 'Cf-Access-Jwt-Assertion': token },
      body: new URLSearchParams(data),
    }), env);
    const invalidProtocol = await shortcutPost('save', { title: 'Invalid', href: 'ftp://example.test/', category: 'lainnya' });
    assert.match(invalidProtocol.headers.get('Location'), /drive=invalid/);
    const httpLink = await shortcutPost('save', { title: 'HTTP fixture', href: 'http://example.test/', category: 'proyek' });
    assert.match(httpLink.headers.get('Location'), /drive=saved/);
    await shortcutPost('category-delete', { category: 'proyek' });
    const afterDelete = await worker.fetch(new Request(drivePageUrl, { headers: { 'Cf-Access-Jwt-Assertion': token } }), env);
    assert.doesNotMatch(await afterDelete.text(), /id="drive-proyek"/);
    const movedLink = db.prepare("SELECT id, category FROM workroom_drive_shortcuts WHERE title = ?").get('HTTP fixture');
    assert.equal(movedLink.category, 'lainnya');
    await shortcutPost('delete', { id: String(movedLink.id) });
    const deniedAfterSave = await worker.fetch(new Request(drivePageUrl), env);
    assert.equal(deniedAfterSave.status, 403);
    assert.doesNotMatch(await deniedAfterSave.text(), /another-folder|pintasan-drive/);
    await page.goto(overview + '&day=' + tomorrow);
    await emptyTasksLink.waitFor();
    assert.ok((await emptyTasksLink.boundingBox()).height >= 44);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const screens = [320, 360, 375, 390, 400, 412, 768, 867, 1024, 1440];
    const mobile = await page.context().newCDPSession(page);
    const editTask = origin + '/workroom/tasks/?edit=' + legacyTask;
    const noteId = db.prepare("SELECT id FROM workroom_entries WHERE title = 'Catatan lama'").get().id;
    const editNote = origin + '/workroom/notes/?edit=' + noteId;
    try {
      for (const width of screens) {
        const galaxy = width === 400 || width === 867;
        const height = width === 867 ? 400 : 867;
        await mobile.send('Emulation.setTouchEmulationEnabled', { enabled: width <= 867 });
        await mobile.send('Emulation.setDeviceMetricsOverride', {
          width, height, mobile: width <= 867, deviceScaleFactor: galaxy ? 2.7 : 1,
        });
        for (const [url, ready] of [
          [overview, '.overview-calendar'],
          [editTask, '[data-task-detail-input] .tiptap'],
          [editNote, '#edit-title'],
          [drivePageUrl, '.workroom-drive'],
        ]) {
          assert.ok((await page.goto(url)).ok(), url);
          await page.locator(ready).waitFor();
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, url);
          const targets = await page.locator('.workroom-nav a[aria-label]:visible, .workroom-nav-more > summary:visible, .note-toolbar button:visible')
            .evaluateAll(elements => elements.filter(element => element.getBoundingClientRect().width < 43.9 ||
              element.getBoundingClientRect().height < 43.9).map(element => element.getAttribute('aria-label')));
          assert.deepEqual(targets, [], 'Small controls at ' + width + ' px on ' + url);
          if (width === 867 && url === editTask) {
            const settings = page.locator('.workroom-nav > a[aria-label="Pengaturan"]');
            await settings.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
            const box = await settings.boundingBox();
            assert.ok(box.y >= -1 && box.y + box.height <= height + 1, JSON.stringify(box));
            await page.getByRole('button', { name: 'Tambah blok', exact: true }).last().click();
            const menu = page.getByRole('listbox', { name: 'Jenis blok' });
            const bounds = await menu.boundingBox();
            assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= height);
            await page.keyboard.press('Escape');
          }
          if (url === overview) {
            const toggle = page.getByRole('button', { name: 'Lihat bulan' });
            if (width < 960) {
              await toggle.click();
              assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
            }
            const cell = await page.locator('.days a').first().boundingBox();
            assert.ok(cell.width >= 44 && cell.height >= 44, 'Calendar cells at ' + width + ' px');
          }
        }
      }
    } finally {
      await mobile.send('Emulation.setTouchEmulationEnabled', { enabled: false });
      await mobile.send('Emulation.clearDeviceMetricsOverride');
      await mobile.detach();
    }
    await page.setViewportSize({ width: 400, height: 867 });
    await page.goto(overview);
    const create = page.locator('.workroom-nav-create');
    const dock = page.locator('.workroom-nav');
    const buttonBox = await create.boundingBox();
    const dockBox = await dock.boundingBox();
    assert.ok(Math.abs(buttonBox.x + buttonBox.width / 2 - dockBox.x - dockBox.width / 2) < 1);
    assert.ok(buttonBox.width >= 44 && buttonBox.height >= 44);
    const notesBefore = db.prepare("SELECT count(*) AS total FROM workroom_entries WHERE kind='note'").get().total;
    await create.click();
    const newTitle = page.getByRole('textbox', { name: 'Judul catatan' });
    await newTitle.waitFor();
    assert.equal(await newTitle.inputValue(), '');
    assert.equal(await create.getAttribute('aria-current'), null);
    assert.equal(db.prepare("SELECT count(*) AS total FROM workroom_entries WHERE kind='note'").get().total, notesBefore);
    await newTitle.fill('Draf dari navigasi HP');
    await page.getByText('Tersimpan otomatis.', { exact: true }).waitFor();
    assert.equal(db.prepare("SELECT count(*) AS total FROM workroom_entries WHERE title = 'Draf dari navigasi HP'").get().total, 1);
    await page.setViewportSize({ width: 1280, height: 800 });
    assert.ok(await create.isHidden());
    await page.goto(overview);
    const brand = page.locator('.workroom-nav-brand .workroom-wordmark img');
    const brandName = page.locator('.workroom-nav-brand').getByText('AbanggFaisal', { exact: true });
    await brandName.waitFor();
    assert.ok(await brand.isHidden());
    assert.match(await brand.getAttribute('src'), /workroom-favicon/);
    const collapse = page.getByRole('button', { name: 'Tutup sidebar' });
    const [nameBox, toggleBox] = await Promise.all([brandName.boundingBox(), collapse.boundingBox()]);
    assert.ok(Math.abs(nameBox.y + nameBox.height / 2 - toggleBox.y - toggleBox.height / 2) < 1);
    await collapse.click();
    const nav = page.locator('.workroom-nav');
    assert.equal(await nav.evaluate(node => node.getBoundingClientRect().width), 64);
    await page.reload();
    await page.getByRole('button', { name: 'Buka sidebar' }).waitFor();
    assert.equal(await nav.getByLabel('Ruang kerja', { exact: true }).count(), 0);
    const gaps = await nav.locator(':scope > a:visible').evaluateAll(links => links.slice(1).map((link, index) =>
      link.getBoundingClientRect().top - links[index].getBoundingClientRect().bottom));
    assert.ok(gaps.length > 0 && gaps.every(gap => Math.abs(gap - gaps[0]) < 1), 'Sidebar links should be evenly spaced');
    assert.ok(await brand.isHidden());
    assert.ok(await brandName.isHidden());
    const expand = page.getByRole('button', { name: 'Buka sidebar' });
    const railLogo = expand.locator('img');
    const expandIcon = expand.locator('svg');
    await page.mouse.move(400, 20);
    assert.ok(await railLogo.isVisible());
    assert.ok(await expandIcon.isHidden());
    const expandBounds = await expand.boundingBox();
    await expand.hover();
    assert.ok(await railLogo.isHidden());
    assert.ok(await expandIcon.isVisible());
    assert.deepEqual(await expand.boundingBox(), expandBounds);
    await expand.click();
    await brandName.waitFor();
    assert.equal(await collapse.getAttribute('aria-expanded'), 'true');
    await page.goto(origin + '/workroom/projects/');
    console.log('PASS Workroom dashboard, calendar, editors and Drive at all target widths');
    const routeStatus = page.locator('.workroom-route-status');
    const retryRoute = routeStatus.getByRole('button', { name: 'Coba lagi' });
    await page.route(origin + '/workroom/review/', route => route.fulfill({ status: 503 }), { times: 1 });
    await reviewDestination.click();
    await routeStatus.getByText('Halaman gagal dimuat.').waitFor();
    assert.ok(await page.locator('main[data-workroom-panel="project"]').isVisible());
    assert.equal(await routeStatus.locator('.workroom-ekg-trace').evaluate(node => getComputedStyle(node).animationName), 'none');
    await retryRoute.click();
    await page.locator('main[data-workroom-panel="review"]').waitFor();
    await routeStatus.waitFor({ state: 'hidden' });

    await page.context().setOffline(true);
    try {
      await routeStatus.getByText('Koneksi terputus. Periksa internetmu.').waitFor();
      await notesDestination.click();
      await retryRoute.waitFor();
      assert.ok(await page.locator('main[data-workroom-panel="review"]').isVisible());
    } finally {
      await page.context().setOffline(false);
    }
    await routeStatus.getByText('Koneksi tersambung kembali.').waitFor();
    await retryRoute.click();
    await page.locator('main[data-workroom-panel="note"]').waitFor();
    await routeStatus.waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
    // Drop the upstream connection so the service worker itself sees a network failure.
    const offlinePath = '/workroom/tasks/?view=daily';
    const initial = await worker.fetch(new Request(origin + offlinePath, { headers: attachmentHeaders }), env);
    const initialHtml = await initial.text();
    let network = 'initial';
    const offlineServer = createServer(async (request, response) => {
      if (request.url === offlinePath) {
        if (network === 'offline') return response.destroy();
        if (network === 'initial') {
          response.writeHead(initial.status, Object.fromEntries(initial.headers));
          return response.end(initialHtml);
        }
        response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        return response.end('<!doctype html><title>Not found</title><h1>Not found</h1>');
      }
      try {
        const asset = await originalFetch(new URL(request.url, origin));
        response.writeHead(asset.status, { 'Content-Type': asset.headers.get('Content-Type') ?? 'application/octet-stream' });
        response.end(Buffer.from(await asset.arrayBuffer()));
      } catch {
        response.destroy();
      }
    });
    await new Promise(resolve => offlineServer.listen(0, '127.0.0.1', resolve));
    const offlineOrigin = 'http://127.0.0.1:' + offlineServer.address().port;
    const offlineUrl = offlineOrigin + offlinePath;
    const offlinePage = await browser.newPage({ viewport: { width: 400, height: 867 }, reducedMotion: 'reduce' });
    try {
      await offlinePage.goto(offlineUrl + '#workspace');
      await offlinePage.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
      assert.equal(await offlinePage.evaluate(async () => (await navigator.serviceWorker.ready).scope), offlineOrigin + '/workroom/');
      network = 'offline';
      const fallback = await offlinePage.reload();
      assert.equal(fallback.status(), 503);
      await offlinePage.getByRole('heading', { name: 'Koneksi terputus' }).waitFor();
      assert.equal(await offlinePage.locator('.ekg').getAttribute('aria-hidden'), 'true');
      assert.equal(await offlinePage.locator('.trace').evaluate(node => getComputedStyle(node).animationName), 'none');
      assert.doesNotMatch(await fallback.text(), /Tugas Ringkasan|workroom-nav/);
      assert.deepEqual(await offlinePage.evaluate(() => caches.keys()), []);
      network = 'online';
      const [online] = await Promise.all([
        offlinePage.waitForNavigation(),
        offlinePage.getByRole('link', { name: 'Coba lagi' }).click(),
      ]);
      // The static preview has no protected Workroom handler for this network request.
      assert.equal(online.status(), 404);
      assert.equal(offlinePage.url(), offlineUrl + '#workspace');
    } finally {
      await offlinePage.close();
      await new Promise(resolve => offlineServer.close(resolve));
    }
    console.log('Drive shortcuts: desktop and mobile placement, popup, shared edits, and authentication');
    console.log('Authenticated worker and Chromium: all Workroom panels, history, draft protection, mobile menu and persisted themes');
  } finally {
    global.fetch = originalFetch;
    db.close();
    await page.close();
  }
};
