const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const checkWorkroom = require('./check-workroom.cjs');
const checkVisitors = require('./check-visitors.cjs');

const base = 'http://localhost:8080';
const widths = [320, 360, 375, 390, 400, 412, 768, 867, 1024, 1440];

// Feature-specific tests below exercise the modal itself. Other tests start with it dismissed.
function dismissStudyUpdate(context) {
  return context.addInitScript(() => {
    const observer = new MutationObserver(() => {
      document.querySelector('[data-study-update][open] button[type="submit"]')?.click();
    });
    observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
  });
}

async function newPageWithStudyUpdateDismissed(browser, options) {
  const page = await browser.newPage(options);
  await dismissStudyUpdate(page);
  return page;
}

async function checkAnamnesisReader(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.goto(base + '/ruang-belajar/belajar-osce/#skenario-anamnesis');
    const reader = page.getByRole('dialog', { name: 'Skenario Belajar Anamnesis' });
    await reader.getByRole('tab', { name: 'Semua (60)' }).waitFor();
    await reader.getByRole('tab', { name: 'KNP (21)' }).click();
    await reader.getByRole('searchbox').fill('Gangguan Panik');
    await reader.locator('[data-id="knp-17"]').waitFor({ state: 'attached' });
    await reader.getByRole('searchbox').fill('F41.0');
    await reader.locator('.an-detail-title').filter({ hasText: 'Gangguan Panik' }).waitFor();
    await reader.getByText('Cara diagnosis dan kriteria diagnostik', { exact: true }).waitFor();
    const mark = reader.getByRole('button', { name: 'Tandai dipelajari' });
    await mark.click();
    assert.equal(await mark.getAttribute('aria-pressed'), 'true');
    assert.equal(await reader.locator('#anProgressText').textContent(), '1 / 60 dipelajari');
    await page.reload();
    await reader.getByRole('tab', { name: 'Belum dipelajari (59)' }).click();
    assert.equal(await reader.locator('[data-id="knp-17"]').count(), 0);
    await page.keyboard.press('Escape');
    await reader.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => document.activeElement.id), 'openAnamnesisBtn');
  } finally {
    await page.close();
  }
}

async function checkStudyUpdate(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, reducedMotion: 'reduce' });
  try {
    await page.goto(base + '/ruang-belajar/materi/');
    const dialog = page.getByRole('dialog', { name: 'Pembaruan Ruang Belajar' });
    await dialog.waitFor();
    assert.equal(await dialog.locator('time').getAttribute('datetime'), await dialog.getAttribute('data-study-update'));
    assert.match(await dialog.textContent(), /Fitur Baru: Simulasi Station OSCE/);
    assert.match(await dialog.textContent(), /60 kasus/i);
    assert.match(await dialog.textContent(), /Patologi Anatomi/);
    assert.equal(await dialog.getByRole('link', { name: 'Buka Simulasi Station' }).getAttribute('href'), '/ruang-belajar/simulasi-station-osce/');
    assert.equal(await dialog.getByRole('link', { name: 'Lihat skenario OSCE' }).getAttribute('href'), '/ruang-belajar/belajar-osce/#skenario-anamnesis');
    await dialog.getByRole('button', { name: 'Tutup' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.reload();
    await dialog.waitFor();
    assert.equal(await dialog.evaluate(el => getComputedStyle(el).animationName), 'none');
    await dialog.getByRole('button', { name: 'Jangan tampilkan lagi' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.reload();
    assert.equal(await page.locator('[data-study-update]').evaluate(el => el.open), false);
    const hub = base + '/ruang-belajar/materi/';
    await page.route(hub, async route => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/data-study-update="[^"]+"/, 'data-study-update="uji-versi-baru"');
      await route.fulfill({ response, body });
    });
    await page.reload();
    await dialog.waitFor();
    await page.unroute(hub);
    await page.reload();
    assert.equal(await page.locator('[data-study-update]').evaluate(el => el.open), false);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.getByRole('button', { name: 'Lihat pembaruan' }).click();
    await dialog.waitFor();
    assert.equal(await dialog.evaluate(el => getComputedStyle(el).animationName), 'study-update-border-light');
    assert.equal(await dialog.evaluate(el => getComputedStyle(el).animationIterationCount), 'infinite');
    await dialog.getByRole('link', { name: 'Buka Generator Resep' }).click();
    const notes = page.locator('#releaseNotes[open]');
    await notes.waitFor();
    await notes.getByRole('button', { name: 'Mengerti' }).click();
    await page.locator('#openDictBtn').click();
    const dictionary = page.getByRole('dialog', { name: /Kamus Singkatan Latin/ });
    await dictionary.waitFor();
    await page.locator('#latinDictSearch').fill('sdd');
    await dictionary.getByRole('button', { name: 'Salin s.d.d.', exact: true }).waitFor();
    await page.locator('#latinDictSearch').fill('ophth');
    assert.ok(await dictionary.getByRole('button', { name: /^Salin / }).count());
    await page.keyboard.press('Escape');
    await dictionary.waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => document.activeElement.id), 'openDictBtn');
    await page.locator('#toggleEtiketBtn').click();
    await page.locator('#etiketPanel').waitFor();
    await page.locator('[data-field="qty"]').first().fill('14');
    assert.match(await page.locator('.rx-drug-qty').first().textContent(), /No[.] XIV/);
    const [png] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#savePngBtn').click(),
    ]);
    assert.match(png.suggestedFilename(), /^resep-.*[.]png$/);
    await checkWidth(page, 'Generator Resep', 390);
    console.log('PASS study update and recipe dictionary');
  } finally {
    await page.close();
  }
}

async function checkResponsivePages(browser) {
  const routes = ['/', '/about/', '/journal/', '/journal/awal-dari-segalanya/',
    '/ruang-belajar/materi/', '/ruang-belajar/jadwal-lengkap/',
    '/ruang-belajar/pengajar/', '/ruang-belajar/tutorial/kusta/', '/ruang-belajar/belajar-osce/',
    '/ruang-belajar/belajar-osce/ksi-1/', '/ruang-belajar/skdi/', '/ruang-belajar/blok/kms/',
    '/ruang-belajar/latihan-soal/', '/ruang-belajar/resep/', '/ruang-belajar/resep/impetigo/', '/404.html'];
  for (const width of widths) {
    const galaxy = width === 400 || width === 867;
    const page = await newPageWithStudyUpdateDismissed(browser, {
      viewport: { width, height: width === 867 ? 400 : galaxy ? 867 : 800 },
      isMobile: width <= 867, hasTouch: width <= 867,
      deviceScaleFactor: galaxy ? 2.7 : 1, reducedMotion: 'reduce',
    });
    try {
      let homeLayout;
      for (const path of routes) {
        const response = await page.goto(base + path);
        assert.ok(response.ok() || (path === '/404.html' && response.status() === 404), path);
        await checkWidth(page, path, width);
        await page.evaluate(() => document.fonts.ready);
        const layout = await page.locator('body > header, .header-inner, #menu, #theme, body > .site-footer, .site-footer-social')
          .evaluateAll(elements => elements.map(element => {
            const css = getComputedStyle(element);
            const { x, width, height } = element.getBoundingClientRect();
            // Optional visitor counters and their status can change the footer's height.
            return [css.display, element.matches('body > header') ? null : css.backgroundColor, css.color, css.fontSize, css.padding, x, width,
              element.matches('.site-footer') ? null : height];
          }));
        if (path === '/') homeLayout = layout;
        else assert.deepEqual(layout, homeLayout, path + ' must share Home header and footer at ' + width + ' px');
      }
      await checkHeader(page, width);
    } finally {
      await page.close();
    }
  }
  console.log('PASS responsive public pages and shared Home header/footer at all target widths');
}


async function checkExplanation(feedback, expected) {
  const ksi = (await feedback.page().locator('#metpen-package').inputValue()).startsWith('ksi-');
  const points = feedback.locator(ksi ? '.ksi-explanation' : '.metpen-explanation-points');
  await points.waitFor({ state: 'visible' });
  const lines = await points.locator(ksi ? ':scope > p, :scope > strong' : 'li').allTextContents();
  assert.ok(lines.length > 0);
  assert.equal(lines.join('').replace(/\s+/g, ''), expected.replace(/\s+/g, ''));
}

async function checkWidth(page, name, width) {
  await page.waitForFunction(expected => document.documentElement.clientWidth === expected,
    width, { timeout: 5000 });
  const { content, viewport } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
  }));
  assert.equal(viewport, width, name + ' did not use the requested viewport');
  assert.ok(content <= viewport, name + ' overflows at ' + width + ' px');
}

async function chooseBlock(page, name) {
  await page.locator('.study-block-picker > summary').click();
  await page.getByRole('navigation', { name: 'Pilih blok belajar' })
    .getByRole('link', { name, exact: true }).click();
}

async function checkStudyFlow(page, width) {
  await page.clock.setFixedTime(new Date('2026-11-19T01:30:00Z'));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.goto(base);
  await checkWidth(page, 'Beranda', width);
  await page.getByRole('link', { name: 'Jadwal kuliah hari ini', exact: true }).click();
  assert.match(page.url(), /\/ruang-belajar\/#jadwal-kuliah$/);
  const today = page.locator('#jadwal-kuliah').getByRole('heading', { name: 'Hari ini', exact: true });
  await today.waitFor();
  await page.waitForFunction(() => {
    const heading = document.querySelector('#jadwal-kuliah .study-agenda-day h3');
    const rect = heading?.getBoundingClientRect();
    return rect && rect.top >= parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) &&
      rect.bottom <= window.innerHeight;
  });

  await page.goto(base + '/ruang-belajar/#ringkasan-jadwal');
  const overview = page.locator('#ringkasan-jadwal');
  await overview.getByRole('link', { name: 'Buka materi' }).waitFor();
  await overview.getByRole('link', { name: 'Lihat agenda', exact: true }).click();
  assert.match(page.url(), /\/ruang-belajar\/#jadwal-kuliah$/);
  await checkWidth(page, 'Agenda', width);
  const tomorrow = page.locator('[data-agenda-days] section').nth(1);
  const glaucoma = tomorrow.locator('.study-slot').filter({ hasText: 'Glaukoma dan kelainan' });
  assert.equal(await glaucoma.getAttribute('data-start'), '07:00');
  assert.equal(await glaucoma.getAttribute('data-end'), '08:00');
  assert.match(await tomorrow.textContent(), /Muhammad Mazaya Atif/);
  assert.doesNotMatch(await tomorrow.textContent(), /Antivirus/);
  if (width === 320) {
    const result = await page.request.get(base + '/ruang-belajar/kalender/kuliah-antivirus.ics');
    assert.equal(result.status(), 200);
    const calendar = await result.text();
    assert.match(calendar, /^DTSTART:20261208T003000Z\r?$/m);
    assert.match(calendar, /^DTEND:20261208T020000Z\r?$/m);
    assert.match(calendar, /^LOCATION:Zoom Meeting\r?$/m);
    const antivirus = page.locator('#antivirus');
    assert.equal(await antivirus.locator('a[href$="kuliah-antivirus.ics"]').count(), 1);
  }

  await page.evaluate(() => {
    // Approximate time from the action event to the next painted update.
    for (const [name, type, selector] of [
      ['open', 'click', '#jadwal-kuliah a[href$="#insect-bites"]'],
      ['filter', 'input', '#search'],
    ]) {
      document.querySelector(selector).addEventListener(type, () => {
        const started = performance.now();
        requestAnimationFrame(() => requestAnimationFrame(() => {
          document.documentElement.dataset[name + 'Ms'] = Math.round(performance.now() - started);
        }));
      }, { capture: true, once: true });
    }
  });
  await page.getByRole('link', { name: 'Insect bites', exact: true }).press('Enter');
  await page.waitForFunction(() => document.activeElement.matches('#insect-bites h3'));
  await checkWidth(page, 'Katalog terbuka', width);
  const card = page.locator('#insect-bites');
  await card.getByText('Detail', { exact: true }).click();
  assert.ok(await card.getByRole('link', { name: /Reaksi Gigitan Serangga/ }).isVisible());
  await checkWidth(page, 'Detail terbuka', width);

  const search = page.getByRole('searchbox', { name: 'Cari materi atau dosen' });
  await search.fill('gigitan serangga');
  assert.ok(await card.isVisible());
  const timings = await page.waitForFunction(() => {
    const { openMs, filterMs } = document.documentElement.dataset;
    return openMs && filterMs && { openMs, filterMs };
  });
  const { openMs, filterMs } = await timings.jsonValue();
  console.log(width + ' px, synthetic catalogue interaction: open ' + openMs + ' ms, filter ' + filterMs + ' ms');
  await search.fill('gigtan serangga');
  assert.ok(await card.isVisible());
  await search.fill('bukan-sesi');
  await page.locator('#empty').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('cari'), 'bukan-sesi');
  await page.locator('[data-filter-reset]').click();
  await page.check('#has-material');
  assert.ok(await page.locator('#results article:visible').count() > 0);
  assert.equal(await page.locator('#results article:visible [data-available="0"]').count(), 0);
  await page.locator('[data-filter-chips] button').click();
  assert.equal(await page.locator('#has-material').isChecked(), false);

  await page.locator('.study-block-picker > summary').click();
  const pendingBlock = page.locator('.study-block-selector').getByText('Blok berikutnya Segera hadir', { exact: true });
  assert.equal(await pendingBlock.getAttribute('aria-disabled'), 'true');
  assert.equal(await pendingBlock.evaluate(element => element.closest('a')), null);
  await page.goto(base + '/ruang-belajar/blok/blok-berikutnya/');
  assert.match(page.url(), /\/ruang-belajar\/blok\/blok-berikutnya\/$/);
  await checkWidth(page, 'Blok segera hadir', width);
  assert.equal(await page.locator('#jadwal-kuliah').count(), 0);
  assert.ok(await page.getByRole('link', { name: /Pedoman IAUI/ }).isVisible());
  await chooseBlock(page, 'Keluhan Sensoris dan Integumentum Aktif');
  assert.ok(await page.locator('#jadwal-kuliah').isVisible());
  await checkWidth(page, 'Kembali ke blok KSI', width);

  await chooseBlock(page, 'Keluhan Neuropsikiatri Arsip');
  assert.equal(await page.locator('[data-agenda-clock]').count(), 0);
  const archive = page.locator('#jadwal-kuliah');
  await archive.getByRole('link', { name: /Lihat jadwal lengkap/ }).click();
  await page.waitForURL('**/neuropsikiatri/jadwal-lengkap/');
  await checkWidth(page, 'Arsip Neuropsikiatri terbuka', width);
  await page.locator('[data-full-schedule]').getByRole('link', { name: 'Anatomi otak, hubungan dengan peningkatan TIK' }).press('Enter');
  await page.waitForFunction(() => document.activeElement.matches('#neuro-anatomi-otak-hubungan-dengan-peningkatan-tik h3'));
  assert.ok(await page.getByRole('link', { name: 'Anakku kejang', exact: true }).isVisible());

  await page.goto(base + '/ruang-belajar/pengajar/');
  await checkWidth(page, 'Direktori pengajar', width);
  const teacherSearch = page.getByRole('searchbox', { name: 'Cari dosen' });
  for (const query of ['dr agung', 'Agung, dr.', 'agng', 'agugn']) {
    await teacherSearch.fill(query);
    assert.ok(await page.getByRole('link', { name: /Agung Biworo/ }).isVisible(), query);
  }
  await teacherSearch.fill('agus');
  assert.ok(await page.getByRole('link', { name: /Agus Fitrian Noor/ }).isVisible());
  await page.goto(base + '/ruang-belajar/tutorial/kusta/');
  await page.getByText('Definisi', { exact: true }).first().click();
  await checkWidth(page, 'Tutorial terbuka', width);
  assert.deepEqual(errors, []);
}

