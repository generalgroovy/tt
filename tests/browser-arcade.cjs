// The browser uses real controls. Only simulation time is batched for long fights.
const { chromium, expect } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

async function run(browser, url, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
  const get = (id) => page.locator('#' + id);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.route(/\/src\/main\.js(?:\?.*)?$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + '\nwindow.arcade=game;' });
  });
  const image = (name) => page.screenshot({ path: 'test-results/' + name + '-' + width + '.png' });
  const finish = () =>
    page.evaluate(() => {
      for (let i = 0; i < 10802 && arcade.mode === 'playing'; i++) arcade.update(1 / 120);
      return { score: arcade.score, ticks: arcade.challenge.ticks, outcome: arcade.challenge.outcome };
    });
  try {
    await page.goto(url);
    await get('infoButton').click();
    await get('recoveryAid').check();
    await get('gotIt').click();
    await page.reload();
    await get('actionButton').click();
    await get('serveButton').click();
    await expect(get('practiceStatus')).toContainText('Rally');
    await get('pauseControl').click();
    await get('reviewNow').click();
    await expect(get('reviewMode')).toContainText('Full recovery');
    await expect(get('reviewRows').locator('tr')).toHaveCount(1);
    await get('paceRating').selectOption('comfortable');
    await image('review');
    const [download] = await Promise.all([page.waitForEvent('download'), get('saveReview').click()]);
    const log = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    assert.equal(log.pace, 'comfortable');
    assert.equal(log.rounds.length, 1);
    await page.keyboard.press('Escape');
    await get('menuButton').click();
    await page.reload();
    await get('infoButton').click();
    await get('openReview').click();
    await expect(get('reviewMode')).toContainText('Left campaign');
    await expect(get('paceRating')).toHaveValue('');
    await get('runReview').locator('button[aria-label]').click();
    await get('gotIt').click();
    const before = await page.evaluate(() => localStorage.getItem('qp-run-review'));
    const results = [];
    for (const kind of ['rush', 'precision', 'survival']) {
      await get('duelButton').click();
      await page.locator('[data-kind="' + kind + '"]').click();
      const court = width < height ? 'tall' : 'wide';
      await get('formatCourt').selectOption(court);
      await get('duelCode').fill('ARC-8');
      await get('duelTitle').click();
      assert.equal(await get('duelPanel').evaluate((el) => el.scrollWidth <= el.clientWidth + 1), true);
      await get('duelStart').click();
      await expect(get('round')).toContainText(kind === 'rush' ? '90s' : '45s');
      await image(kind);
      await get('serveButton').click();
      if (kind === 'precision') {
        await expect(get('serveButton')).toBeEnabled();
        await page.setViewportSize({ width: height, height: width });
        await expect(get('practiceStatus')).toContainText('Paused');
        await page.setViewportSize({ width, height });
        await get('pauseControl').click();
        await get('serveButton').click();
      }
      const result = await finish();
      await expect(get('duelStats')).toBeVisible();
      results.push({ kind, ...result });
      await get('duelBack').click();
    }
    await page.reload();
    await get('duelButton').click();
    await expect(get('libraryRows').locator('button')).toHaveCount(3);
    await get('library').locator('summary').click();
    await get('libraryRows').locator('button').last().scrollIntoViewIfNeeded();
    await image('library');
    const stored = await page.evaluate(() => [
      localStorage.getItem('qp-last-duel'),
      localStorage.getItem('qp-duel-best')
    ]);
    await get('libraryRows')
      .getByRole('button', { name: /Precision/ })
      .click();
    await expect(get('timeline')).toBeVisible();
    await get('moments').selectOption({ index: 1 });
    await expect(get('pauseControl')).toHaveText('Resume');
    await get('timeline').press('End');
    await page.waitForFunction(
      () => arcade.challenge.seekTo == null && arcade.challenge.ticks === arcade.challenge.replay.ticks - 1
    );
    await get('timeline').press('Home');
    await page.waitForFunction(() => arcade.challenge.ticks === 0 && arcade.paused);
    await image('key-play');
    await get('pauseControl').click();
    assert.deepEqual(await finish(), {
      ticks: results[1].ticks,
      score: results[1].score,
      outcome: results[1].outcome
    });
    await expect(get('duelKicker')).toHaveText('Replay complete');
    assert.equal(await page.evaluate(() => arcade.challenge.matched), true);
    assert.deepEqual(
      await page.evaluate(() => [localStorage.getItem('qp-last-duel'), localStorage.getItem('qp-duel-best')]),
      stored
    );
    assert.equal(await page.evaluate(() => localStorage.getItem('qp-run-review')), before);
    await get('duelBack').click();
    await get('duelButton').click();
    await get('library').locator('summary').click();
    page.once('dialog', (dlg) => dlg.dismiss());
    await get('removeTapes').click();
    await expect(get('libraryRows').locator('button')).toHaveCount(3);
    page.once('dialog', (dlg) => dlg.accept());
    await get('removeTapes').click();
    await expect(get('duelNotice')).toContainText('Scores kept.');
    await page.reload();
    await get('duelButton').click();
    await expect(get('watchReplay')).toBeHidden();
    assert.equal(await page.evaluate(() => localStorage.getItem('qp-duel-best')), stored[1]);
    assert.deepEqual(errors, []);
    return { width, height, results, errors, review: true, history: true, seek: true };
  } catch (err) {
    await image('arcade-error');
    console.error(width, errors, await get('practiceStatus').textContent());
    throw err;
  } finally {
    await page.close();
  }
}
(async () => {
  fs.mkdirSync('test-results', { recursive: true });
  const server = process.env.ORIGIN ? null : await require('./serve.cjs').serve();
  const url = process.env.ORIGIN || 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  try {
    const rows = [];
    for (const size of [
      [360, 740],
      [844, 420]
    ])
      rows.push(await run(browser, url, ...size));
    fs.writeFileSync('test-results/arcade.json', JSON.stringify(rows, null, 2));
    console.log(JSON.stringify(rows));
  } finally {
    await browser.close();
    server?.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
