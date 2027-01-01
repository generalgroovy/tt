// An unmodified page, a fresh browser profile and ordinary player inputs.
// ORIGIN may point at a static release. No test hooks or fixture scores.
const { chromium, expect } = require('@playwright/test');
const { mkdirSync } = require('node:fs');
const assert = require('node:assert/strict');

// Hold back a real dependency to reproduce a cold load in a fresh browser.
// The HTML must not offer any actions until their listeners are installed.
async function checkStartup(browser, url) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const start = page.locator('#actionButton');
  try {
    await page.route('**/src/collision.js', async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto(url, { waitUntil: 'commit' });
    await expect(start).toBeVisible();
    const actions = page.locator('#home button:visible, #utilities button:visible');
    await expect(actions).toHaveCount(6);
    await expect(actions.and(page.locator(':enabled'))).toHaveCount(0, { timeout: 1000 });
    await expect(start).toHaveText('Loading…');
    release();
    await expect(start).toBeEnabled({ timeout: 15000 });
    await expect(start).toHaveText('Start game');
    await expect(actions.and(page.locator(':disabled'))).toHaveCount(0);
    await start.tap();
    await expect(page.locator('#serveButton')).toBeVisible();
    await page.locator('#serveButton').tap();
    await expect(page.locator('#practiceStatus')).toContainText('Rally');
  } finally {
    release();
    await page.close();
  }
}

(async () => {
  const local = process.env.ORIGIN ? null : await require('./serve.cjs').serve();
  const url = process.env.ORIGIN || 'http://127.0.0.1:' + local.address().port + '/';
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  const status = page.locator('#practiceStatus');
  const panel = page.locator('#infoPanel');
  const name = local ? 'local' : 'deployed';
  mkdirSync('test-results', { recursive: true });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  try {
    await checkStartup(browser, url);
    await page.goto(url);
    await page.locator('#soundButton').click();
    await expect(page.locator('#soundButton')).toHaveAttribute('aria-pressed', 'false');
    await page.locator('#infoButton').click();
    await page.locator('#speed').selectOption('0.8');
    await page.locator('#reducedMotion').check();
    await page.locator('#skipIntro').check();
    await page.locator('#gotIt').click();
    await page.reload();
    await expect(page.locator('#soundButton')).toHaveAttribute('aria-pressed', 'false');
    await page.locator('#infoButton').click();
    await expect(page.locator('#speed')).toHaveValue('0.8');
    await expect(page.locator('#reducedMotion')).toBeChecked();
    await expect(page.locator('#skipIntro')).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await page.locator('#practiceButton').click();
    await expect(status).toContainText('1 / 4');
    await page.keyboard.down('ArrowDown');
    await expect(status).toContainText('Tilt');
    await page.keyboard.up('ArrowDown');
    await page.keyboard.down('d');
    await expect(status).toContainText('Serve the charged');
    await page.keyboard.press('Space');
    await page.keyboard.up('d');
    await expect(status).toContainText('Ready.');
    await page.keyboard.press('p');
    await expect(status).toContainText('Paused');
    await page.locator('#menuButton').click();
    await page.locator('#actionButton').click();
    await expect(page.locator('#round')).toContainText('Boss 0');
    await page.locator('#serveButton').click();
    await expect(status).toContainText('Rally');
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'test-results/' + name + '-boss.png' });
    await page.keyboard.press('Escape');
    await expect(status).toContainText('Paused');
    await page.locator('#pauseControl').click();
    await expect(status).toContainText('Rally');
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        name,
        url,
        browser: browser.version(),
        coldStart: true,
        preferences: true,
        keyboardPractice: true,
        bossRally: true,
        errors
      })
    );
  } finally {
    await browser.close();
    local?.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