async function checkExamPriorities(page, width) {
  await page.goto(base + '/ruang-belajar/materi/');
  const panel = page.locator('.study-exam-panel');
  const heading = panel.locator(':scope > summary');
  assert.equal(await page.locator('#study-exam-heading').textContent(), 'Prioritas Ujian CBT KSI');
  assert.match(await heading.innerText(), /Prioritas Ujian CBT KSI/);
  assert.equal(await panel.evaluate(element => element.open), false);
  await heading.press('Enter');
  assert.equal(await panel.evaluate(element => element.open), true);
  await heading.press('Enter');
  assert.equal(await panel.evaluate(element => element.open), false);
  await page.locator('.study-feature-list').getByRole('link', { name: /^Prioritas Ujian\b/ }).click();
  const priorities = page.locator('#prioritas-ujian');
  await page.waitForFunction(() => document.querySelector('.study-exam-panel').open);
  assert.equal(await priorities.locator('.study-topic > summary').count(), 9);
  assert.match(await priorities.textContent(), /84 dari 150 soal \(56%\)/);
  const skin = priorities.locator('.study-topic').first();
  assert.match(await skin.locator('summary').textContent(), /Kulit dan Kelamin.*40 soal/);
  await skin.locator('summary').press('Enter');
  await checkWidth(page, 'Prioritas ujian KSI', width);
  const dermatitis = skin.locator('li').filter({ hasText: 'Dermatitis eksematosa' });
  const teacher = dermatitis.getByRole('link', { name: 'dr. Sani Widjaja, Sp.KK, FINSDV', exact: true });
  assert.equal(await teacher.getAttribute('href'), '/ruang-belajar/pengajar/dr-sani-widjaja/');
  await skin.getByRole('link', { name: 'Dermatitis eksematosa', exact: true }).press('Enter');
  await page.waitForFunction(() => document.activeElement.matches('#dermatitis-eksematosa h3'));
  assert.ok(await page.locator('#study-catalogue').evaluate(element => element.open));
  assert.equal(await panel.evaluate(element => element.open), false);
  const materials = page.locator('.study-material-disclosures');
  assert.equal(await materials.evaluate(grid => grid.firstElementChild.id),
    width > 700 ? 'kuliah' : 'prioritas-ujian');
  const cards = materials.locator('#study-catalogue .study-row');
  const catalogueCount = await materials.locator('#study-catalogue > summary').innerText();
  assert.equal(await cards.count(), Number(catalogueCount.match(/(\d+)\s+kuliah/)?.[1]));
  assert.ok(await cards.evaluateAll(rows => rows.every(row => {
    const style = getComputedStyle(row);
    return parseFloat(style.paddingInlineStart) >= 16 && parseFloat(style.paddingInlineEnd) >= 16 &&
      row.scrollWidth <= row.clientWidth + 1;
  })), 'Catalogue cards need a readable inset without horizontal overflow');
  await page.goBack();
  await page.waitForFunction(() => document.querySelector('.study-exam-panel').open);
  await page.goForward();
  await page.waitForFunction(() => document.activeElement.matches('#dermatitis-eksematosa h3'));
}

async function checkStudyPanelRendering(browser) {
  const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width: 390, height: 800 } });
  try {
    await page.clock.setFixedTime(new Date('2026-12-26T02:00:00Z'));
    await page.goto(base + '/ruang-belajar/materi/');
    const catalogue = page.locator('#study-catalogue');
    const rows = catalogue.locator('.study-row');
    const visibleRows = catalogue.locator('.study-row:visible');
    const more = catalogue.getByRole('button', { name: 'Tampilkan lebih banyak' });
    await catalogue.locator('summary').first().press('Enter');
    assert.equal(await visibleRows.count(), 6);
    const last = await rows.last().evaluate(row => ({ title: row.querySelector('h3').textContent, id: row.id }));
    assert.equal(await rows.last().isVisible(), false);
    await more.press('Enter');
    assert.equal(await visibleRows.count(), 12);
    assert.equal(await page.evaluate(() => document.activeElement.matches('#results .study-row')), true);
    await catalogue.getByLabel('Urutkan').selectOption('date');
    assert.equal(await visibleRows.count(), 6);
    const dates = await visibleRows.evaluateAll(cards => cards.map(card => card.dataset.sortDate || '9999'));
    assert.deepEqual(dates, [...dates].sort());
    await catalogue.getByRole('searchbox').fill(last.title);
    await catalogue.locator('#' + last.id).waitFor();
    await page.goto(base + '/ruang-belajar/#' + last.id);
    await page.waitForFunction(id => document.activeElement.closest('.study-row')?.id === id, last.id);
    assert.ok(await visibleRows.count() <= 7);

    const archive = page.locator('#arsip-kelas');
    const archiveSummary = archive.locator('summary').first();
    await archiveSummary.waitFor();
    assert.equal(await archive.locator('[data-past-list] > div').count(), 0);
    await archiveSummary.press('Enter');
    const groups = archive.locator('[data-past-list] > div');
    await groups.first().waitFor();
    assert.equal(await groups.count(), 1);
    await archive.getByRole('button', { name: 'Tampilkan kelas sebelumnya' }).press('Enter');
    const expandedGroups = await groups.count();
    assert.ok(expandedGroups > 1);
    await archiveSummary.press('Enter');
    await archiveSummary.press('Enter');
    assert.equal(await groups.count(), expandedGroups);

    const exam = page.locator('.study-exam-panel');
    await exam.locator(':scope > summary').press('Enter');
    const pa = exam.locator('details.study-topic').filter({ hasText: 'Patologi Anatomi' }).first();
    await pa.locator(':scope > summary').press('Enter');
    assert.equal(await pa.getByRole('link', { name: 'Latihan Pretest PA' }).isVisible(), true);
    for (const panel of [catalogue, archive, exam, pa]) {
      assert.equal(await panel.evaluate(el => !CSS.supports('selector(::details-content)') ||
        getComputedStyle(el, '::details-content').transitionProperty === 'none'), true);
    }
    await checkWidth(page, 'Panel belajar dan arsip', 390);
    console.log('PASS katalog bertahap, arsip, dan panel Prioritas Ujian');
  } finally {
    await page.close();
  }
}

