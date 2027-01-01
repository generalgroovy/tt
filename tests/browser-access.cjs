const { chromium, expect } = require('@playwright/test');
const fs = require('node:fs');
const assert = require('node:assert/strict');

async function inspect(browser, origin, width, height, report) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
  const el = (id) => page.locator('#' + id);
  try {
    await page.goto(origin);
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    async function check(screen) {
      const row = await page.evaluate(async () => {
        const result = await axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] }
        });
        return {
          rulesPassed: result.passes.length,
          manualReview: result.incomplete.map((x) => ({ id: x.id, targets: x.nodes.map((n) => n.target) })),
          violations: result.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }))
        };
      });
      await page.screenshot({
        path: 'test-results/audit-' + screen.replace(' ', '-') + '-' + width + '.png'
      });
      report.push({ width, screen, ...row });
      if (row.violations.length) console.log(width, screen, JSON.stringify(row.violations));
    }
    await check('menu');
    await el('duelButton').click();
    await page.locator('[data-kind="precision"]').click();
    await check('challenges');
    await page.keyboard.press('Escape');
    await expect(el('duelButton')).toBeFocused();
    await el('soundButton').click();
    await el('infoButton').click();
    await expect(el('reducedMotion')).toBeChecked();
    for (const name of ['captions', 'contrast', 'relativeDrag', 'touchLock', 'focusAudio'])
      await el(name).check();
    await check('settings');
    await el('gotIt').click();
    await el('actionButton').click();
    await expect(el('game')).toBeFocused();
    await check('held serve');
    await page.keyboard.press('Space');
    await expect(el('practiceStatus')).toContainText('Rally');
    await page.keyboard.press('p');
    await check('paused');
    await el('reviewNow').click();
    await check('report');
    await page.keyboard.press('Escape');
    await expect(el('reviewNow')).toBeFocused();
  } finally {
    await page.close();
  }
}
(async () => {
  fs.mkdirSync('test-results', { recursive: true });
  const server = process.env.ORIGIN ? null : await require('./serve.cjs').serve();
  const url = process.env.ORIGIN || 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  const report = [];
  try {
    await inspect(browser, url, 1366, 768, report);
    await inspect(browser, url, 320, 640, report);
    assert.equal(report.length, 12);
    assert.equal(report.filter((r) => r.violations.length).length, 0);
    console.log(report.length + ' browser accessibility scans passed. See the report for manual checks.');
  } finally {
    fs.writeFileSync('test-results/accessibility.json', JSON.stringify(report, null, 2));
    await browser.close();
    server?.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
