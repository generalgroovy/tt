// Run against a locally served checkout. Only this browser receives the
// instrumented entry module, so hard-to-reach fixtures never ship in the game.
const { chromium, expect } = require('@playwright/test');
const { mkdirSync, writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');

let origin = process.env.ORIGIN;
const sizes = [
  [1366, 768],
  [844, 420],
  [390, 844],
  [320, 844]
];
const button = (page, name) => page.getByRole('button', { name, exact: true });
const screenshot = (page, name) => page.screenshot({ path: 'test-results/' + name + '.png' });
const frames = (page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  );
const heldState = (page) =>
  page.evaluate(() => ({
    x: testGame.player.x,
    y: testGame.player.y,
    held: testGame.freeServe,
    balls: testGame.balls.length,
    practice: testGame.practiceMode,
    level: testGame.level
  }));
const pausedState = (page) =>
  page.evaluate(() =>
    JSON.stringify({
      clock: testGame.clock,
      balls: testGame.balls,
      enemy: testGame.enemy,
      player: testGame.player
    })
  );

async function checkCourt(page) {
  await expect(page.locator('#home')).toBeHidden();
  for (const id of ['scoreboard', 'game', 'paddleControls']) {
    await expect(page.locator('#' + id)).toBeVisible();
  }
  await frames(page);
  const layout = await page.evaluate(() => {
    const rect = (id) => document.getElementById(id).getBoundingClientRect();
    const hud = rect('scoreboard'),
      court = rect('game'),
      controls = rect('paddleControls');
    return {
      hudBottom: hud.bottom,
      courtTop: court.top,
      courtBottom: court.bottom,
      controlsTop: controls.top,
      width: innerWidth,
      height: innerHeight,
      scrollWidth: document.documentElement.scrollWidth
    };
  });
  assert.ok(layout.hudBottom <= layout.courtTop + 1, JSON.stringify(layout));
  assert.ok(layout.courtBottom <= layout.controlsTop + 1, JSON.stringify(layout));
  assert.ok(layout.scrollWidth <= layout.width, JSON.stringify(layout));
  return layout;
}

async function checkTouch(page) {
  const session = await page.context().newCDPSession(page);
  const send = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  const canvas = page.locator('#game'),
    status = page.locator('#practiceStatus');
  const box = await canvas.boundingBox();
  const point = (x, y, id = 1) => ({
    x: Math.round(box.x + x * box.width),
    y: Math.round(box.y + y * box.height),
    id
  });
  const first = point(0.22, 0.25);
  const tap = () => page.touchscreen.tap(first.x, first.y);
  try {
    for (const target of [point(0.29, 0.72), point(0.29, 0.28)]) {
      const before = await heldState(page);
      assert.equal(before.held, true);
      const second = point(0.7, 0.4, 2),
        moved = point(0.65, 0.7, 2);
      await send('touchStart', first);
      await send('touchStart', first, second);
      await send('touchMove', first, moved);
      // CDP touchEnd lists the contacts to release. Only the second finger lifts.
      await send('touchEnd', moved);
      await frames(page);
      assert.deepEqual(await heldState(page), before);
      await send('touchCancel');
      await frames(page);
      assert.deepEqual(await heldState(page), before);

      await send('touchStart', first);
      await page.keyboard.press('p');
      await send('touchEnd');
      await expect(status).toContainText('Paused');
      await tap();
      await expect(status).not.toContainText('Paused');
      await frames(page);
      assert.deepEqual(await heldState(page), before);

      await send('touchStart', first);
      await send('touchMove', target);
      await send('touchEnd');
      await frames(page);
      const after = await heldState(page);
      assert.ok(Math.hypot(after.x - before.x, after.y - before.y) > 25);
      assert.equal(after.held, true);
      assert.equal(after.balls, 0);
      await expect(status).toContainText('Tilt');
    }
  } finally {
    await session.detach();
  }
  return tap;
}

async function practice(page, width, touch) {
  const canvas = page.locator('#game'),
    status = page.locator('#practiceStatus');
  const start = button(page, 'Practice · learn controls');
  if (touch) await start.tap();
  else await start.click();
  const layout = await checkCourt(page);
  await expect(canvas).toBeFocused();
  let tap;
  if (touch) {
    tap = await checkTouch(page);
    const box = await canvas.boundingBox();
    await page.mouse.move(box.x + 80, box.y + box.height / 2 + 55);
  } else {
    await page.keyboard.down('ArrowDown');
    await expect(status).toContainText('Tilt');
    await page.keyboard.up('ArrowDown');
    const y = await page.evaluate(() => testGame.player.y);
    await frames(page);
    assert.equal(await page.evaluate(() => testGame.player.y), y);
  }
  await expect(status).toContainText('Tilt');
  const tilt = button(page, 'Tilt paddle clockwise'),
    spin = button(page, 'Topspin');
  await tilt.click();
  await expect(tilt).toBeFocused();
  await tilt.press('Enter');
  await expect(tilt).toBeFocused();
  await expect(status).toContainText('Choose Backspin');
  await spin.click();
  await expect(spin).toBeFocused();
  await expect(status).toContainText('Serve the charged');
  await screenshot(page, 'practice-' + width);
  if (touch) {
    const before = await heldState(page);
    await page.keyboard.press('p');
    await expect(status).toContainText('Paused');
    await tap();
    await expect(status).toContainText('Serve the charged');
    assert.deepEqual(await heldState(page), before);
    await tap();
  } else await button(page, 'Serve').click();
  await expect(status).toContainText('Ready.');

  await button(page, 'Pause').click();
  await expect(status).toContainText('Paused');
  await expect(page.locator('#pauseControl')).toBeFocused();
  const paused = await pausedState(page);
  await page.waitForTimeout(150);
  assert.equal(await pausedState(page), paused);
  await canvas.press('Space');
  assert.equal(await pausedState(page), paused);
  await page.locator('#pauseControl').click();
  await expect(page.locator('#runButton')).toHaveAccessibleName('Start game');
  await page.locator('#runButton').click();
  await expect(status).toContainText('Your serve');
  await expect(canvas).toBeFocused();
  return layout;
}

async function infoInterruption(page) {
  const dialog = page.locator('#infoPanel'),
    status = page.locator('#practiceStatus');
  await page.locator('#infoButton').click();
  await expect(dialog).toHaveJSProperty('open', true);
  assert.equal(
    await dialog.evaluate((el) => el.matches(':modal') && el.contains(document.activeElement)),
    true
  );
  await expect(status).toContainText('Paused');
  const paused = await pausedState(page);
  for (const key of ['p', 'r', 'ArrowDown']) await page.keyboard.press(key);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(status).toContainText('Paused');
  assert.equal(await pausedState(page), paused);
  await page.locator('#pauseControl').click();
  await expect(status).toContainText('Your serve');
  await expect(page.locator('#game')).toBeFocused();
}

async function upgrades(page, width) {
  const panel = page.locator('#upgradePanel'),
    cards = page.locator('.upgrade-choice');
  async function pick(choose) {
    // Fixture only for the final hit. Countdown, focus, selection and next serve are real.
    const level = await page.evaluate(() => {
      testGame.enemy.hp = 1;
      testGame.hitEnemy(1, testGame.W - 70, 200);
      return testGame.level;
    });
    await expect(panel).toBeVisible();
    await expect(cards).toHaveCount(3);
    await expect(cards.first()).toBeFocused();
    await choose();
    await expect(panel).toBeHidden();
    await expect(page.locator('#game')).toBeFocused();
    assert.deepEqual(await page.evaluate(() => [testGame.level, testGame.freeServe, testGame.balls.length]), [
      level + 1,
      true,
      0
    ]);
  }
  await pick(async () => {
    await screenshot(page, 'upgrades-' + width);
    await page.keyboard.press('Digit2');
  });
  await pick(() => page.keyboard.press('Space'));
  await pick(() => cards.last().press('Enter'));
  await page.setViewportSize({ width, height: 420 });
  const shortLayout = await checkCourt(page);
  await screenshot(page, 'short-' + width);
  await pick(() => cards.last().click());
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  return shortLayout;
}

async function checkViewport(browser, width, height) {
  const touch = width < 1000;
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch });
  const page = await context.newPage(),
    errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  try {
    await page.route(/\/src\/main\.js(?:\?.*)?$/, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()) + '\nwindow.testGame=game;' });
    });
    await page.goto(origin);
    await expect(page.locator('#home')).toBeVisible();
    await expect(page.locator('#actionButton')).toHaveAccessibleName('Start game');
    for (const id of ['game', 'scoreboard', 'paddleControls']) {
      await expect(page.locator('#' + id)).toBeHidden();
    }
    await screenshot(page, 'title-' + width);
    const layout = await practice(page, width, touch);
    await infoInterruption(page);
    await button(page, 'Serve').click();
    await expect(page.locator('#practiceStatus')).toContainText('Rally');
    await expect(page.locator('#serveButton')).toBeDisabled();
    const shortLayout = await upgrades(page, width);
    const saved = await page.evaluate(() => [
      testGame.level,
      testGame.score,
      testGame.player.hp,
      testGame.relics
    ]);
    await page.setViewportSize({ width, height });
    await page.reload();
    await expect(page.locator('#continueButton')).toBeVisible();
    await screenshot(page, 'resume-' + width);
    await page.locator('#continueButton').press('Enter');
    await expect(page.locator('#game')).toBeFocused();
    assert.deepEqual(
      await page.evaluate(() => [testGame.level, testGame.score, testGame.player.hp, testGame.relics]),
      saved
    );
    assert.equal((await heldState(page)).held, true);
    await page.keyboard.press('p');
    await page.locator('#menuButton').click();
    await expect(page.locator('#home')).toBeVisible();
    await page.locator('#actionButton').press('Enter');
    await expect(page.locator('#practiceStatus')).toContainText('Your serve');
    await expect(page.locator('#game')).toBeFocused();
    assert.deepEqual(errors, []);
    return {
      width,
      height,
      layout,
      shortLayout,
      touchSequences: touch ? 2 : 0,
      practice: true,
      pausedSpaceInert: true,
      info: true,
      checkpoint: true,
      digit: true,
      space: true,
      enter: true,
      shortViewportLastChoice: true,
      errors
    };
  } catch (error) {
    await screenshot(page, 'failure-' + width).catch(() => {});
    console.error('Viewport', width, height, errors);
    throw error;
  } finally {
    await context.close();
  }
}

(async () => {
  mkdirSync('test-results', { recursive: true });
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  const server = origin ? null : await require('./serve.cjs').serve();
  origin ??= 'http://127.0.0.1:' + server.address().port + '/';
  const results = [];
  try {
    for (const [width, height] of sizes) results.push(await checkViewport(browser, width, height));
  } finally {
    server?.close();
    await browser.close();
    writeFileSync('test-results/results.json', JSON.stringify(results, null, 2));
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