async function checkCurrentBlockArchive(page, width) {
  await page.goto(base + '/ruang-belajar/#jadwal-kuliah');
  const archive = page.locator('#arsip-kelas');
  await archive.locator('summary').waitFor();
  assert.equal(await archive.locator('.study-slot').count(), 0);
  await archive.locator('summary').click();
  await archive.locator('h3 time').first().waitFor();
  assert.equal(await archive.locator('h3 time').first().getAttribute('datetime'), '2026-11-18');
  assert.ok(await archive.getByRole('link', { name: 'Radang telinga luar', exact: true }).isHidden());

  await page.clock.setFixedTime(new Date('2026-11-19T03:00:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  assert.ok(await archive.getByRole('link', { name: 'Radang telinga luar', exact: true }).isVisible());
  assert.ok(await archive.getByRole('link', { name: 'Insect bites', exact: true }).isHidden());

  await page.clock.setFixedTime(new Date('2026-11-19T04:00:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  assert.ok(await archive.getByRole('link', { name: 'Insect bites', exact: true }).isVisible());
  assert.ok(await archive.getByRole('link', { name: 'Arthropoda beracun', exact: true }).isHidden());
  assert.equal(await archive.locator('.study-slot[data-day="2026-11-19"]').count(), 2);
  await checkWidth(page, 'Arsip kelas blok berjalan', width);
}

async function checkKmsAndResearch(page, width) {
  await page.goto(base + '/ruang-belajar/materi/');
  await chooseBlock(page, 'Keluhan Muskuloskeletal (KMS) Arsip');
  await checkWidth(page, 'Arsip KMS', width);
  await page.locator('#jadwal-kuliah').getByRole('link', { name: /Lihat jadwal lengkap/ }).click();
  await page.locator('[data-full-schedule]').getByRole('link', { name: 'Ortopedi Onkologi 1' }).waitFor();
  await page.getByRole('link', { name: 'Kembali ke ringkasan jadwal' }).click();
  await page.locator('#study-catalogue > summary').click();
  const conflicting = page.locator('#kms-streptococcus .study-date');
  assert.match(await conflicting.textContent(), /Tanggal berbeda/);
  assert.equal(await conflicting.locator('time').count(), 0);
  assert.equal(await page.locator('#skill-lab article').count(), 3);
  assert.equal(await page.locator('#skill-lab time').count(), 6);
  assert.equal(await page.locator('#tutorial article').count(), 3);
  await checkWidth(page, 'Katalog KMS terbuka', width);

  await chooseBlock(page, 'Metodologi Penelitian II');
  assert.equal(await page.locator('#ujian time[datetime="2026-10-07"]').count(), 1);
  assert.equal(await page.locator('#ujian time[datetime="2026-12-09"]').count(), 1);
  const exams = page.locator('#ujian');
  const midterm = exams.locator('li').filter({ hasText: 'UTS · CBT' });
  const finalExam = exams.locator('li').filter({ hasText: /UAS Metodologi Riset/ });
  assert.match(await midterm.textContent(), /Jam ujian belum tercantum.*Labkom/);
  assert.match(await finalExam.textContent(), /09:00–11:00.*Laboratorium Komputer/s);
  assert.ok(await page.locator('#riset-uas').isHidden());
  await finalExam.getByRole('link', { name: /UAS Metodologi Riset.*CBT/ }).press('Enter');
  await page.waitForFunction(() => document.activeElement.matches('#riset-uas h3'));
  const download = await page.request.get(base + '/ruang-belajar/blok/metodologi-riset-ii/kalender/metodologi-riset-ii.ics');
  assert.ok(download.ok());
  const calendar = await download.text();
  assert.match(calendar, /DTSTART;VALUE=DATE:20261007/);
  assert.match(calendar, /DTSTART:20261209T010000Z\r?\nDTEND:20261209T030000Z/);
  assert.match(calendar, /DTSTART:20261124T233000Z/);
  assert.match(calendar, /LOCATION:Zoom/);
  assert.equal((calendar.match(/BEGIN:VEVENT/g) || []).length, 19);
  assert.match(calendar, /DTSTART:20261214T044000Z\r?\nDTEND:20261214T061000Z/);
  await checkWidth(page, 'Metodologi Penelitian II', width);
}

async function checkDashboardOverview(page, width) {
  await page.goto(base + '/ruang-belajar/materi/');
  await page.clock.setFixedTime(new Date('2026-11-19T01:30:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  const today = page.locator('[data-study-next]');
  await page.locator('[data-agenda-days]').waitFor();
  assert.equal(await today.getByRole('heading', { level: 2 }).textContent(), 'Hari Ini');
  assert.equal(await today.locator('[data-next-status]').textContent(), 'Sedang berlangsung');
  assert.equal(await today.locator('[data-next-title]').textContent(), 'Radang telinga luar');
  assert.equal(await today.locator('[data-next-hours]').textContent(), '08:00–10:00 WITA');
  assert.equal(await today.locator('[data-next-room]').textContent(), 'RKB 4');
  await today.getByRole('link', { name: 'Buka materi' }).click();
  await page.waitForFunction(() => document.activeElement.matches('#radang-telinga-luar h3'));
  assert.ok(await page.locator('#radang-telinga-luar .study-material').evaluate(element => element.open));

  await page.clock.setFixedTime(new Date('2026-11-19T15:00:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  assert.equal(await today.getByRole('heading', { level: 2 }).textContent(), 'Jadwal terdekat');
  assert.ok(await today.locator('[data-next-status]').isHidden());
  assert.match(await today.textContent(), /Jadwal terdekat.*Glaukoma.*20 November 2026.*07:00–08:00 WITA/s);
  assert.ok(await today.getByRole('link', { name: 'Buka materi' }).isHidden());
  await page.clock.setFixedTime(new Date('2026-12-20T00:00:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  assert.equal(await today.getByRole('heading', { level: 2 }).textContent(), 'Jadwal terdekat');
  assert.equal(await today.locator('[data-next-title]').textContent(), 'Remedial UB Keluhan Neuropsikiatri');
  assert.equal(await today.locator('[data-next-hours]').textContent(), '09:00–11:30 WITA');
  assert.equal(await today.locator('[data-next-room]').textContent(), 'Lab. Komputer');

  await page.clock.setFixedTime(new Date('2026-12-22T00:00:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  assert.equal(await today.getByRole('heading', { level: 2 }).textContent(), 'Jadwal Kuliah');
  assert.match(await today.textContent(), /Belum ada jadwal berikutnya/);

  const shortcuts = page.getByRole('navigation', { name: 'Pintasan Ruang Belajar' });
  const features = page.getByRole('region', { name: 'Fitur Ruang Belajar' });
  const practiceUrl = '/ruang-belajar/latihan-soal/?blok=ksi&masuk=1';
  for (const [name, destination] of [
    ['Jadwal Kuliah', '/ruang-belajar/jadwal-lengkap/'],
    ['Belajar OSCE', '/ruang-belajar/belajar-osce/'],
    ['Prioritas Ujian', '/ruang-belajar/materi/#prioritas-ujian'],
    ['Resep Penyakit', '/ruang-belajar/resep/'],
    ['Latihan Soal / CBT', practiceUrl],
    ['Database SKDI', '/ruang-belajar/skdi/'],
  ]) {
    assert.equal(await features.getByRole('link', { name: new RegExp('^' + name + '(?: |$)') }).getAttribute('href'), destination);
  }
  assert.equal(await page.locator(`a[href="${practiceUrl}"]`).count(), 1);
  assert.ok(await features.evaluate(element => element.previousElementSibling?.matches('[data-study-next]')));
  assert.equal(await shortcuts.locator(`a[href="${practiceUrl}"]`).count(), 0);
  await shortcuts.getByText('Pintasan', { exact: true }).press('Enter');
  assert.ok(await shortcuts.getByRole('link', { name: 'Direktori dosen' }).isVisible());
  assert.ok(await shortcuts.getByRole('link', { name: 'Arsip Kelas' }).isVisible());
  await shortcuts.getByText('Pintasan', { exact: true }).press('Enter');

  const search = page.getByRole('searchbox', { name: 'Cari di Ruang Belajar' });
  const results = page.locator('#study-search-results');
  const teachers = results.locator('[data-search-group="Dosen"]');
  await search.fill('agus');
  assert.match(await teachers.getByRole('link').first().textContent(), /Agus/);
  await search.fill('agng');
  assert.ok(await teachers.getByRole('link', { name: /Agung Biworo/ }).isVisible());
  await search.fill('telinga');
  const chapter = results.getByRole('link', { name: /Pemeriksaan THT dan penanganan epistaksis/ });
  assert.equal(await chapter.getAttribute('href'), '/dokumen/modul-skill-lab-4-ksi-2026.pdf#page=65');
  assert.equal(await chapter.getAttribute('target'), '_blank');
  await checkWidth(page, 'Hasil pencarian Ruang Belajar', width);
  const lecture = results.getByRole('link', { name: /Radang telinga luar/ });
  await lecture.press('Enter');
  await page.waitForFunction(() => document.activeElement.matches('#radang-telinga-luar h3'));
  await search.fill('zzqxyv');
  assert.ok(await page.getByRole('status').filter({ hasText: 'Tidak ada hasil' }).isVisible());
  await search.press('Escape');
  assert.equal(await search.inputValue(), '');
}

async function checkHeader(page, width) {
  await page.goto(base);
  const header = page.getByRole('navigation', { name: 'Navigasi utama' });
  const menu = page.locator('#menu');
  const isMobile = width <= 900;
  if (isMobile) {
    assert.ok(!(await header.isVisible()));
    await menu.click();
    const home = header.getByRole('link', { name: 'Home', exact: true });
    await home.focus();
    await home.press('Escape');
    assert.ok(!(await header.isVisible()));
    assert.ok(await menu.evaluate(element => element === document.activeElement));
    await menu.click();
  } else {
    assert.ok(!(await menu.isVisible()));
  }
  await checkWidth(page, 'Navigasi atas', width);
  const home = header.locator('a[aria-current="page"]');
  assert.equal(await home.textContent(), 'Home');
  const theme = page.locator('#theme');
  async function checkThemeCenter() {
    const offset = await theme.locator('svg:visible').evaluate(icon => {
      const control = icon.parentElement.getBoundingClientRect();
      const box = icon.getBoundingClientRect();
      const glyph = icon.getBBox();
      return Math.max(
        Math.abs(box.left + box.width / 2 - control.left - control.width / 2),
        Math.abs(box.top + box.height / 2 - control.top - control.height / 2),
        Math.abs(glyph.x + glyph.width / 2 - 12),
        Math.abs(glyph.y + glyph.height / 2 - 12),
      );
    });
    assert.ok(offset <= 0.25, 'The theme icon is off-center by ' + offset + ' px');
  }
  await checkThemeCenter();
  const highlight = isMobile ? home : header.locator('.site-nav-capsule');
  const pageBackground = () => page.locator('body').evaluate(element => getComputedStyle(element).backgroundColor);
  const hasHighlight = () => highlight.evaluate(element => {
    const css = getComputedStyle(element);
    return css.backgroundColor !== 'rgba(0, 0, 0, 0)' || css.boxShadow !== 'none' ||
      css.textDecorationLine.includes('underline');
  });
  const light = await pageBackground();
  assert.ok(await hasHighlight());
  await theme.click();
  await checkThemeCenter();
  assert.notEqual(await pageBackground(), light);
  assert.ok(await hasHighlight());
  await header.getByRole('link', { name: 'About', exact: true }).click();
  await page.waitForURL(base + '/about/');
  if (isMobile) await menu.click();
  assert.equal(await header.locator('a[aria-current="page"]').textContent(), 'About');
  await checkWidth(page, 'Navigasi halaman About', width);

  await page.goto(base + '/ruang-belajar/materi/');
  const footer = page.locator('.site-footer');
  const backToTop = footer.getByRole('button', { name: 'Ke atas', exact: true });
  assert.equal(await page.locator('#back-to-top').count(), 1);
  await backToTop.scrollIntoViewIfNeeded();
  const bar = page.locator('body > header');
  // Di HP (<=640px) header Ruang Belajar ikut scroll; hanya tab bar yang menempel.
  if (page.viewportSize().width > 640) assert.ok(Math.abs((await bar.boundingBox()).y) <= 1);
  await backToTop.focus();
  await backToTop.press('Enter');
  await page.waitForFunction(() => window.scrollY === 0);
  assert.ok(await bar.locator('.brand').evaluate(element => element === document.activeElement));
  const footerBounds = await footer.boundingBox();
  assert.equal(footerBounds.x, 0);
  assert.equal(footerBounds.width, width);
  assert.ok(await footer.getByRole('link', { name: /Instagram/ }).isVisible());

  await page.goto(base + '/ruang-belajar/#jadwal-kuliah');
  await page.waitForFunction(() => window.scrollY > 0);
  const target = await page.locator('#jadwal-kuliah').boundingBox();
  const sticky = await bar.boundingBox();
  assert.ok(target.y >= sticky.y + sticky.height, 'Agenda is covered by the sticky header');
}

async function checkPageTransition(browser) {
  const page = await newPageWithStudyUpdateDismissed(browser, {
    viewport: { width: 390, height: 800 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'no-preference',
  });
  try {
    await page.goto(base);
    await page.evaluate(() => {
      window.originalHeader = document.querySelector('header');
      const nativeTransition = document.startViewTransition.bind(document);
      document.startViewTransition = update => {
        const transition = nativeTransition(update);
        transition.ready.then(() => {
          const incoming = document.getAnimations().find(animation => animation.animationName === 'page-cover');
          document.documentElement.dataset.pageCoverDuration = incoming?.effect.getTiming().duration ?? '';
        }, () => {
          document.documentElement.dataset.pageCoverDuration = 'skipped';
        });
        return transition;
      };
    });
    const projects = page.locator('.project-pair');
    assert.ok(await projects.getByRole('link', { name: 'Jadwal kuliah hari ini' }).isVisible());
    await projects.getByRole('link', { name: 'Journal', exact: true }).tap();
    await page.waitForURL('**/journal/');
    const celestial = page.locator('link[rel="stylesheet"][href^="/celestial."]');
    assert.equal(await celestial.count(), 1);
    assert.match(await celestial.getAttribute('href'), /^\/celestial[.][a-f0-9]{12}[.]css$/);
    await page.waitForFunction(() => document.activeElement.matches('#main h1') &&
      document.querySelector('#site-route-status').textContent === 'Halaman Journal');
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-page-cover-duration'));
    assert.equal(await page.locator('html').getAttribute('data-page-cover-duration'), '160');
    assert.ok(await page.evaluate(() => window.originalHeader === document.querySelector('header')));

    await page.goBack();
    await page.waitForURL(base + '/');
    await page.locator('.project-pair').waitFor();
    assert.ok(await page.evaluate(() => window.originalHeader === document.querySelector('header')));

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('.project-pair a[href="/ruang-belajar/"]').tap();
    await page.waitForURL('**/ruang-belajar/');
    await page.getByRole('heading', { name: /Aktifkan situs\s*desktop/i }).waitFor();
    await page.goto(base + '/ruang-belajar/materi/');
    const search = page.getByRole('searchbox', { name: 'Cari di Ruang Belajar' });
    await search.fill('agng');
    assert.match(await page.locator('#study-search-results').textContent(), /Agung Biworo/i);
    assert.equal(new URL(page.url()).pathname, '/ruang-belajar/materi/');
    assert.equal(new URL(page.url()).search, '');
    console.log('PASS mobile navigation: history, dashboard, and study search');
  } finally {
    await page.close();
  }
}

async function checkDesktopNavCapsule(browser) {
  const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  try {
    await page.goto(base);
    const nav = page.locator('#nav');
    const capsule = nav.locator('.site-nav-capsule');
    const before = await capsule.boundingBox();
    await page.evaluate(() => {
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = update => {
        const transition = start(update);
        transition.ready.then(() => {
          document.documentElement.dataset.capsuleAnimated = String(document.getAnimations().some(
            animation => animation.effect?.pseudoElement === '::view-transition-group(active-destination)'
          ));
        });
        return transition;
      };
    });
    await nav.getByRole('link', { name: 'Journal', exact: true }).click();
    await page.waitForURL('**/journal/');
    await page.waitForFunction(() => document.documentElement.dataset.capsuleAnimated === 'true');
    const after = await capsule.boundingBox();
    const current = await nav.locator('a[aria-current="page"]').boundingBox();
    assert.ok(after.x > before.x);
    assert.ok(after.width > before.width);
    assert.ok(Math.abs(after.x - current.x) < 1 && Math.abs(after.width - current.width) < 1);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => delete document.documentElement.dataset.capsuleAnimated);
    await page.goBack();
    await page.waitForURL(base + '/');
    await nav.locator('a[href="/"][aria-current="page"]').waitFor();
    assert.equal(await page.locator('html').getAttribute('data-capsule-animated'), null);
    console.log('PASS desktop navigation capsule: travels and resizes, reduced motion preserves the active route');
  } finally {
    await page.close();
  }
}

async function checkInteractiveAccessibility(browser) {
  const axePath = require.resolve('axe-core/axe.min.js');
  for (const width of [360, 1024, 1440]) {
    const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width, height: 850 }, reducedMotion: 'reduce' });
    async function audit(selector, state) {
      await page.addScriptTag({ path: axePath });
      const violations = await page.evaluate(async context => {
        const { violations } = await axe.run(context, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'] } });
        return violations.map(rule => [rule.id, rule.nodes.map(node => node.target)]);
      }, selector);
      assert.deepEqual(violations, [], state + ' at ' + width + 'px: ' + JSON.stringify(violations));
    }
    try {
      await page.goto(base + '/');
      if (width === 360) await page.locator('#menu').click();
      await audit('body > header', 'Open navigation');
      await checkWidth(page, 'Jelajahi situs', width);
      assert.equal(await page.locator('.project-pair article').count(), 2);
      await page.locator('#theme').click();
      assert.equal(await page.locator('#theme').getAttribute('aria-pressed'), 'true');
      await audit('.project-pair', 'Dark destination grid');

      await page.route('**/api/study-comments', route => route.fulfill({
        json: { comments: [{ name: 'Pembaca', message: 'Materinya membantu.' }] },
      }));
      await page.goto(base + '/ruang-belajar/materi/');
      const search = page.getByRole('searchbox', { name: 'Cari di Ruang Belajar' });
      await search.fill('agung');
      await page.locator('#study-search-results a').first().waitFor();
      assert.equal(await page.locator('[data-search-group]:visible > h2').count() > 0, true);
      await audit('#main', 'Open study search');

      await page.route('https://formspree.io/**', route => route.fulfill({ status: 503, json: {} }));
      const feedback = page.locator('[data-study-feedback]');
      const toggle = page.locator('[data-feedback-toggle]');
      const comments = page.getByRole('region', { name: 'Komentar publik' });
      assert.equal(await page.locator('#beri-masukan').evaluate(element => element.open), false);
      await page.locator('#beri-masukan > summary').click();
      await comments.getByText('Materinya membantu.').waitFor();
      assert.ok(await feedback.isHidden());
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      assert.equal(await page.getByRole('link', { name: 'Lewat email' }).getAttribute('href'), 'mailto:abanggfaisal@gmail.com');
      const feedbackColumn = await page.locator('.study-feedback-panel').boundingBox();
      const commentColumn = await comments.boundingBox();
      assert.ok(commentColumn.y >= feedbackColumn.y + feedbackColumn.height);
      const headers = await page.locator('.study-contact > details > summary')
        .evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
      assert.equal(headers.length, 2);
      assert.equal(headers[0].width, headers[1].width);
      assert.ok(width === 360 ? headers[1].y > headers[0].bottom
        : headers[1].y === headers[0].y && headers[1].height === headers[0].height);
      if (process.env.STUDY_FEEDBACK_QA_DIR) await page.locator('#beri-masukan').screenshot({
        path: require('node:path').join(process.env.STUDY_FEEDBACK_QA_DIR, 'feedback-closed-' + width + '.png'),
      });
      await toggle.press('Enter');
      assert.equal(await toggle.textContent(), 'Tutup form');
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      assert.equal(await feedback.getByRole('checkbox', { name: /Komentar publik/ }).isChecked(), false);
      await feedback.getByLabel('Topik masukan').selectOption({ label: 'Materi belajar' });
      await feedback.getByLabel('Nama (wajib)', { exact: true }).fill('Penguji');
      await feedback.getByLabel('Pesan (wajib)', { exact: true }).fill('Uji pesan gagal.');
      await feedback.getByLabel(/Email balasan/).fill('fixture@example.com');
      await toggle.press('Space');
      assert.ok(await feedback.isHidden());
      assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      await toggle.press('Enter');
      assert.deepEqual(await feedback.evaluate(form => {
        const data = new FormData(form);
        return ['category', 'name', 'message', 'email'].map(key => data.get(key));
      }), ['Materi belajar', 'Penguji', 'Uji pesan gagal.', 'fixture@example.com']);
      if (width === 360) {
        const submit = await feedback.getByRole('button', { name: 'Kirim masukan' }).boundingBox();
        assert.ok(Math.abs(submit.width - (await feedback.boundingBox()).width) < 1);
      }
      if (process.env.STUDY_FEEDBACK_QA_DIR) await page.locator('#beri-masukan').screenshot({
        path: require('node:path').join(process.env.STUDY_FEEDBACK_QA_DIR, 'feedback-open-' + width + '.png'),
      });
      await feedback.getByRole('button', { name: 'Kirim masukan' }).click();
      await feedback.getByRole('alert').filter({ hasText: 'Masukan belum bisa dikirim' }).waitFor();
      assert.equal(await feedback.getByLabel('Pesan (wajib)', { exact: true }).inputValue(), 'Uji pesan gagal.');
      await audit('.study-feedback-form', 'Feedback failure');
      await checkWidth(page, 'Ruang Belajar', width);
      if (width === 360) {
        await page.route('**/api/study-comments', async route => {
          if (route.request().method() === 'GET') return route.fulfill({ json: { comments: [], siteKey: 'fixture-key' } });
          assert.match(route.request().postData(), /challenge-fixture/);
          return route.fulfill({ status: 202, json: { pending: true } });
        });
        await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', route =>
          route.fulfill({ contentType: 'text/javascript', body: `
            window.turnstile = {
              render(container, options) {
                if (options.action !== 'study_comment' || options.sitekey !== 'fixture-key') throw Error('Wrong challenge');
                const input = document.createElement('input');
                input.type = 'hidden';
                input.name = 'cf-turnstile-response';
                input.value = 'challenge-fixture';
                container.append(input);
                return 'fixture';
              },
              remove() {},
              reset() {},
            };
          ` }));
        await page.reload();
        await page.locator('#beri-masukan > summary').click();
        await toggle.click();
        await feedback.getByLabel('Topik masukan').selectOption({ label: 'Materi belajar' });
        await feedback.getByLabel('Nama (wajib)', { exact: true }).fill('Penguji');
        await feedback.getByLabel('Pesan (wajib)', { exact: true }).fill('Uji tantangan.');
        await feedback.getByRole('checkbox', { name: /Komentar publik/ }).check();
        await feedback.locator('[name="cf-turnstile-response"]').waitFor({ state: 'attached' });
        await feedback.getByRole('button', { name: 'Kirim masukan' }).click();
        await feedback.getByRole('status').filter({ hasText: 'Komentar menunggu persetujuan' }).waitFor();
      }
    } finally {
      await page.close();
    }
  }
  console.log('PASS axe: interactive navigation, search, and feedback at 360, 1024 and 1440 px');
}

async function checkAuditRepairs(browser) {
  const page = await newPageWithStudyUpdateDismissed(browser, {
    viewport: { width: 400, height: 867 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  try {
    const schedule = base + '/ruang-belajar/jadwal-lengkap/';
    // UTC is still December 6; WITA is already early on December 7.
    await page.clock.setFixedTime(new Date('2026-12-06T16:15:00Z'));
    await page.goto(schedule);
    const jump = page.getByRole('link', { name: 'Lompat ke jadwal berikutnya' });
    assert.equal(await jump.getAttribute('href'), '#jadwal-2026-12-07');
    await jump.press('Enter');
    await page.waitForFunction(() => document.activeElement.id === 'jadwal-2026-12-07');
    assert.match(page.url(), /#jadwal-2026-12-07$/);
    const monday = page.locator('#jadwal-2026-12-07 + ul');
    const eye = monday.locator('.study-slot').filter({ hasText: 'Neuritis retrobulbar' });
    const skin = monday.locator('.study-slot').filter({ hasText: 'Kegawatdaruratan kulit (SJS dan TEN)' });
    const wednesday = page.locator('#jadwal-2026-12-09 + ul');
    const pacu = wednesday.locator('.study-slot').filter({ hasText: 'perioperatif serta PACU' });
    assert.match(await eye.textContent(), /08:00–10:00.*RKB 4.*Dikonfirmasi dalam pengumuman/s);
    assert.match(await skin.textContent(), /11:00–12:00.*RKB 4.*Dikonfirmasi dalam pengumuman/s);
    assert.match(await pacu.textContent(), /13:00–15:00.*RKB 4/s);
    assert.equal(await monday.getByText(/perioperatif serta PACU/).count(), 0);
    for (const row of [eye, skin, pacu]) {
      const badge = row.getByText('Pasti', { exact: true });
      assert.ok(await badge.isVisible());
      assert.equal(await badge.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(35, 116, 71)');
    }
    const calendar = base + '/ruang-belajar/kalender/';
    const eyeCalendar = await (await page.request.get(calendar + 'kuliah-neuritis-retrobulbar.ics')).text();
    assert.match(eyeCalendar, /LOCATION:RKB 4/);
    assert.match(eyeCalendar, /STATUS:CONFIRMED/);
    assert.match(eyeCalendar, /TRIGGER:-PT30M/);
    const pacuSlug = 'perawatan-dan-monitoring-perioperatif-serta-pacu';
    const pacuCalendar = await (await page.request.get(calendar + 'kuliah-' + pacuSlug + '.ics')).text();
    assert.match(pacuCalendar, /STATUS:CONFIRMED/);
    assert.match(pacuCalendar, /SUMMARY:Perawatan/);
    assert.match(pacuCalendar, /TRIGGER:-PT30M/);
    assert.match(pacuCalendar, /DTSTART:20261209T050000Z\r?\nDTEND:20261209T070000Z/);
    const fullCalendar = await (await page.request.get(calendar + 'ksi.ics')).text();
    const pacuEvent = fullCalendar.split('BEGIN:VEVENT').find(event => event.includes('UID:ksi-' + pacuSlug + '@'));
    assert.match(pacuEvent, /STATUS:CONFIRMED/);
    assert.match(pacuEvent, /TRIGGER:-PT30M/);
    assert.equal(await page.getByRole('heading', { name: '19 Agustus 2026' }).count(), 1);
    await page.clock.setFixedTime(new Date('2026-12-07T07:01:00Z'));
    await page.goto(schedule);
    assert.equal(await jump.getAttribute('href'), '#jadwal-2026-12-08');
    const tuesday = page.locator('#jadwal-2026-12-08 + ul .study-slot');
    assert.equal(await tuesday.count(), 3);
    assert.match(await tuesday.nth(0).textContent(), /08:30–10:00.*Antivirus.*Pasti.*Zoom Meeting/s);
    assert.match(await tuesday.nth(1).textContent(), /10:00–12:00.*Farmakoterapi penyakit infeksi jamur.*Pasti.*RKB 4/s);
    assert.match(await tuesday.nth(2).textContent(), /12:00–16:00.*Skill Lab.*Pasti.*Instruktur Skill Lab.*Ruangan Skill Lab.*Jadwal bisa berubah/s);
    const skillLab = await (await page.request.get(calendar + 'kuliah-skill-lab-2026-12-08.ics')).text();
    assert.match(skillLab, /DTSTART:20261208T040000Z/);
    assert.match(skillLab, /DTEND:20261208T080000Z/);
    assert.match(skillLab, /STATUS:CONFIRMED/);
    assert.match(skillLab, /LOCATION:Ruangan Skill Lab/);
    await page.clock.setFixedTime(new Date('2027-12-01T00:00:00Z'));
    await page.reload();
    assert.ok(await page.locator('[data-schedule-jump]').isHidden());
    assert.ok(await page.getByRole('link', { name: 'Kembali ke ringkasan jadwal' }).isVisible());

    await page.clock.setFixedTime(new Date('2026-12-09T04:15:00Z'));
    await page.goto(base + '/ruang-belajar/materi/');
    await page.locator('[data-next-title]').getByText(/perioperatif serta PACU/).waitFor();
    await page.locator('[data-next-confirmation]').getByText('Pasti', { exact: true }).waitFor();
    await checkWidth(page, 'Ringkasan Jadwal PACU', 400);

    await page.goto(base + '/about/');
    await page.getByRole('heading', { name: 'Dari Banua ke kedokteran' }).waitFor();
    assert.ok(await page.getByText(/Universitas Lambung Mangkurat/).isVisible());
    assert.ok(await page.getByRole('heading', { name: 'Laboratorium Anatomi FKIK ULM' }).isVisible());
    assert.ok(await page.getByRole('heading', { name: 'Tim Bantuan Medis Calamus scriptorius' }).isVisible());
    await checkWidth(page, 'Perjalanan About', 400);
    await page.goto(base + '/');
    await page.locator('.project-pair a[href="/ruang-belajar/"]').click();
    await page.waitForURL('**/ruang-belajar/');
    await page.locator('.landing .materi').click();
    await page.getByRole('heading', { name: 'Skill Lab 4', exact: true }).waitFor();
    await page.goto(base + '/');
    assert.equal(await page.locator('a[href^="/shop"]').count(), 0);
    await page.goto(base + '/journal/awal-dari-segalanya/');
    const shareTitle = await page.locator('meta[property="og:title"]').getAttribute('content');
    const shareDescription = await page.locator('meta[property="og:description"]').getAttribute('content');
    assert.equal(shareTitle, 'Awal dari Segalanya');
    assert.equal(await page.title(), 'Awal dari Segalanya — abanggfaisal.');
    assert.match(shareDescription, /gen menuntun sel membentuk tubuh/);
    assert.equal(await page.locator('meta[name="description"]').getAttribute('content'), shareDescription);
    const first = page.locator('.journal-prose > p').first();
    const normalText = await first.textContent();
    assert.match(normalText, /^Manusia\b/);
    assert.match(await first.ariaSnapshot(), /Manusia terlahir/);
    const standard = page.getByRole('button', { name: 'Mode Biasa', exact: true });
    await standard.click();
    assert.equal(await standard.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByRole('button', { name: 'Mode Naskah', exact: true }).getAttribute('aria-pressed'), 'false');
    assert.equal(await first.textContent(), normalText);
    assert.match(await first.ariaSnapshot(), /Manusia terlahir/);
    await checkWidth(page, 'Journal', 400);

    await page.goto(base + '/ruang-belajar/materi/');
    await page.getByRole('link', { name: 'Latihan Soal / CBT', exact: true }).click();
    await page.waitForURL(url => url.pathname === '/ruang-belajar/latihan-soal/');
    await page.getByRole('heading', { name: 'Siapkan sesi' }).waitFor();
    assert.equal(await page.locator('#metpen-block').inputValue(), 'ksi');
    await page.locator('#metpen-block').selectOption('metpen');
    await page.locator('#metpen-session-count').filter({ hasText: /^50 soal$/ }).waitFor();
    await page.locator('#metpen-deck').selectOption('new');
    assert.equal(await page.locator('#metpen-session-count').textContent(), '17 soal');
    await page.getByRole('radio', { name: /Simulasi CBT/ }).check();
    assert.equal(await page.locator('#metpen-session-review').textContent(), 'Setelah sesi');
    await page.getByRole('button', { name: 'Mulai Simulasi CBT' }).click();
    await page.locator('#metpen-question').waitFor();
    await page.locator('#metpen-options label').first().click();
    await page.getByRole('button', { name: 'Soal berikutnya' }).click();
    await page.reload();
    await page.getByRole('button', { name: 'Lanjutkan sesi' }).click();
    assert.match(await page.locator('#metpen-position').textContent(), /Soal 2 \/ 17/);
    await checkWidth(page, 'Simulasi CBT', 400);
    console.log('PASS 400 x 867: jadwal WITA, About, arsip Shop, dan aksesibilitas Journal');
  } finally {
    await page.close();
  }
}

async function checkJournalFooter(page, width) {
  const footer = page.locator('body > .site-footer');
  const quote = await footer.locator('blockquote').boundingBox();
  const brand = await footer.locator('.site-footer-brand .brand').boundingBox();
  const instagram = await footer.getByRole('link', { name: /Instagram/ }).boundingBox();
  const copyright = await footer.locator('.site-footer-bottom small').boundingBox();
  const visitors = await footer.getByRole('region', { name: 'Pengunjung unik per browser' }).boundingBox();
  const button = await footer.getByRole('button', { name: 'Ke atas', exact: true }).boundingBox();
  assert.ok(quote && brand && instagram && copyright && visitors && button, 'Journal footer items must be visible');
  assert.ok(quote.y + quote.height <= Math.min(brand.y, visitors.y));
  assert.ok(visitors.y + visitors.height <= Math.min(copyright.y, button.y));
  assert.ok(copyright.x + copyright.width <= button.x);
  if (width >= 701) {
    assert.ok(brand.x + brand.width < visitors.x && visitors.y < instagram.y + instagram.height);
  } else {
    assert.ok(Math.abs(brand.x - visitors.x) < 1);
    assert.ok(instagram.y + instagram.height <= visitors.y);
  }
}

async function checkJournalAccessibility(browser) {
  for (const width of [320, 400, 1440]) {
    const page = await newPageWithStudyUpdateDismissed(browser, {
      viewport: { width, height: 867 }, isMobile: width < 768, hasTouch: width < 768,
      forcedColors: 'active', reducedMotion: 'reduce',
    });
    await page.route('**/api/site-visitors', route => route.fulfill({ json: { daily: 2, weekly: 4, monthly: 6 } }));
    let finishRetry;
    const retryResponse = new Promise(resolve => { finishRetry = resolve; });
    const selectedMarker = locator => locator.evaluate(el => getComputedStyle(el).textDecorationLine);
    try {
      await page.goto(base + '/journal/');
      const category = page.locator('#journal-categories input:checked');
      const search = page.getByRole('searchbox', { name: 'Cari tulisan' });
      const categoryLabel = page.locator('#journal-categories input:checked + span');
      assert.equal(await selectedMarker(categoryLabel), 'underline');
      await category.focus();
      await page.keyboard.press('ArrowRight');
      const selected = await category.inputValue();
      assert.ok(selected);
      const matches = await page.locator('#results .card:not([hidden])')
        .evaluateAll(cards => cards.map(card => card.dataset.category));
      assert.ok(matches.length && matches.every(value => value === selected));
      assert.equal(await page.locator('#count').textContent(), `${matches.length} tulisan`);
      assert.equal(await selectedMarker(categoryLabel), 'underline');
      if (width < 768) {
        const categoryBox = await category.boundingBox();
        const searchBox = await search.boundingBox();
        assert.ok(categoryBox.y + categoryBox.height <= searchBox.y);
      }
      await page.keyboard.press('Tab');
      assert.ok(await search.evaluate(el => document.activeElement === el));
      await page.keyboard.press('Shift+Tab');
      assert.ok(await category.evaluate(el => document.activeElement === el));
      await checkWidth(page, 'Journal archive', width);
      await checkJournalFooter(page, width);

      let requests = 0;
      await page.route('**/api/journal-engagement', async route => {
        if (++requests === 1) return route.fulfill({ status: 503 });
        await retryResponse;
        return route.fulfill({ json: { likes: 2, upvotes: 3, views: 4, liked: false, upvoted: false } });
      });
      const initialImage = /\/[A-Z]\.[a-f0-9]+\.webp$/;
      await page.route(initialImage, route => route.abort());
      await page.goto(base + '/journal/awal-dari-segalanya/');
      const manuscript = page.getByRole('button', { name: 'Mode Naskah', exact: true });
      const standard = page.getByRole('button', { name: 'Mode Biasa', exact: true });
      assert.equal(await selectedMarker(manuscript), 'underline');
      assert.equal(await selectedMarker(standard), 'none');
      await standard.focus();
      await page.keyboard.press('Enter');
      assert.equal(await standard.getAttribute('aria-pressed'), 'true');
      assert.equal(await selectedMarker(standard), 'underline');
      assert.equal(await selectedMarker(manuscript), 'none');
      await manuscript.click();

      const retry = page.getByRole('button', { name: 'Coba lagi', exact: true });
      const status = page.locator('.journal-engagement-status');
      await retry.waitFor();
      assert.equal(await status.textContent(), 'Jumlah interaksi belum bisa dimuat.');
      await retry.focus();
      await page.keyboard.press('Enter');
      assert.equal(await retry.getAttribute('aria-disabled'), 'true');
      assert.ok(await retry.evaluate(el => document.activeElement === el));
      await page.keyboard.press('Enter');
      finishRetry();
      await retry.waitFor({ state: 'hidden' });
      assert.equal(requests, 2);
      assert.equal(await status.textContent(), 'Jumlah interaksi sudah dimuat.');
      assert.ok(await page.getByRole('button', { name: 'Suka', exact: true })
        .evaluate(el => document.activeElement === el && !el.disabled));

      await page.emulateMedia({ forcedColors: 'none' });
      const initial = page.locator('[data-initial-art]');
      assert.match(await initial.textContent(), /^Manusia\b/);
      assert.ok(await initial.evaluate(el => getComputedStyle(el, '::first-letter').color !== 'rgba(0, 0, 0, 0)'));
      await page.unroute(initialImage);
      await page.reload();
      await page.locator('[data-initial-art].initial-art-loaded').waitFor();
      assert.ok(await initial.evaluate(el => getComputedStyle(el, '::first-letter').backgroundImage !== 'none'));
      await checkWidth(page, 'Journal article', width);
      await checkJournalFooter(page, width);
    } finally {
      finishRetry();
      await page.close();
    }
  }
  console.log('PASS Journal: forced colors, keyboard order, retry focus and manuscript image fallback');
}

async function checkRemainingDeepLink(browser) {
  for (const width of [320, 400]) {
    const page = await newPageWithStudyUpdateDismissed(browser, {
      viewport: { width, height: 867 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    });
    let release;
    try {
      await page.clock.setFixedTime(new Date('2026-12-06T23:00:00Z'));
      const path = base + '/ruang-belajar/#sisa-kelas';
      const target = page.locator('#sisa-kelas');
      const waitForAnchor = () => page.waitForFunction(() => {
        const top = document.querySelector('#sisa-kelas').getBoundingClientRect().top;
        const headerBottom = document.querySelector('.study-index').getBoundingClientRect().bottom;
        return top >= headerBottom && top - headerBottom < 58;
      });
      const holdAgenda = () => new Promise(ready => {
        void page.route(/study-agenda-[a-f0-9]+[.]json$/, async route => {
          await new Promise(resolve => { release = resolve; ready(); });
          await route.continue();
        }, { times: 1 });
      });
      let requested = holdAgenda();
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await requested;
      await target.waitFor();
      await waitForAnchor(); // Native jump before the agenda grows.
      release();
      await page.locator('[data-agenda-days]').waitFor({ state: 'visible' });
      await waitForAnchor();

      // A reader who scrolls while the agenda loads must stay where they chose.
      await page.goto('about:blank');
      requested = holdAgenda();
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await requested;
      await waitForAnchor();
      await page.keyboard.press('Home');
      await page.waitForFunction(() => window.scrollY < 5);
      release();
      await page.locator('[data-agenda-days]').waitFor({ state: 'visible' });
      assert.ok(await page.evaluate(() => window.scrollY < 5));
      console.log('PASS ' + width + ' px: tautan langsung Sisa Kelas dan scroll pengguna');
    } finally {
      release?.();
      await page.close();
    }
  }
}

async function checkRemainingClasses(browser) {
  const page = await newPageWithStudyUpdateDismissed(browser, {
    viewport: { width: 400, height: 867 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  });
  try {
    await page.clock.setFixedTime(new Date('2026-12-06T23:00:00Z'));
    await page.goto(base + '/ruang-belajar/materi/');
    await page.locator('#ringkasan-jadwal').getByRole('link', { name: 'Sisa Kelas' }).click();
    assert.match(page.url(), /#sisa-kelas$/);
    const panel = page.locator('#sisa-kelas');
    const pending = panel.locator('.study-remaining-pending li')
      .filter({ hasText: 'Radang telinga dalam' });
    assert.match(await pending.textContent(), /dr\. Mahfuzah.*Belum terlaksana · Belum ada jadwal/);
    const upcoming = panel.locator('[data-remaining-details]');
    await upcoming.locator('summary').click();
    const neuritis = upcoming.getByRole('link', { name: 'Neuritis retrobulbar', exact: true });
    await neuritis.waitFor({ state: 'visible' });
    assert.ok(await upcoming.getByRole('link', { name: /Perawatan dan monitoring.*PACU/ }).isVisible());
    assert.equal(await upcoming.getByRole('link', { name: 'Radang telinga dalam' }).count(), 0);

    // At 08.00 WITA the class has started, but the unscheduled status is unchanged.
    await page.clock.setFixedTime(new Date('2026-12-07T00:00:00Z'));
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
    assert.ok(await neuritis.isHidden());
    assert.ok(await pending.isVisible());
    await page.locator('#arsip-kelas summary').click();
    assert.equal(await page.locator('#arsip-kelas').getByRole('link', { name: 'Radang telinga dalam' }).count(), 0);
    await pending.getByRole('link', { name: 'Radang telinga dalam' }).click();
    await page.waitForFunction(() => document.activeElement.matches('#radang-telinga-dalam h3'));
    assert.match(await page.locator('#radang-telinga-dalam').textContent(), /Belum terlaksana · Belum ada jadwal/);
    assert.equal(await page.locator('#radang-telinga-dalam a[href$=".ics"]').count(), 0);
    assert.equal((await page.request.get(base + '/ruang-belajar/kalender/kuliah-radang-telinga-dalam.ics')).status(), 404);
    const schedule = await (await page.request.get(base + '/study-schedule.json')).text();
    assert.doesNotMatch(schedule, /radang-telinga-dalam/);

    await page.clock.setFixedTime(new Date('2027-12-01T00:00:00Z'));
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
    await upcoming.getByText('Tidak ada kelas mendatang di jadwal blok ini.').waitFor();
    assert.ok(await pending.isVisible());
    await checkWidth(page, 'Sisa Kelas', 400);
    console.log('PASS 400 x 867: Sisa Kelas, waktu WITA, status Otitis Dalam, dan ekspor kalender');
  } finally {
    await page.close();
  }
}

async function checkSkdiPaginationFocus(browser) {
  for (const width of [320, 400]) {
    const page = await newPageWithStudyUpdateDismissed(browser, {
      viewport: { width, height: 867 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
    });
    try {
      await page.goto(base + '/ruang-belajar/skdi/');
      const heading = page.getByRole('heading', { name: 'Hasil pencarian', exact: true });
      const count = page.locator('[data-skdi-count]');
      const first = page.locator('.skdi-row strong').first();
      await first.waitFor();
      const initial = await first.textContent();
      await page.getByRole('button', { name: 'Berikutnya', exact: true }).press('Enter');
      assert.ok(await heading.evaluate(el => el === document.activeElement));
      assert.notEqual(await first.textContent(), initial);
      assert.match(await count.textContent(), /Halaman 2 dari 25/);
      assert.equal(await count.getAttribute('role'), 'status');
      await page.waitForFunction(() => {
        const heading = document.querySelector('[data-skdi-results-heading]').getBoundingClientRect();
        return heading.top >= document.querySelector('body > header').getBoundingClientRect().bottom
          && heading.bottom < innerHeight;
      });
      await page.keyboard.press('Tab');
      assert.ok(await page.locator('.skdi-row select').first().evaluate(el => el === document.activeElement));
      await page.getByRole('button', { name: 'Sebelumnya', exact: true }).press('Enter');
      assert.ok(await heading.evaluate(el => el === document.activeElement));
      assert.equal(await first.textContent(), initial);
      assert.match(await count.textContent(), /Halaman 1 dari 25/);
      const query = page.getByRole('searchbox');
      await query.fill('otitis');
      assert.ok(await query.evaluate(el => el === document.activeElement));
      assert.equal(await count.textContent(), '6 entri ditemukan');
      console.log('PASS ' + width + ' px: SKDI pagination focuses heading, announces page and preserves search focus');
    } finally { await page.close(); }
  }
}

async function checkSkdiTracker(browser) {
  for (const width of [360, 1440]) {
    const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width, height: 800 }, isMobile: width === 360, hasTouch: width === 360 });
    try {
      await page.goto(base + '/ruang-belajar/materi/');
      await page.getByRole('link', { name: /^Database SKDI\b/ }).click();
      await page.waitForURL('**/ruang-belajar/skdi/');
      await page.getByRole('heading', { name: 'Database SKDI', exact: true }).waitFor();
      const edition = page.getByLabel('Edisi SKDI');
      const total = text => page.waitForFunction(expected => document.querySelector('[data-skdi-total]')?.textContent === expected, text);
      assert.equal(await edition.inputValue(), '2012');
      await total('736');
      assert.equal(await page.locator('.skdi-row strong').first().textContent(), 'Spina bifida');
      await page.getByRole('button', { name: '4A', exact: true }).click();
      assert.match(await page.locator('[data-skdi-count]').textContent(), /144/);
      await page.locator('.skdi-row select').first().selectOption('done');
      assert.equal(await page.locator('[data-skdi-done]').textContent(), '1');
      await edition.selectOption('2024');
      await page.waitForFunction(() => document.querySelector('[data-skdi-total]')?.textContent === '987');
      assert.equal(await page.locator('[data-skdi-done]').textContent(), '0');
      assert.equal(await page.locator('.skdi-row').count(), 30);
      const levelFour = page.getByRole('button', { name: '4', exact: true });
      await levelFour.press('Enter');
      assert.equal(await levelFour.getAttribute('aria-pressed'), 'true');
      assert.match(await page.locator('[data-skdi-count]').textContent(), /175/);
      await page.locator('[data-skdi-query]').fill('Kejang demam sederhana');
      assert.equal(await page.locator('.skdi-row').count(), 1);
      await page.locator('.skdi-row select').selectOption('done');
      assert.equal(await page.locator('[data-skdi-done]').textContent(), '1');
      await page.reload();
      await total('736');
      assert.equal(await page.locator('[data-skdi-done]').textContent(), '1');
      await edition.selectOption('2024');
      await page.waitForFunction(() => document.querySelector('[data-skdi-done]')?.textContent === '1');
      const filterToggle = page.getByRole('button', { name: 'Filter', exact: true });
      if (width === 360) {
        assert.ok(await page.getByLabel('Sistem organ').isHidden());
        await filterToggle.press('Enter');
        assert.equal(await filterToggle.getAttribute('aria-expanded'), 'true');
      }
      await page.getByRole('button', { name: '4', exact: true }).click();
      await page.getByLabel('Sistem organ').selectOption('Sistem Saraf');
      await page.locator('[data-skdi-status]').selectOption('done');
      await page.getByLabel('Cari penyakit').fill('demam');
      assert.equal(await page.locator('.skdi-row').count(), 1);
      if (width === 360) {
        await filterToggle.click();
        assert.equal(await filterToggle.getAttribute('aria-expanded'), 'false');
        await page.getByLabel('Sistem organ').waitFor({ state: 'hidden', timeout: 2000 });
        assert.equal(await page.locator('.skdi-row').count(), 1);
      }
      const levelColors = await page.locator(
        'button[data-skdi-level="4"], .skdi-row .skdi-level, .skdi-competency-card[data-level="4"] .skdi-competency-number'
      ).evaluateAll(nodes => nodes.map(node => getComputedStyle(node).backgroundColor));
      assert.equal(levelColors.length, 3);
      assert.equal(new Set(levelColors).size, 1);
      await page.locator('.skdi-row select').selectOption('new');
      assert.equal(await page.locator('[data-skdi-done]').textContent(), '0');
      const legend = page.locator('.skdi-competency-grid');
      assert.equal(await legend.locator('.skdi-competency-card').count(), 6);
      for (const level of ['4','3B','3A','2','1','3']) {
        assert.ok(await legend.locator('[data-level="' + level + '"]').isVisible());
      }
      assert.equal(await page.locator('.skdi-source-note').evaluate(el => el.open), false);
      await page.locator('.skdi-source-note summary').click();
      assert.equal(await page.locator('.skdi-source-note').evaluate(el => el.open), true);
      assert.match(await page.locator('.skdi-source-note p:visible').first().textContent(), /193\/KKI/);
      await checkWidth(page, 'Database SKDI', width);
      console.log('PASS SKDI: SPA, filters, pagination, persistent progress, mobile width');
    } finally { await page.close(); }
  }
}

async function checkStudyDesign(browser, width) {
  const mobile = width < 700;
  const height = mobile ? 360 : 900;
  const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(base + '/ruang-belajar/materi/');
    await page.evaluate(() => document.fonts.ready);
    await page.locator('[data-agenda-clock]').waitFor();
    const picker = page.locator('.study-block-picker');
    const trigger = picker.locator('summary');
    const panel = picker.locator('.study-picker-panel');
    const close = page.getByRole('button', { name: 'Tutup pemilih blok' });
    const layout = () => page.locator('.study-editorial-hero h1, [aria-labelledby="study-features-title"], [data-study-next]')
      .evaluateAll(elements => elements.map(element => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y + window.scrollY, width, height];
      }));
    const closed = await layout();
    await trigger.press('Enter');
    await close.waitFor();
    await page.waitForFunction(() => document.activeElement.matches('[data-close-block-picker]'));
    assert.deepEqual(await layout(), closed, 'opening the block picker shifted the page');
    const bounds = await panel.boundingBox();
    if (mobile) {
      assert.equal(bounds.y + bounds.height, height);
      assert.ok(await panel.evaluate(element => element.scrollHeight > element.clientHeight));
      await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Metodologi Penelitian II');
    } else {
      const button = await trigger.boundingBox();
      assert.ok(Math.abs(bounds.x + bounds.width - button.x - button.width) < 1);
      assert.ok(bounds.x + bounds.width <= width);
      assert.ok(bounds.y >= button.y + button.height);
    }
    await page.keyboard.press('Escape');
    assert.ok(await panel.isHidden());
    assert.ok(await trigger.evaluate(element => document.activeElement === element));
    await trigger.press('Enter');
    await close.click();
    assert.ok(await panel.isHidden());
    assert.ok(await trigger.evaluate(element => document.activeElement === element));
    await trigger.press('Enter');
    await panel.waitFor();
    await page.mouse.click(2, 2);
    assert.ok(await panel.isHidden());
    assert.deepEqual(await layout(), closed);
    assert.ok(await trigger.evaluate(element => document.activeElement === element));

    await page.locator('#dukungan > summary').click();
    const support = page.getByRole('region', { name: 'Dukung Ruang Belajar' });
    const posterDialog = page.getByRole('dialog', { name: 'Traktir kopi via QRIS' });
    const posterLink = support.getByRole('link', { name: 'Traktir kopi via QRIS' });
    const preview = support.getByRole('link', { name: 'Buka poster QRIS' });
    assert.equal(await preview.isVisible(), !mobile);
    await posterLink.press('Enter');
    await posterDialog.waitFor();
    await page.waitForFunction(() => document.querySelector('[data-qris-poster]').naturalWidth === 1135);
    const poster = await posterDialog.locator('img').boundingBox();
    assert.ok(Math.abs(poster.width / poster.height - 1135 / 1600) < 0.01);
    await page.keyboard.press('Escape');
    await posterDialog.waitFor({ state: 'hidden' });
    assert.ok(await posterLink.evaluate(element => document.activeElement === element));
    if (!mobile) {
      await preview.click();
      await posterDialog.getByRole('button', { name: 'Tutup poster QRIS' }).click();
      await posterDialog.waitFor({ state: 'hidden' });
      assert.ok(await preview.evaluate(element => document.activeElement === element));
    }
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async url => { window.sharedStudyUrl = url; },
      } });
    });
    const share = support.getByRole('button', { name: 'Bagikan Ruang Belajar' });
    await share.click();
    await support.getByText('Tautan Ruang Belajar disalin.').waitFor();
    assert.equal(await page.evaluate(() => window.sharedStudyUrl), base + '/ruang-belajar/');
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'share', { configurable: true,
        value: async data => { window.nativeStudyShare = data; } });
    });
    await share.click();
    assert.deepEqual(await page.evaluate(() => window.nativeStudyShare),
      { title: 'Ruang Belajar', url: base + '/ruang-belajar/' });
    await checkWidth(page, 'Dukungan Ruang Belajar', width);

    const materials = page.getByRole('region', { name: 'Materi blok', exact: true });
    const materialPanels = materials.locator('.study-material-disclosures');
    const measurePanels = () => materialPanels.evaluate(container => {
      const box = element => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        return { left, right, top, bottom };
      };
      return {
        container: box(container),
        priorities: box(container.querySelector('.study-exam-panel > summary')),
        catalogue: box(container.querySelector('#study-catalogue > summary')),
      };
    });
    const assertPanelLayout = async state => {
      const { container, priorities, catalogue } = await measurePanels();
      assert.ok(catalogue.top >= priorities.bottom - 1, state + ' keeps Prioritas Ujian above Katalog Kuliah');
      for (const panel of [priorities, catalogue]) {
        assert.ok(Math.abs(panel.left - container.left) < 1 && Math.abs(panel.right - container.right) < 1,
          state + ' keeps both summaries full width');
      }
    };
    await assertPanelLayout('Closed');
    for (const selector of ['.study-exam-panel', '#study-catalogue']) {
      const panel = materialPanels.locator(selector);
      const summary = panel.locator(':scope > summary');
      await summary.press('Enter');
      assert.equal(await panel.evaluate(element => element.open), true);
      await assertPanelLayout(selector + ' open');
      await summary.press('Enter');
      assert.equal(await panel.evaluate(element => element.open), false);
      await assertPanelLayout(selector + ' closing');
      await panel.evaluate(async element => {
        await Promise.allSettled(element.getAnimations({ subtree: true }).map(animation => animation.finished));
      });
      await assertPanelLayout(selector + ' closed');
    }
    const chapters = materials.locator('.study-module-chapters');
    await chapters.locator('summary').press('Enter');
    assert.ok(await chapters.locator('ol a').first().isVisible());
    const pdf = materials.getByRole('link', { name: /Pratinjau PDF/ });
    const download = materials.getByRole('link', { name: 'Unduh PDF' });
    assert.equal(await pdf.getAttribute('target'), '_blank');
    assert.equal(await pdf.getAttribute('href'), await download.getAttribute('href'));
    const previewResponse = await page.request.get(new URL(await pdf.getAttribute('href'), base).href);
    assert.ok(previewResponse.ok());
    assert.match(previewResponse.headers()['content-type'], /application\/pdf/);
    const chapterLinks = chapters.locator('ol a');
    const chapterCount = await chapterLinks.count();
    assert.ok(chapterCount > 0);
    for (const chapter of await chapterLinks.all()) {
      const pageNumber = await chapter.locator('.meta').textContent();
      assert.match(pageNumber, /^hlm\. [1-9]\d*$/);
      assert.equal(await chapter.getAttribute('href'), await pdf.getAttribute('href') + '#page=' + pageNumber.slice(5));
      assert.ok(await chapter.evaluate(link => link.clientWidth >= link.scrollWidth && link.offsetHeight >= 44));
    }
    const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
    assert.match(file.suggestedFilename(), /\.pdf$/);
    assert.equal(await page.locator('#sumber-belajar .study-resource-grid a[href^="https://phasemed.id/"]').count(), 2);

    await page.getByRole('region', { name: 'Fitur Ruang Belajar' })
      .getByRole('link', { name: /^Belajar OSCE\b/ }).click();
    await page.getByRole('heading', { name: 'Belajar OSCE' }).waitFor();
    await checkWidth(page, 'Belajar OSCE', width);
    const semesterDropdown = page.locator('[data-osce-semester-picker]');
    const semesterSummary = semesterDropdown.locator('> summary');
    assert.match(await semesterSummary.textContent(), /Semester 5/);
    await semesterSummary.click();
    const semesterButton = number => page.getByRole('button', { name: 'Semester ' + number });
    const visibleBlocks = page.locator('[data-osce-semester]:visible [data-osce-block]');
    const pickerUrl = base + '/ruang-belajar/belajar-osce/';
    assert.equal(await semesterButton(5).getAttribute('aria-pressed'), 'true');
    assert.equal(await visibleBlocks.getByRole('link').count(), 3);
    assert.equal(await page.locator('[data-study-osce] iframe, [data-osce-block] ol').count(), 0);
    for (const semester of [2, 3, 4, 6, 7]) {
      assert.ok(await semesterButton(semester).isDisabled());
      assert.match(await semesterButton(semester).textContent(), /Segera hadir/);
      assert.equal(await semesterButton(5).getAttribute('aria-pressed'), 'true');
      assert.equal(await visibleBlocks.getByRole('link').count(), 3);
    }
    await page.keyboard.press('Escape');
    assert.equal(await semesterDropdown.getAttribute('open'), null);
    await page.goto(pickerUrl + 'ksi-1/');
    await page.getByRole('heading', { name: 'Sumber belajar' }).waitFor();
    assert.equal(await page.getByRole('link', { name: 'Buka halaman modul' }).getAttribute('href'),
      '/dokumen/modul-skill-lab-4-ksi-2026.pdf#page=12');
    assert.equal(await page.getByRole('link', { name: 'Buka atlas efloresensi' }).getAttribute('href'),
      '/ruang-belajar/belajar-osce/ksi-1/atlas-efloresensi/');
    await page.getByRole('link', { name: 'Belajar OSCE', exact: true }).click();
    await page.getByRole('heading', { name: 'Belajar OSCE' }).waitFor();

    for (const [id, topicCount] of [['kms', 3], ['knp', 3], ['ksi', 4]]) {
      const moduleUrl = base + '/modul/osce-' + id + '.html';
      await visibleBlocks.and(page.locator('[data-osce-block="' + id + '"]')).getByRole('link').press('Enter');
      await page.waitForURL(moduleUrl);
      const tabs = page.locator('.topic-tab');
      await tabs.first().waitFor();
      assert.equal(await tabs.count(), topicCount);
      await tabs.last().press('Enter');
      assert.equal(await tabs.last().getAttribute('aria-pressed'), 'true');
      await tabs.first().press('Enter');
      await page.getByRole('button', { name: 'Tandai Semua 2' }).click();
      await page.locator('#scorePercent').getByText('100%', { exact: true }).waitFor();
      await page.goto(pickerUrl + '?blok=' + id);
      await page.waitForURL(moduleUrl);
      await page.locator('#scorePercent').getByText('100%', { exact: true }).waitFor();
      if (id === 'kms') {
        await page.getByRole('button', { name: /Dasar-Dasar Bedah/ }).click();
        if (mobile) await page.getByRole('button', { name: /Ringkasan Materi Inti/ }).click();
        const image = page.getByRole('button', { name: /Pinset Anatomis/ }).first();
        await image.scrollIntoViewIfNeeded();
        await image.press('Enter');
        const dialog = page.getByRole('dialog', { name: 'Perbesar Gambar' });
        await dialog.waitFor();
        await page.keyboard.press('Escape');
        await dialog.waitFor({ state: 'hidden' });
        await tabs.first().press('Enter');
      }
      if (id === 'ksi') {
        const atlasButton = page.getByRole('link', { name: 'Buka atlas efloresensi', exact: true });
        await tabs.nth(1).press('Enter');
        assert.ok(await atlasButton.isHidden());
        await tabs.first().press('Enter');
        assert.ok(await atlasButton.isVisible());
        assert.equal(await page.locator('.ukk-card').count(), 20);
        await page.locator('[data-ukk-filter="primer"]').click();
        assert.equal(await page.locator('.ukk-card').count(), 12);
        await page.locator('[data-ukk-filter="all"]').click();
        await page.getByRole('link', { name: 'Buka atlas efloresensi' }).press('Enter');
        await page.getByRole('heading', { name: 'Atlas efloresensi', exact: true }).waitFor();
        await page.waitForLoadState('load');
        await checkWidth(page, 'Atlas efloresensi', width);
        assert.deepEqual(await page.locator('.ksi-atlas-grid').evaluateAll(grids => grids.map(grid => grid.children.length)), [10, 2, 8]);
        assert.equal(await page.locator('#atlas-primer h3').last().textContent(), 'Purpura');
        assert.deepEqual(await page.locator('#atlas-pembanding h3').allTextContents(), ['Patch', 'Angioedema']);
        const primer = page.locator('#atlas-primer');
        assert.match(await primer.locator('li').filter({has: page.getByRole('heading', {name:'Papul', exact:true})}).textContent(), /< 0,5 cm/);
        assert.equal(await primer.getByText(/> 0,5 cm/).count(), 3);
        assert.deepEqual(await page.locator('.ksi-atlas-tips dt').allTextContents(), ['Anamnesis', 'Pemeriksaan', 'Palpasi']);
        assert.equal(await primer.locator('.ksi-atlas-grid').evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length), mobile ? 2 : 4);
        await page.waitForFunction(() => [...document.querySelectorAll('.ksi-atlas-grid use')].every(use => use.getBBox().width > 0));
        await page.getByRole('link', { name: 'Anamnesis kulit dan interpretasi UKK' }).click();
        await tabs.first().waitFor();
        await page.locator('.ukk-grid').first().waitFor({ state: 'attached' });
      }
      await page.getByRole('button', { name: 'Reset Topik' }).click();
      await page.locator('#scorePercent').getByText('0%', { exact: true }).waitFor();
      await checkWidth(page, 'Modul ' + id, width);
      await page.getByRole('link', { name: 'Belajar OSCE', exact: true }).click();
      await page.waitForURL(pickerUrl + '?semester=5');
      assert.equal(await visibleBlocks.getByRole('link').count(), 3);
    }

    await page.goto(base + '/ruang-belajar/latihan-soal/');
    await page.getByRole('heading', { name: 'Latihan Soal & CBT', exact: true }).waitFor();
    const packageOption = page.locator('#metpen-package option:checked');
    const packageLabel = () => packageOption.getAttribute('data-label');
    const confirmAction = () => page.locator('#metpen-confirm-accept').click();
    assert.equal(await packageLabel(), 'UAS Metodologi Penelitian II');
    const url = await packageOption.getAttribute('data-bank');
    let bank = await (await page.request.get(new URL(url, base).href)).json();
    const options = page.locator('#metpen-options label');
    const feedback = page.locator('#metpen-explanation');
    const currentQuestion = async () => {
      const text = await page.locator('#metpen-question').textContent();
      const optionsText = await options.locator('span:nth-child(3)').allTextContents();
      const question = bank.questions.find(row => row.question === text &&
        JSON.stringify(row.options) === JSON.stringify(optionsText));
      assert.ok(question, 'question is present in selected package');
      return question;
    };
    await page.getByRole('button', { name: 'Mulai Latihan' }).click();
    const question = await currentQuestion();
    const incorrect = (question.correct + 1) % question.options.length;
    const questionHeading = page.locator('#metpen-question');
    assert.equal(await page.locator('.metpen-keyboard-hint').isVisible(), !mobile);
    if (mobile) {
      await questionHeading.press('1');
      assert.equal(await page.locator('#metpen-options input:checked').count(), 0);
      await questionHeading.press('Space');
      assert.equal((await currentQuestion()).id, question.id);
      await options.nth(incorrect).click();
    } else {
      await page.keyboard.press(String(incorrect + 1));
      assert.ok(await options.nth(incorrect).locator('input').isChecked());
    }
    assert.equal(await options.nth(incorrect).getAttribute('data-answer'), 'wrong');
    assert.equal(await options.nth(question.correct).getAttribute('data-answer'), 'correct');
    const background = locator => locator.evaluate(element => getComputedStyle(element).backgroundColor);
    assert.equal(await background(options.nth(incorrect)), await background(feedback));
    assert.equal(await background(options.nth(question.correct)), await background(feedback.locator('.metpen-correct-key')));
    assert.ok(await feedback.getByText(/Jawaban kamu salah/).isVisible());
    assert.equal(await feedback.locator('.metpen-correct-key').textContent(), '✓ Jawaban benar ' + 'ABCDE'[question.correct] + ' · ' + question.options[question.correct]);
    await checkExplanation(feedback, question.explanation);
    await checkWidth(page, 'Pembahasan jawaban salah', width);
    if (mobile) await page.getByRole('button', { name: 'Soal berikutnya' }).click();
    else {
      await page.keyboard.press(String(question.correct + 1));
      assert.ok(await options.nth(incorrect).locator('input').isChecked());
      await page.keyboard.press('ArrowRight');
    }
    const next = await currentQuestion();
    assert.notEqual(next.id, question.id);
    await options.nth(next.correct).click();
    assert.ok(await feedback.isVisible());
    assert.ok(await feedback.getByText(/Jawaban kamu salah/).isHidden());
    assert.equal(await options.nth(next.correct).getAttribute('data-answer'), 'correct');

    const change = page.getByRole('button', { name: 'Ganti paket/mode' });
    await change.click();
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement.id === 'metpen-setup-open');
    await change.click();
    await confirmAction();
    await page.getByRole('radio', { name: /Simulasi CBT/ }).check();
    await page.getByRole('button', { name: 'Mulai Simulasi CBT' }).click();
    if (mobile) await options.first().click();
    else {
      await page.keyboard.press('1');
      assert.ok(await options.first().locator('input').isChecked());
      await questionHeading.press('ArrowRight');
      assert.match(await page.locator('#metpen-position').textContent(), /^Soal 2 /);
      await page.locator('#metpen-numbers button').last().click();
      const lastPosition = await page.locator('#metpen-position').textContent();
      await questionHeading.press('ArrowRight');
      assert.equal(await page.locator('#metpen-position').textContent(), lastPosition);
    }
    assert.ok(await feedback.isHidden());
    assert.equal(await page.locator('#metpen-options [data-answer]').count(), 0);
        await page.getByRole('button', { name: 'Selesai & lihat hasil' }).click();
        await confirmAction();
    await page.locator('#metpen-complete').getByRole('button', { name: 'Lihat hasil' }).click();
    await page.getByRole('button', { name: /^Semua \(/ }).click();
    await page.locator('#metpen-review summary').first().click();
    assert.ok(await page.locator('#metpen-review').getByText(/^Kunci /).first().isVisible());

    await page.getByRole('button', { name: 'Latihan baru' }).click();
    const block = page.getByLabel('Blok atau mata kuliah');
    await block.selectOption('ksi');
    await page.getByText('34 soal', { exact: true }).waitFor();
    assert.equal(await packageLabel(), 'Farmakologi');
    assert.deepEqual(await page.locator('#metpen-package option').evaluateAll(options => options.map(option => option.dataset.label)),
      ['UB 2023', 'UB 2022', 'UB 2021', 'Farmakologi', 'Ilmu Penyakit Mata', 'Ilmu Bedah', 'Ujian Praktikum Patologi Anatomi (Prediksi)', 'Ujian Praktikum Patologi Anatomi (Mantap)', 'Pretest Praktikum Patologi Anatomi (Prediksi)', 'Praktikum Parasitologi', 'Parasitologi (Teori)', 'Ilmu Penyakit Kulit dan Kelamin']);
    assert.equal(await page.locator('#metpen-session-time').textContent(), '34 menit');
    assert.ok(await page.locator('#metpen-deck').isHidden());
    bank = await (await page.request.get(new URL(await packageOption.getAttribute('data-bank'), base).href)).json();
    assert.equal(bank.questions.length, 34);
    await page.getByRole('radio', { name: /^Latihan/ }).check();
    await page.getByRole('button', { name: 'Mulai Latihan' }).click();
    const farmakologiQuestion = await currentQuestion();
    await options.nth(farmakologiQuestion.correct).click();
    await checkExplanation(feedback, farmakologiQuestion.explanation);
    await page.reload();
    await page.getByRole('button', { name: 'Lanjutkan sesi' }).click();
    assert.equal((await currentQuestion()).id, farmakologiQuestion.id);
    assert.ok(await feedback.isVisible());
    await checkWidth(page, 'Farmakologi', width);
    await page.getByRole('button', { name: 'Ganti paket/mode' }).click();
    await confirmAction();
    for (const [id, label, count] of [
      ['ksi-mata', 'Ilmu Penyakit Mata', 42],
      ['ksi-bedah', 'Ilmu Bedah', 48],
      ['ksi-praktikum-pa', 'Ujian Praktikum Patologi Anatomi (Prediksi)', 20],
      ['ksi-uprak-pa', 'Ujian Praktikum Patologi Anatomi (Mantap)', 20],
      ['ksi-pretest-pa', 'Pretest Praktikum Patologi Anatomi (Prediksi)', 10],
      ['ksi-parasitologi', 'Praktikum Parasitologi', 30],
      ['ksi-parasitologi-teori', 'Parasitologi (Teori)', 30],
      ['ksi-kulit-kelamin', 'Ilmu Penyakit Kulit dan Kelamin', 40],
    ]) {
      await page.getByLabel('Paket ujian').selectOption(id);
      await page.locator('#metpen-session-count').filter({ hasText: new RegExp('^' + count + ' soal$') }).waitFor();
      assert.equal(await packageLabel(), label);
      bank = await (await page.request.get(new URL(await packageOption.getAttribute('data-bank'), base).href)).json();
      assert.equal(bank.questions.length, count);
      if (id === 'ksi-parasitologi') {
        const images = new Set(bank.questions.map(question => question.image));
        assert.equal(images.size, 30);
        for (const image of images) assert.ok(image?.startsWith('/quiz-images/ksi/parasitologi-'));
      }
      const practice = id === 'ksi-mata' || id === 'ksi-kulit-kelamin';
      await page.getByRole('radio', { name: practice ? /^Latihan/ : /Simulasi CBT/ }).check();
      await page.getByRole('button', { name: practice ? 'Mulai Latihan' : 'Mulai Simulasi CBT' }).click();
      const media = page.locator('#metpen-question-media');
      if (id === 'ksi-kulit-kelamin') {
        assert.ok(await media.isHidden());
        await page.getByRole('button', { name: 'Soal berikutnya' }).click();
      }
      const questionWithImage = await currentQuestion();
      await page.waitForFunction(() => document.querySelector('#metpen-question-media img')?.naturalWidth > 0);
      assert.equal(await media.locator('img').getAttribute('src'), questionWithImage.image);
      assert.equal(await media.locator('figcaption').count(), 0);
      await options.nth(questionWithImage.correct).click();
      if (practice) {
        await media.getByText(questionWithImage.imageCaption, { exact: true }).waitFor();
        await checkExplanation(feedback, questionWithImage.explanation);
        await checkWidth(page, label, width);
        await page.getByRole('button', { name: 'Ganti paket/mode' }).click();
        await confirmAction();
      } else {
        assert.ok(await feedback.isHidden());
        assert.equal(await media.locator('figcaption').count(), 0);
        await page.getByRole('button', { name: 'Selesai & lihat hasil' }).click();
        await confirmAction();
        await page.locator('#metpen-complete').getByRole('button', { name: 'Lihat hasil' }).click();
        await page.getByRole('button', { name: /^Semua \(/ }).click();
        assert.equal(await page.locator('#metpen-review summary').count(), count);
        await page.locator('#metpen-review summary').first().click();
        assert.ok(await page.locator('#metpen-review').getByText(questionWithImage.imageCaption, { exact: true }).first().isVisible());
        await page.getByRole('button', { name: 'Latihan baru' }).click();
      }
    }
    for (const [year, count] of [[2021, 45], [2022, 86], [2023, 139]]) {
      await page.getByLabel('Paket ujian').selectOption('ksi-ub-' + year);
      await page.getByText(count + ' soal', { exact: true }).waitFor();
      assert.equal(await packageLabel(), 'UB ' + year);
      bank = await (await page.request.get(new URL(await packageOption.getAttribute('data-bank'), base).href)).json();
      assert.equal(bank.questions.length, count);
      const practice = year !== 2023;
      await page.getByRole('radio', { name: practice ? /^Latihan/ : /Simulasi CBT/ }).check();
      await page.getByRole('button', { name: practice ? 'Mulai Latihan' : 'Mulai Simulasi CBT' }).click();
      const question = await currentQuestion();
      assert.equal(await options.count(), question.options.length);
      await options.nth(question.correct).click();
      if (practice) {
        await checkExplanation(feedback, question.explanation);
        await checkWidth(page, 'UB ' + year, width);
        await page.getByRole('button', { name: 'Ganti paket/mode' }).click();
        await confirmAction();
      } else {
        assert.ok(await feedback.isHidden());
        await page.getByRole('button', { name: 'Selesai & lihat hasil' }).click();
        await confirmAction();
        await page.locator('#metpen-complete').getByRole('button', { name: 'Lihat hasil' }).click();
        await page.getByRole('button', { name: /^Semua \(/ }).click();
        assert.equal(await page.locator('#metpen-review summary').count(), count);
        await page.getByRole('button', { name: 'Latihan baru' }).click();
      }
    }
    await block.selectOption('metpen');
    await page.getByRole('button', { name: 'Lihat hasil sebelumnya' }).waitFor();
    assert.equal(await packageLabel(), 'UAS Metodologi Penelitian II');
    assert.deepEqual(errors, []);
    console.log('PASS ' + width + ' px: block picker, direct OSCE modules, practice feedback and CBT reveal');
  } finally {
    await page.close();
  }
}

async function checkPrescriptions(browser) {
  for (const width of [320, 360, 1440]) {
    const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width, height: 800 }, isMobile: width < 768, hasTouch: width < 768, reducedMotion: 'reduce' });
    try {
      await page.goto(base + '/ruang-belajar/resep/');
      assert.equal(await page.getByRole('heading', { level: 1 }).textContent(), 'Resep Penyakit');
      assert.match(await page.locator('.resep-disclaimer').textContent(), /bukan pengganti pertimbangan klinis/);
      for (const [system, count] of [['mata', 4], ['tht', 5], ['kulit', 6], ['neuropsikiatri', 10], ['muskuloskeletal', 10]]) {
        assert.equal(await page.locator('#resep-' + system + ' .resep-list summary').count(), count, system);
      }
      assert.equal(await page.locator('.resep-list summary').filter({ hasText: /^Blefaritis/ }).count(), 0, 'Blefaritis tanpa sumber tidak boleh tayang');
      assert.match(await page.locator('#resep-tht summary').filter({ hasText: /^Sinusitis/ }).textContent(), /SKDI 3A/);
      const filter = page.locator('[data-recipe-filter]');
      const search = filter.getByRole('searchbox');
      const skin = filter.getByRole('button', { name: 'Kulit 6', exact: true });
      await skin.press('Enter');
      assert.equal(await skin.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.resep-results section:visible').count(), 1);
      await filter.getByRole('button', { name: 'Buka semua', exact: true }).press('Enter');
      assert.equal(await page.locator('.resep-results details[open]').count(), 6);
      await filter.getByRole('button', { name: 'Tutup semua', exact: true }).press('Enter');
      assert.equal(await page.locator('.resep-results details[open]').count(), 0);
      await filter.getByRole('button', { name: 'Reset', exact: true }).press('Enter');
      await search.fill('glaukoma 3b');
      assert.match(await filter.getByRole('status').textContent(), /1 dari 35/);
      assert.equal(await page.locator('#resep-mata summary:visible').count(), 1);
      await filter.getByRole('button', { name: 'Reset', exact: true }).press('Enter');
      const card = page.locator('.resep-list details').filter({ has: page.locator('summary', { hasText: /^Impetigo/ }) });
      if (width === 1440) {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        assert.equal(await card.evaluate(el => getComputedStyle(el, '::details-content').transitionProperty),
          'none', 'recipe details must not animate their content layout');
        await card.locator('summary').press('Enter');
        assert.equal(await card.evaluate(el => el.open), true);
        await card.locator('summary').press('Enter');
        assert.equal(await card.evaluate(el => el.open), false);
        assert.ok(await card.locator('.resep-review-banner').isHidden(), 'collapsed recipe content must be hidden');
      }
      await card.locator('summary').press('Enter');
      assert.ok(await card.locator('.resep-review-banner').isVisible(), 'status tinjauan terlihat di indeks');
      assert.ok(await card.locator('.resep-rx').first().isVisible());
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
          writeText: async text => { window.copiedRecipe = text; },
        } });
      });
      await card.getByRole('button', { name: 'Salin resep' }).first().press('Enter');
      await card.getByRole('button', { name: 'Resep disalin' }).first().waitFor();
      assert.match(await page.evaluate(() => window.copiedRecipe), /^R\//);
      if (width < 768) {
        const doses = card.locator('.resep-dose');
        assert.equal(await doses.locator('.resep-field-label').count(), await doses.count());
        assert.ok(await doses.first().locator('.resep-field-label').evaluate(el => el.offsetHeight >= 12));
        const links = await card.locator('.resep-source li > a').evaluateAll(items =>
          items.map(link => link.getBoundingClientRect().height));
        assert.ok(links.every(height => height >= 44), 'recipe source links must remain comfortable touch targets');
      }
      await card.getByRole('link', { name: /^Buka halaman Impetigo/ }).click();
      await page.waitForURL('**/resep/impetigo/');
      const banner = await page.locator('.resep-review-banner').boundingBox();
      const firstDose = await page.locator('.resep-regimen').first().boundingBox();
      assert.ok(banner && firstDose && banner.y < firstDose.y, 'peringatan status tampil sebelum dosis');
      assert.equal(await page.getByRole('heading', { level: 1 }).count(), 1);
      assert.ok(await page.locator('.resep-rx').first().isVisible());
      assert.match(await page.locator('.resep-disclaimer').textContent(), /pedoman terbaru/);
      assert.equal(await page.getByRole('link', { name: /Latihan soal terkait/ }).getAttribute('href'),
        '/ruang-belajar/latihan-soal/?blok=ksi&paket=ksi-kulit-kelamin');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(overflow <= 0, 'resep detail overflows by ' + overflow + ' px at ' + width);
      for (const box of await page.locator('.resep-drugs li, .resep-rx li').all()) {
        const { right } = await box.evaluate(element => element.getBoundingClientRect().toJSON());
        assert.ok(right <= width, 'resep text must stay inside the viewport at ' + width);
      }
      await page.goto(base + '/ruang-belajar/resep/tinea/');
      assert.equal(await page.locator('.resep-regimen').count(), 7);
      if (width === 1440) {
        await page.goto(base + '/ruang-belajar/resep/tetanus/');
        await page.getByRole('heading', { name: 'Tetanus', exact: true }).waitFor();
        assert.match(await page.locator('.resep-review-banner').textContent(), /bahan kuliah/);
        assert.equal(await page.getByRole('link', { name: /CDC.*Pencegahan tetanus/ }).count(), 1);
        assert.equal(await page.locator('.resep-rx').count(), 0);
        await page.goto(base + '/ruang-belajar/resep/gout-arthritis/');
        assert.ok(await page.locator('.resep-rx code').count() > 0);
        assert.match(await page.locator('.resep-source').textContent(), /Ditambahkan 26 Desember 2026/);
      }
      await page.goto(base + '/ruang-belajar/resep/otitis-eksterna/');
      assert.equal(await page.getByRole('link', { name: /Latihan soal terkait/ }).count(), 0);
      assert.match(await page.locator('.resep-source').textContent(), /belum tersedia/);
    } finally {
      await page.close();
    }
  }
  console.log('PASS Resep Penyakit: indeks, detail, disclaimer permanen, tautan latihan soal, dan layar 320/360/1440 px');
}

