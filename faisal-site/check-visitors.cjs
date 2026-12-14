const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { mkdir } = require('node:fs/promises');
const path = require('node:path');

module.exports = async function checkVisitors(browser, origin) {
  const worker = (await import('./dist/_worker.js')).default;
  const sql = new DatabaseSync(':memory:');
  const prepare = (query, args = []) => ({
    bind: (...values) => prepare(query, values),
    run: async () => sql.prepare(query).run(...args),
    first: async () => sql.prepare(query).get(...args),
  });
  const env = { COMMENTS_DB: {
    prepare,
    batch: async statements => Promise.all(statements.map(statement => statement.run())),
  } };
  const url = origin + '/api/site-visitors';
  const read = async () => (await worker.fetch(new Request(url), env)).json();
  const send = (id, headers = {}) => worker.fetch(new Request(url, {
    method: 'POST', headers: { Origin: origin, 'X-Site-Visitor': id, ...headers },
  }), env);
  const page = await browser.newPage({ viewport: { width: 320, height: 800 }, isMobile: true,
    hasTouch: true, serviceWorkers: 'block' });
  try {
    assert.deepEqual(await read(), { daily: 0, weekly: 0, monthly: 0 });
    const visitor = crypto.randomUUID();
    assert.equal((await send('invalid')).status, 400);
    assert.equal((await send(visitor, { Origin: 'https://other.example' })).status, 403);
    assert.equal((await send(crypto.randomUUID(), { 'Sec-GPC': '1' })).status, 204);
    assert.deepEqual(await read(), { daily: 0, weekly: 0, monthly: 0 });
    assert.equal((await send(visitor)).status, 204);
    assert.equal((await send(visitor)).status, 204);

    const day = Math.floor((Date.now() + 8 * 3_600_000) / 86_400_000);
    const insert = sql.prepare('INSERT INTO site_visitor_days VALUES (?, ?)');
    insert.run(day - 2, visitor);
    insert.run(day - 6, crypto.randomUUID());
    insert.run(day - 7, crypto.randomUUID());
    insert.run(day - 29, crypto.randomUUID());
    insert.run(day - 30, crypto.randomUUID());
    assert.deepEqual(await read(), { daily: 1, weekly: 2, monthly: 4 });

    let posts = 0;
    let reads = 0;
    await page.route(url, async route => {
      const request = route.request();
      if (request.method() === 'POST') posts++;
      else reads++;
      const response = await worker.fetch(new Request(url, {
        method: request.method(), headers: request.headers(),
      }), env);
      await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers),
        body: await response.text() });
    });
    await page.clock.install();
    await page.goto(origin);
    await page.waitForFunction(() => document.querySelector('[data-visit-count="daily"]').textContent === '2');
    assert.equal(posts, 1);
    assert.equal(reads, 1);
    assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM site_visitor_days WHERE day < ?').get(day - 29).count, 0);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('[data-visit-count="daily"]').textContent === '2');
    assert.equal(posts, 1);
    assert.equal(reads, 2);
    insert.run(day, crypto.randomUUID());
    await page.clock.fastForward(60_000);
    await page.waitForFunction(() => document.querySelector('[data-visit-count="daily"]').textContent === '3');
    assert.equal(posts, 1);
    assert.equal(reads, 3);
    assert.equal(await page.locator('[data-visit-count="weekly"]').textContent(), '4');
    assert.equal(await page.locator('[data-visit-count="monthly"]').textContent(), '6');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    if (process.env.VISITORS_QA_DIR) {
      await mkdir(process.env.VISITORS_QA_DIR, { recursive: true });
      await page.locator('.site-footer').screenshot({ path: path.join(process.env.VISITORS_QA_DIR, 'footer-after.png') });
    }
    // Isolate the midnight rollover from the real-time fixtures above.
    const originalNow = Date.now;
    try {
      sql.exec('DELETE FROM site_visitor_days');
      Date.now = () => Date.parse('2026-12-14T15:59:59Z');
      await send(visitor);
      assert.deepEqual(await read(), { daily: 1, weekly: 1, monthly: 1 });
      Date.now = () => Date.parse('2026-12-14T16:00:00Z');
      assert.deepEqual(await read(), { daily: 0, weekly: 1, monthly: 1 });
      await send(visitor);
      await send(visitor);
      assert.deepEqual(await read(), { daily: 1, weekly: 1, monthly: 1 });
    } finally {
      Date.now = originalNow;
    }
    console.log('PASS visitor counts: unique browsers, WITA windows, refresh, privacy opt-out and mobile width');
  } finally {
    await page.close();
    sql.close();
  }
};
