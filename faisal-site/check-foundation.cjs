const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const origin = 'http://localhost:8080';
const routes = [
  ['home', '/'], ['journal', '/journal/'], ['ruang-belajar', '/ruang-belajar/'],
  ['shop', '/shop/'], ['about', '/about/'], ['privasi', '/privasi/'],
];
const output = path.resolve('quality-reports/visual');
const quiz = '/ruang-belajar/latihan-uas-metodologi-penelitian-ii/';

async function capture(browser) {
  fs.mkdirSync(output, { recursive: true });
  for (const width of [360, 1440]) {
    for (const theme of ['light', 'dark']) {
      const page = await browser.newPage({
        viewport: { width, height: 820 }, colorScheme: theme, reducedMotion: 'reduce',
        isMobile: width === 360, hasTouch: width === 360,
      });
      try {
        await page.route(url => url.origin !== origin || url.pathname.startsWith('/api/'), route => route.abort());
        for (const [name, route] of routes) {
          const response = await page.goto(origin + route);
          assert.equal(response.status(), 200, route);
          await page.evaluate(() => document.fonts.ready);
          const layout = await page.evaluate(() => ({
            dark: document.documentElement.classList.contains('dark'),
            overflow: document.documentElement.scrollWidth - innerWidth,
          }));
          assert.deepEqual(layout, { dark: theme === 'dark', overflow: 0 }, route + ' ' + width);
          assert.equal(await page.locator('main h1').count(), 1, route);
          assert.equal(await page.locator('footer .site-trust-links a').count(), 4, route);
          assert.equal(await page.locator('footer [data-visit-count]').first().isVisible(), false, route);
          await page.screenshot({ path: path.join(output, name + '-' + width + '-' + theme + '.png'), animations: 'disabled' });
        }
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const violations = await page.evaluate(async () => (await axe.run('main', {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        })).violations.map(rule => [rule.id, rule.nodes.map(node => node.target)]));
        assert.deepEqual(violations, [], 'Privasi · ' + width + ' · ' + theme);
      } finally {
        await page.close();
      }
    }
  }
}

async function diagnostics(browser) {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  try {
    await page.goto(origin + '/privasi/');
    const control = page.locator('[data-diagnostics-enabled]');
    assert.equal(await control.isChecked(), false);
    await control.check();
    await page.goto(origin + quiz);
    await page.locator('#metpen-start[aria-disabled="false"]').click();
    await page.locator('#metpen-finish').click();
    await page.locator('#metpen-confirm-accept').click();
    await page.locator('#metpen-score').waitFor();
    await page.goto(origin + '/privasi/');
    const counts = await page.evaluate(() => JSON.parse(localStorage.getItem('site-diagnostics-v1')));
    assert.equal(counts['quiz-start'], 1);
    assert.equal(counts['quiz-finish'], 1);
    assert.equal(Object.values(counts).reduce((sum, count) => sum + count, 0), 2);
    await page.locator('[data-diagnostics-clear]').click();
    assert.equal(await page.evaluate(() => localStorage.getItem('site-diagnostics-v1')), null);
  } finally {
    await page.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    await capture(browser);
    await diagnostics(browser);
    console.log('PASS visual: six pages, desktop/mobile, both themes; privacy and local diagnostics');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