async function checkKnpPretest(browser) {
  for (const width of [360, 1440]) {
    const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width, height: 800 }, isMobile: width < 768, hasTouch: width < 768, reducedMotion: 'reduce' });
    try {
      await page.goto(base + '/ruang-belajar/latihan-soal/?blok=knp&paket=knp-pretest-skill');
      await page.locator('#metpen-session-count').getByText('25 soal', { exact: true }).waitFor();
      assert.equal(await page.getByLabel('Blok atau mata kuliah').inputValue(), 'knp');
      assert.equal(await page.locator('#metpen-package option:checked').getAttribute('data-label'), 'Pretest Skill Lab Neuropsikiatri');
      assert.deepEqual(await page.locator('#metpen-package option').evaluateAll(options => options.map(option => option.value)), ['knp-ub-2024', 'knp-ub-2022', 'knp-ub-2021', 'knp-pretest-skill']);
      assert.deepEqual(await page.locator('#metpen-package optgroup').evaluateAll(groups => groups.map(group => group.label)), ['Ujian blok', 'Pretest']);
      for (const [year, size, scored, discussions] of [[2022, 160, 70, 90], [2024, 142, 118, 24]]) {
        await page.selectOption('#metpen-package', 'knp-ub-' + year);
        await page.locator('#metpen-session-count').getByText(size + ' soal', { exact: true }).waitFor();
        assert.ok(await page.locator('#metpen-recall').isHidden());
        assert.ok((await page.locator('#metpen-package-help').textContent()).includes(discussions + ' soal diskusi'));
        assert.equal(await page.locator('#metpen-session-time').textContent(), scored + ' menit');
        await checkWidth(page, 'UB Neuropsikiatri ' + year, width);
        await page.click('#metpen-start');
        await page.locator('#metpen-question').waitFor();
        const numbers = page.locator('#metpen-numbers button');
        assert.equal(await numbers.count(), size);
        const discussion = page.locator('#metpen-numbers button[aria-label*="diskusi"]');
        assert.equal(await discussion.count(), discussions);
        if (await page.locator('#metpen-list-open').isVisible()) await page.click('#metpen-list-open');
        await discussion.first().click();
        assert.equal(await page.locator('#metpen-options input').count(), 0);
        await page.getByRole('button', { name: 'Lihat Pembahasan', exact: true }).click();
        await page.locator('#metpen-explanation').waitFor();
        await page.click('#metpen-finish');
        await page.click('#metpen-confirm-accept');
        await page.locator('#metpen-score').waitFor();
        assert.equal(await page.locator('#metpen-score').textContent(), '0/' + scored + ' · 0%');
        assert.equal(await page.locator('#metpen-review details').count(), scored);
        await page.goto(base + '/ruang-belajar/latihan-soal/?blok=knp&paket=knp-pretest-skill');
        await page.locator('#metpen-session-count').getByText('25 soal', { exact: true }).waitFor();
      }
      await page.selectOption('#metpen-package', 'knp-pretest-skill');
      await page.locator('#metpen-session-count').getByText('25 soal', { exact: true }).waitFor();
      await page.getByRole('radio', { name: /^Latihan/ }).check();
      await page.getByRole('button', { name: 'Mulai Latihan' }).click();
      const options = page.locator('#metpen-options label');
      const bank = await (await page.request.get(new URL(await page.locator('#metpen-package option:checked').getAttribute('data-bank'), base).href)).json();
      assert.equal(bank.questions.length, 25);
      const text = await page.locator('#metpen-question').textContent();
      const optionsText = await options.locator('span:nth-child(3)').allTextContents();
      const question = bank.questions.find(row => row.question === text &&
        JSON.stringify(row.options) === JSON.stringify(optionsText));
      assert.ok(question, 'question must come from the Pretest bank');
      await options.nth(question.correct).click();
      await checkExplanation(page.locator('#metpen-explanation'), question.explanation);
      await checkWidth(page, 'Pretest Neuropsikiatri', width);
    } finally {
      await page.close();
    }
  }
  console.log('PASS Pretest Skill Lab Neuropsikiatri: tautan langsung, paket 25 soal, latihan, pembahasan, dan layar 360/1440 px');
}

