// Chromium touch emulation, with read-only observation of the simulation.
// All settings and player actions go through the public UI.
const { chromium, expect } = require('@playwright/test');
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');

async function check(browser, origin, width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const canvas = page.locator('#game');
  const status = page.locator('#practiceStatus');
  const serve = page.locator('#serveButton');
  const frames = () =>
    page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    );
  const state = () => page.evaluate(() => window.readPaddle());
  try {
    await page.route(/\/src\/main\.js(?:\?.*)?$/, async (route) => {
      const response = await route.fetch();
      const probe = [
        'window.readPaddle = () => ({',
        '  x: game.player.x, y: game.player.y, w: game.W, h: game.H,',
        '  held: game.freeServe, active: game.pointer.active, balls: game.balls.length',
        '});'
      ].join('\n');
      await route.fulfill({ response, body: (await response.text()) + '\n' + probe });
    });
    await page.goto(origin);
    await page.locator('#infoButton').tap();
    const setting = page.locator('#relativeDrag');
    const options = page.locator('#touchOptions');
    const gain = page.locator('#touchGain');
    const lock = page.locator('#touchLock');
    await expect(setting).not.toBeChecked();
    await expect(options).toBeHidden();
    await setting.tap();
    await expect(setting).toBeChecked();
    await expect(options).toBeVisible();
    await expect(gain).toHaveValue('1.5');
    await expect(lock).not.toBeChecked();
    await page.locator('#gotIt').tap();
    await page.reload();
    await page.locator('#infoButton').tap();
    await expect(setting).toBeChecked();
    await page.locator('#gotIt').tap();
    await page.locator('#practiceButton').tap();
    await expect(status).toContainText('Drag anywhere');
    await expect(serve).toBeEnabled();

    const session = await context.newCDPSession(page);
    const send = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    const box = await canvas.boundingBox();
    const first = { id: 1, x: Math.round(box.x + box.width * 0.76), y: Math.round(box.y + box.height * 0.4) };
    const second = { id: 2, x: first.x - 50, y: first.y + 45 };
    const start = await state();

    await send('touchStart', first);
    await send('touchCancel');
    await send('touchStart', first);
    await page.keyboard.press('p');
    await send('touchEnd');
    await expect(status).toContainText('Paused');
    await page.touchscreen.tap(first.x, first.y);
    await expect(status).toContainText('Drag anywhere');
    await frames();
    assert.deepEqual(await state(), start);

    // A second finger cannot move the paddle or steal the held serve.
    await send('touchStart', first);
    await send('touchStart', first, second);
    await send('touchEnd', second);
    await frames();
    assert.deepEqual(await state(), start);
    await send('touchMove', { id: 1, x: first.x + 5, y: first.y + 20 });
    await send('touchEnd');
    await expect(status).toContainText('Tilt');
    const moved = await state();
    const dx = moved.x - start.x;
    const dy = moved.y - start.y;
    assert.ok(Math.abs(dx - (5 * start.w) / box.width) < 1, JSON.stringify({ width, dx }));
    assert.ok(Math.abs(dy - (30 * start.h) / box.height) < 1, JSON.stringify({ width, dy }));
    assert.equal(moved.held, true);

    // Change the thumb mapping between swipes. Help pauses the held ball.
    const gains = [];
    for (const scale of [1, 2]) {
      // Chromium can suppress the click after a synthetic flick. Use a
      // regular click to reopen settings between the measured touch swipes.
      await page.locator('#infoButton').click();
      await expect(options).toBeVisible();
      await gain.selectOption(String(scale));
      if (scale === 1) await lock.check();
      await expect(lock).toBeChecked();
      await page.locator('#gotIt').click();
      await expect(options).toBeHidden();
      await expect(status).toContainText('Paused');
      await page.locator('#pauseControl').click();
      await expect(serve).toBeEnabled();
      const before = await state();
      await send('touchStart', first);
      await send('touchMove', { id: 1, x: first.x - 24, y: first.y - 20 });
      await send('touchEnd');
      await frames();
      const after = await state();
      const distance = before.y - after.y;
      assert.equal(after.x, before.x);
      assert.equal(after.held, true);
      assert.ok(
        Math.abs(distance - (20 * scale * before.h) / box.height) < 1,
        JSON.stringify({ scale, distance })
      );
      gains.push(distance);
    }

    // Rotating during a fresh press must invalidate that pending tap.
    await send('touchStart', first);
    await page.setViewportSize({ width: height, height: width });
    await frames();
    await send('touchEnd');
    await frames();
    const rotated = await state();
    assert.notEqual(rotated.w, start.w);
    assert.equal(rotated.active, false);
    assert.equal(rotated.held, true);
    assert.equal(rotated.balls, 0);
    await expect(serve).toBeEnabled();
    await canvas.tap();
    const served = await state();
    assert.equal(served.held, false);
    assert.equal(served.balls, 1);

    await page.reload();
    await page.locator('#infoButton').tap();
    await expect(options).toBeVisible();
    await expect(gain).toHaveValue('2');
    await expect(lock).toBeChecked();
    await setting.tap();
    await expect(options).toBeHidden();
    await setting.tap();
    await expect(lock).toBeChecked();
    await expect(gain).toHaveValue('2');
    await page.locator('#gotIt').tap();

    // A fixed court resizes in screen pixels only. Release over its new
    // interior so an accidental serve cannot hide behind an out-of-bounds test.
    await page.locator('#duelButton').tap();
    await page.locator('#duelStart').tap();
    await expect(serve).toBeEnabled();
    await frames();
    const initial = await state();
    const prev = await canvas.boundingBox();
    const center = { id: 1, x: Math.round(prev.x + prev.width / 2), y: Math.round(prev.y + prev.height / 2) };
    await send('touchStart', center);
    await page.setViewportSize({ width: height + 32, height: width + 32 });
    await frames();
    const next = await canvas.boundingBox();
    assert.ok(next.width !== prev.width || next.height !== prev.height);
    assert.ok(center.x > next.x && center.x < next.x + next.width);
    assert.ok(center.y > next.y && center.y < next.y + next.height);
    await send('touchEnd');
    await frames();
    const fixed = await state();
    assert.equal(fixed.w, initial.w);
    assert.equal(fixed.h, initial.h);
    assert.equal(fixed.held, true);
    await canvas.tap();
    await expect(status).toContainText('Rally');
    assert.deepEqual(errors, []);
    return {
      width,
      height,
      dx,
      dy,
      gains,
      verticalLock: true,
      heldAfterRotation: rotated.held,
      heldAfterFixedResize: fixed.held,
      ballsAfterTap: served.balls,
      errors
    };
  } finally {
    await context.close();
  }
}

(async () => {
  const server = process.env.ORIGIN ? null : await require('./serve.cjs').serve();
  const origin = process.env.ORIGIN || 'http://127.0.0.1:' + server.address().port + '/';
  let browser;
  try {
    browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
    const results = [];
    for (const [width, height] of [
      [390, 844],
      [844, 420],
      [320, 640]
    ]) {
      results.push(await check(browser, origin, width, height));
    }
    const report = { origin, browser: browser.version(), results };
    mkdirSync('test-results', { recursive: true });
    writeFileSync(
      'test-results/' + (server ? 'local' : 'deployed') + '-touch.json',
      JSON.stringify(report, null, 2)
    );
    console.log(JSON.stringify(report));
  } finally {
    await browser?.close();
    server?.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
