// Instrument only the browser's entry module to batch fixed ticks without waiting
// a minute per attempt. Launches, storage, navigation and inputs use the real UI.
const { chromium, expect } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function run(browser, url, width, height, format) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: format === 'tall' });
  const el = (id) => page.locator('#' + id);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.route(/\/src\/main\.js(?:\?.*)?$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + '\nwindow.model=game;' });
  });
  const image = (name) => page.screenshot({ path: 'test-results/' + name + '-' + width + '.png' });
  const finish = () =>
    page.evaluate(() => {
      for (let i = 0; i < 7201 && model.mode === 'playing'; i++) model.update(1 / 120);
      return { score: model.score, ticks: model.challenge.ticks, outcome: model.challenge.outcome };
    });
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await el('duelButton').click();
    await el('duelCode').fill('bad code');
    await el('duelStart').click();
    await expect(el('duelPanel')).toBeVisible();
    await el('duelCode').fill('RING-8');
    await image('challenge');
    // Simulate denied clipboard access. The fallback must share only the setup.
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await el('copyDuel').click();
    await expect(el('linkText')).toHaveValue(url + '#duel=RING-8&court=' + format);
    await el('duelStart').click();
    await expect(el('round')).toContainText('60s');
    assert.equal(await page.evaluate(() => model.challenge.court), format);
    await el('angleRight').click();
    await el('serveButton').click();
    await expect(el('practiceStatus')).toContainText('Rally');
    await el('pauseControl').click();
    await expect(el('practiceStatus')).toContainText('Paused');
    await el('pauseControl').click();
    const result = await finish();
    await expect(el('duelPanel')).toBeVisible();
    await expect(el('duelBest')).toContainText('Best');
    await image('result');
    const before = await page.evaluate(() => [
      localStorage.getItem('qp-last-duel'),
      localStorage.getItem('qp-duel-best')
    ]);
    assert.ok(before.every(Boolean));
    await el('duelBack').click();
    await expect(el('home')).toBeVisible();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await el('duelButton').click();
    await expect(el('watchReplay')).toContainText('RING-8');
    await el('watchReplay').click();
    await expect(el('round')).toContainText('Replay');
    await expect(el('angleRight')).toBeDisabled();
    await expect(el('timeline')).toBeVisible();
    await page.locator('[data-rate="0.5"]').click();
    assert.equal(await page.evaluate(() => model.challenge.rate), 0.5);
    await image('replay');
    await el('pauseControl').click();
    await page.setViewportSize({ width: height, height: width });
    await el('pauseControl').click();
    await page.locator('[data-rate="1.5"]').click();
    assert.equal(await page.evaluate(() => model.challenge.rate), 1.5);
    assert.deepEqual(await finish(), result);
    await expect(el('duelKicker')).toHaveText('Replay complete');
    assert.equal(await page.evaluate(() => model.challenge.matched), true);
    assert.deepEqual(
      await page.evaluate(() => [localStorage.getItem('qp-last-duel'), localStorage.getItem('qp-duel-best')]),
      before
    );
    await el('duelStart').click();
    await expect(el('angleRight')).toBeEnabled();
    await el('pauseControl').click();
    await el('menuButton').click();
    await page.goto(url + '#duel=FROM-LINK&court=' + format);
    await expect(el('duelCode')).toHaveValue('FROM-LINK');
    await page.keyboard.press('Escape');
    // Hold the first key in the same task as the practice click. No frame
    // can run in between. The initial mode sync must preserve this input.
    const focus = await page.evaluate(() => {
      document.getElementById('practiceButton').click();
      const receiver = document.activeElement;
      receiver.dispatchEvent(
        new KeyboardEvent('keydown', { code: 'ArrowDown', key: 'ArrowDown', bubbles: true, cancelable: true })
      );
      return receiver.id;
    });
    assert.equal(focus, 'game');
    await expect(el('practiceStatus')).toContainText('Tilt');
    await page.keyboard.up('ArrowDown');
    await el('pauseControl').click();
    await el('switchDrill').click();
    await expect(el('practiceStatus')).toContainText('ten shots');
    await el('serveButton').click();
    await expect(el('practiceStatus')).toContainText('Next shot', { timeout: 10000 });
    assert.equal(await page.evaluate(() => model.practice.drill.attempts), 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('qp-round-v1')), null);
    assert.deepEqual(errors, []);
    return { width, height, format, ...result, replay: true, drill: true, errors };
  } finally {
    await page.close();
  }
}

(async () => {
  const server = process.env.ORIGIN ? null : await require('./serve.cjs').serve();
  const url = process.env.ORIGIN || 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  const rows = [];
  fs.mkdirSync('test-results', { recursive: true });
  try {
    for (const args of [
      [1280, 760, 'wide'],
      [390, 844, 'tall']
    ])
      rows.push(await run(browser, url, ...args));
    console.log(JSON.stringify(rows));
    fs.writeFileSync('test-results/duels.json', JSON.stringify(rows, null, 2));
  } finally {
    await browser.close();
    server?.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