async function checkAuditWave1(browser) {
  const tablet = await newPageWithStudyUpdateDismissed(browser, { viewport: { width: 768, height: 1024 } });
  try {
    await tablet.goto(base + '/');
    const icons = tablet.locator('.faisal-intro p a img');
    assert.equal(await icons.count(), 5);
    assert.ok(await icons.evaluateAll(images => images.every(img => img.naturalWidth > 0 && img.alt === '')));
    assert.equal(await tablet.locator('.editorial-journal-list a').count(), 3);
    await checkWidth(tablet, 'Beranda 768', 768);
  } finally {
    await tablet.close();
  }
  const desktop = await newPageWithStudyUpdateDismissed(browser, { viewport: { width: 1280, height: 800 } });
  try {
    await desktop.goto(base + '/ruang-belajar/latihan-soal/?blok=knp&paket=knp-pretest-skill&mode=practice');
    await desktop.getByRole('button', { name: 'Mulai Latihan' }).click();
    await desktop.locator('#metpen-question').click();
    assert.equal(await desktop.evaluate(() => document.activeElement === document.body || !document.activeElement.closest('input')), true);
    await desktop.keyboard.press('2');
    assert.equal(await desktop.locator('#metpen-options input:checked').count(), 1, 'pintasan 2 memilih opsi setelah klik teks soal');
    const printed = await newPageWithStudyUpdateDismissed(browser, { viewport: { width: 1280, height: 800 } });
    await printed.goto(base + '/journal/awal-dari-segalanya/');
    await printed.emulateMedia({ media: 'print' });
    assert.ok(await printed.locator('main h1').isVisible(), 'judul artikel tercetak');
    await printed.close();
  } finally {
    await desktop.close();
  }
  console.log('PASS gelombang 1 audit: pintasan setelah klik teks soal, judul artikel saat cetak');
}

async function checkAuditWave2(browser) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  await context.route('**/*', route => route.request().method() === 'POST' ? route.abort() : route.continue());
  await dismissStudyUpdate(context);
  const page = await context.newPage();
  try {
    const quizUrl = base + '/ruang-belajar/latihan-soal/?blok=knp&paket=knp-pretest-skill&mode=practice';
    await page.goto(quizUrl);
    await page.getByRole('button', { name: 'Mulai Latihan' }).click();
    await page.locator('#metpen-options label').first().click();
    // B-02/B-03: laporan soal dibuka di tab baru, sesi dan timer tetap di tab ini.
    await page.getByRole('button', { name: 'Laporkan soal ini' }).click();
    await page.locator('#metpen-report-reason').selectOption('Kunci salah');
    const [popup] = await Promise.all([context.waitForEvent('page'), page.getByRole('button', { name: 'Buka formulir di tab baru' }).click()]);
    await popup.waitForURL('**/ruang-belajar/#beri-masukan');
    await popup.locator('#study-feedback-message').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#metpen-quiz').isVisible(), true, 'sesi tetap di tab asal');
    assert.match(await popup.locator('#study-feedback-message').inputValue(), /Alasan: Kunci salah/);
    assert.equal(await popup.locator('#study-feedback-name').evaluate(input => input.required), false);
    await popup.waitForFunction(() => {
      const box = document.querySelector('#study-feedback-message').getBoundingClientRect();
      return box.top >= 0 && box.bottom <= innerHeight;
    });
    await popup.close();
    // B-05: sesi yang belum selesai terlihat di atas lipatan setelah refresh.
    await page.reload();
    const resume = page.getByRole('button', { name: 'Lanjutkan sesi' });
    await resume.waitFor();
    assert.ok((await resume.boundingBox()).y < 812 / 2, 'tombol lanjut sesi di bagian atas layar');
    await resume.click();
    // B-04: teks sangat besar melepas elemen menempel.
    await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
    await page.waitForFunction(() => document.querySelector('.metpen').classList.contains('is-tall-chrome'));
    const stepPosition = await page.locator('.metpen-step-bar').evaluate(node => getComputedStyle(node).position);
    assert.notEqual(stepPosition, 'fixed');
    assert.equal(await page.locator('.metpen-question-heading').evaluate(node => getComputedStyle(node).position), 'static');
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    // B-06/B-07: gambar punya dimensi dan ada pesan saat gagal dimuat.
    await page.goto(base + '/ruang-belajar/latihan-soal/?blok=ksi&paket=ksi-bedah&mode=practice');
    await page.getByRole('button', { name: 'Mulai Latihan' }).click();
    const image = page.locator('#metpen-question-media img');
    for (let i = 0; i < 12 && !(await image.count()); i++) await page.getByRole('button', { name: /Berikutnya/ }).click();
    assert.ok(await image.count(), 'paket Bedah punya soal bergambar');
    assert.ok(Number(await image.getAttribute('width')) > 0 && Number(await image.getAttribute('height')) > 0);
    await context.setOffline(true);
    await image.evaluate(node => { node.src = node.src.split('?')[0] + '?offline=' + Date.now(); });
    await page.locator('.metpen-image-error').waitFor();
    assert.ok(await page.getByRole('button', { name: 'coba lagi' }).isVisible());
    await context.setOffline(false);
  } finally {
    await context.close();
  }
  console.log('PASS gelombang 2 audit: laporan soal di tab baru, sesi tersimpan di atas, teks besar, gambar soal');
}

async function checkStudyReflow(browser) {
  const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const study = base + '/ruang-belajar/';
  let release;
  try {
    // The shortcuts and agenda links must stay put as the search and schedule become available.
    const pending = new Promise(resolve => { release = resolve; });
    await page.route(/study-agenda-[a-f0-9]+[.]json$/, async route => {
      await pending;
      await route.continue();
    }, { times: 1 });
    await page.goto(study + 'materi/', { waitUntil: 'domcontentloaded' });
    await page.locator('[data-study-next][aria-busy]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const positions = () => page.locator('.study-next-actions, .study-shortcuts-more')
      .evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().right));
    const before = await positions();
    release();
    await page.locator('[data-day-filter]').waitFor();
    const after = await positions();
    assert.equal(before.length, 2);
    assert.ok(before.every((x, i) => Math.abs(x - after[i]) < 2), 'agenda controls jumped horizontally');

    for (const [path, ready] of [['', '[data-day-filter]'], ['skdi/', '.skdi-row'], ['belajar-osce/', '.osce-semester-dropdown > summary']]) {
      if (path) await page.goto(study + path);
      await page.locator(ready).first().waitFor();
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      await page.evaluate(() => document.fonts.ready);
      for (const width of [400, 720]) {
        await page.setViewportSize({ width, height: 758 });
        await checkWidth(page, path + ' at 200% text', width);
      }
    }
    console.log('PASS study: stable agenda controls and 200% text at 400 and 720 px');
  } finally {
    release();
    await page.close();
  }
}

async function checkSimulationExpiry(browser) {
  const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width: 400, height: 758 }, reducedMotion: 'reduce' });
  try {
    // Freeze only Date. Keep the real interval active across reload and the confirmation dialog.
    const start = Date.UTC(2026, 11, 7);
    await page.clock.setFixedTime(new Date(start));
    await page.goto(base + '/ruang-belajar/latihan-soal/?blok=ksi&paket=ksi-ub-2023&mode=exam');
    await page.locator('#metpen-start[aria-disabled=false]').waitFor();
    await page.locator('#metpen-limit').selectOption('10');
    await page.locator('#metpen-start').click();
    const confirm = page.locator('#metpen-confirm-accept');
    if (await confirm.isVisible()) await confirm.click();
    const timer = page.locator('#metpen-timer');
    await timer.waitFor();
    assert.equal(await timer.textContent(), '10:00');
    const question = page.locator('#metpen-question');
    const first = await question.textContent();
    await page.locator('.metpen-option').first().click();
    await page.locator('#metpen-flag').click();
    await page.locator('#metpen-next').click();
    await page.clock.setFixedTime(new Date(start + 65000));
    await page.reload();
    await page.locator('#metpen-resume').click();
    assert.equal(await timer.textContent(), '08:55');
    assert.match(await page.locator('#metpen-position').textContent(), /^Soal 2 /);
    await page.locator('#metpen-prev').click();
    assert.equal(await question.textContent(), first);
    assert.equal(await page.locator('#metpen-flag').getAttribute('aria-pressed'), 'true');
    assert.ok(await page.locator('#metpen-options input').first().isChecked());
    assert.equal(await page.locator('#metpen-options [data-answer], #metpen-numbers [data-grade]').count(), 0);
    assert.equal(await page.locator('#metpen-explanation').textContent(), '');
    await page.locator('#metpen-finish').click();
    await page.locator('#metpen-confirm-cancel').click();
    await page.locator('#metpen-finish').click();
    await confirm.waitFor();
    await page.clock.setFixedTime(new Date(start + 600000));
    await page.locator('#metpen-timeout button').click();
    await page.locator('#metpen-score').waitFor();
    await page.locator('[data-review-filter="all"]').click();
    assert.equal(await page.locator('#metpen-review summary').count(), 10);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('study-quiz-history')).length), 1);
    console.log('PASS CBT: timer, resume, flags, hidden grading, cancellation and automatic submission');
  } finally {
    await page.close();
  }
}

async function checkStudyShell(browser) {
  for (const width of [360, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    let mode = 'guest';
    let snapshot = {revision:0, profile:null, grades:{}};
    async function account(route) {
      const req = route.request();
      if (mode === 'guest') return route.fulfill({json:{mode}});
      if (req.method() === 'GET') return route.fulfill({json:{...snapshot,mode,accountRef:'fixture'}});
      const data = req.postDataJSON();
      assert.equal(data.accountRef,'fixture');
      if (data.revision !== snapshot.revision) return route.fulfill({status:409,json:{error:'conflict'}});
      snapshot = {revision:data.revision+1,profile:data.profile,grades:data.grades};
      return route.fulfill({json:{revision:snapshot.revision}});
    }
    const endpoint = '**/api/study-account?scope=dashboard';
    await page.route(endpoint, account);
    const act = action => page.locator('[data-do="' + action + '"]:visible').first().click();
    try {
      await page.goto(base + '/ruang-belajar/');
      await page.locator('[data-v2-preview="osce"]').click();
      await page.locator('#v2PreviewPanel').getByText('Ny. Sri Wahyuni').waitFor();
      await page.locator('[data-v2-tab="1"]').click();
      await page.locator('[data-cbt="B"]').click();
      await page.locator('#v2ShowcasePanel').getByText(/Tepat!/).waitFor();
      await act('login');
      await page.getByRole('heading', { name: 'Masuk ke Ruang Belajar' }).waitFor();
      await act('guest');
      await page.getByRole('heading', { name: 'Pratinjau Ruang Belajar' }).waitFor();
      assert.equal(await page.locator('[data-unlock][disabled], .v2-locked-card[disabled]').count(), 0);
      await page.locator('[data-unlock="feature1"]').click();
      await page.getByRole('heading', { name: /Buka Belajar OSCE/ }).waitFor();
      await page.keyboard.press('Escape');
      mode = 'account';
      await page.reload();
      const form = page.locator('#profileForm');
      await form.waitFor();
      assert.equal(await form.locator('option').count(), 8);
      await form.locator('[name=username]').fill('tester');
      await form.locator('[name=uni]').fill('Universitas Contoh');
      for (const label of ['Koas','Dokter']) {
        await form.getByRole('radio', {name:label}).check();
        assert.ok(await form.locator('select').isDisabled());
      }
      await form.getByRole('button',{name:'Simpan dan lanjutkan'}).click();
      await page.locator('#greet').waitFor();
      await checkWidth(page, 'Dashboard', width);
      const saved = page.getByText('Tersimpan di akun',{exact:true});
      await saved.waitFor();
      for (let i = 0; i < 9; i++) {
        await act('feature' + i);
        const reader = page.frameLocator('#reader');
        await reader.locator('html.rb-module').waitFor();
        await reader.locator('body').evaluate(async body => {
          await body.ownerDocument.fonts.ready;
          if (!body.innerText.trim() || body.scrollWidth > body.clientWidth + 1) throw Error(body.ownerDocument.title);
        });
        if (i === 0) {
          const assets = await page.evaluate(() => performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname));
          assert.ok(assets.some(path => /^\/study-v3[.][a-f0-9]{12}[.]js$/.test(path)));
          assert.ok(assets.some(path => /^\/study-v3[.][a-f0-9]{12}[.]css$/.test(path)));
          const moduleCss = reader.locator('link[href^="/study-module."]');
          assert.match(await moduleCss.getAttribute('href'), /^\/study-module[.][a-f0-9]{12}[.]css$/);
          await page.locator('.schedule-nav [data-do="feature9"]').click();
          await reader.locator('#kuliah').waitFor();
          await page.locator('.schedule-nav [data-do="feature10"]').click();
          await reader.locator('#arsip-kelas').waitFor();
          await page.locator('.schedule-nav [data-do="feature11"]').click();
          await reader.locator('#sumber-belajar').waitFor();
        }
        if (i === 1) {
          await reader.locator('[data-osce-semester-picker] summary').waitFor();
          await reader.locator('#osce-semester-5 [data-osce-block] a').first().waitFor();
        }
        if (i === 3 && width === 360) {
          await reader.locator('[data-tab="pf"]').click();
          const table = reader.locator('.data-table-wrap:visible').first();
          await table.waitFor();
          assert.ok(await table.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
          await reader.locator('[data-tab="checklist"]').click();
          const score = await reader.locator('.score-btn:visible').first().boundingBox();
          assert.ok(score.width >= 44 && score.height >= 44);
        }
        if (i === 4) {
          assert.deepEqual(await reader.locator('.exam-stats dd').allTextContents(), ['150', '84', '56%']);
          await reader.locator('.exam-departments summary').first().click();
          await reader.locator('.exam-departments details[open] .study-topic-body').waitFor();
        }
        await act('features');
      }
      if (width === 360) await act('toggle');
      await act('account');
      await act('dark');
      await page.emulateMedia({colorScheme:'light'});
      await act('system');
      await page.locator('body:not(.dark)').waitFor();
      await page.emulateMedia({colorScheme:'dark'});
      await page.locator('body.dark').waitFor();
      if (width === 360) await act('toggle');
      await act('grade');
      await act('showCalc');
      const score = page.locator('[data-field="rows,0,2"]');
      await score.fill('87');
      await page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('?scope=dashboard'));
      await saved.waitFor();
      const second = await browser.newPage();
      try {
        await second.route(endpoint, account);
        await second.goto(base + '/ruang-belajar/');
        await second.locator('#greet').waitFor();
        assert.match(await second.locator('#greet').locator('..').textContent(), /tester/);
        await second.locator('[data-do="grade"]').click();
        await second.locator('[data-do="showCalc"]').click();
        assert.equal(await second.locator('[data-field="rows,0,2"]').inputValue(),'87');
        await second.locator('[data-field="rows,0,2"]').fill('91');
        await second.getByText('Tersimpan di akun',{exact:true}).waitFor();
        await score.fill('82');
        await act('resolve');
        await act('useRemote');
        await page.locator('#greet').waitFor();
        assert.equal(snapshot.grades[0].rows[0][2],'91');
      } finally { await second.close(); }
      await page.reload();
      await page.locator('#greet').waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  }
}

async function main() {
  const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  const browser = await chromium.launch(chromiumPath ? { executablePath: chromiumPath } : { channel: 'chrome' });
  try {
    await checkStudyShell(browser);
    await checkStudyUpdate(browser);
    await checkAnamnesisReader(browser);
    await checkStudyPanelRendering(browser);
    for (const width of [360, 1440]) await checkStudyDesign(browser, width);
    await checkStudyReflow(browser);
    await checkSimulationExpiry(browser);
    await checkPageTransition(browser);
    await checkDesktopNavCapsule(browser);
    await checkResponsivePages(browser);
    await checkPrescriptions(browser);
    await checkKnpPretest(browser);
    await checkAuditWave1(browser);
    await checkAuditWave2(browser);
    await checkAuditRepairs(browser);
    await checkJournalAccessibility(browser);
    await checkRemainingDeepLink(browser);
    await checkRemainingClasses(browser);
    for (const width of [320, 360, 412]) {
      const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width, height: 800 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
      try {
        await checkHeader(page, width);
        await checkStudyFlow(page, width);
        if (width === 320) {
          await checkExamPriorities(page, width);
          await checkCurrentBlockArchive(page, width);
          await checkKmsAndResearch(page, width);
        }
        await checkDashboardOverview(page, width);
        console.log('PASS ' + width + ' px: beranda, agenda, fokus, katalog, pengajar, dan tutorial');
      } finally {
        await page.close();
      }
    }
    const page = await newPageWithStudyUpdateDismissed(browser, { viewport: { width: 768, height: 800 }, reducedMotion: 'reduce' });
    try {
      await checkHeader(page, 768);
      await checkDashboardOverview(page, 768);
    } finally {
      await page.close();
    }
    await checkSkdiPaginationFocus(browser);
    await checkSkdiTracker(browser);
    await checkInteractiveAccessibility(browser);
    await checkWorkroom(browser, base);
    await checkVisitors(browser, base);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
