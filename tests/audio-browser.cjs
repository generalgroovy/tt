// Run with Playwright installed. Render the real Web Audio graph to memory.
// This checks samples and stereo routing without a speaker or microphone.
const { chromium, expect } = require('@playwright/test');
const assert = require('node:assert/strict');

async function render(browser, url, level, stereo, mute = false, sample = 'pair') {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.addInitScript(
      ({ level, stereo }) => {
        localStorage.setItem('qp-volume', String(level));
        localStorage.setItem('qp-stereo', stereo ? 'on' : 'off');
        window.AudioContext = class {
          constructor() {
            const context = new OfflineAudioContext(2, 14400, 48000);
            // Schedule into the offline graph before starting its virtual clock.
            Object.defineProperty(context, 'state', { value: 'running' });
            window.offline = context;
            return context;
          }
        };
      },
      { level, stereo }
    );
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    assert.equal(await page.evaluate(() => Boolean(window.offline)), false);
    await page.locator('#infoButton').click();
    await expect(page.locator('#soundVolume')).toHaveValue(String(level));
    if (sample !== 'pair') {
      await page.locator('#focusAudio').check();
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#infoButton').click();
      await expect(page.locator('#focusAudio')).toBeChecked();
      await page.locator('#cueChoice').selectOption(sample);
    }
    await page.locator('#testSound').click();
    await expect(page.locator('#cueStatus')).toContainText('Preview.');
    if (sample === 'warning') await expect(page.locator('#cueStatus')).toContainText('boss');
    if (sample === 'block') await expect(page.locator('#cueStatus')).toContainText('Focus silences blocks');
    if (mute) {
      await page.locator('#soundVolume').press('Home');
      await expect(page.locator('#soundButton')).toHaveAttribute('aria-pressed', 'false');
      await expect(page.locator('#testSound')).toBeDisabled();
      await expect(page.locator('#cueStatus')).toContainText('Muted');
    }
    return await page.evaluate(async () => {
      const result = await window.offline.startRendering();
      const peaks = (channel) => {
        const samples = result.getChannelData(channel);
        const first = samples.slice(0, 6000);
        const second = samples.slice(6000);
        return [first, second].map((part) => Math.max(...part.map(Math.abs)));
      };
      return { left: peaks(0), right: peaks(1) };
    });
  } finally {
    await page.close();
  }
}

async function missingAudio(browser, url) {
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  try {
    await page.addInitScript(() => {
      window.AudioContext = window.webkitAudioContext = undefined;
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.locator('#infoButton').click();
    await expect(page.locator('#soundSettings')).toBeHidden();
    await expect(page.locator('#cueStatus')).toBeVisible();
    await expect(page.locator('#cueStatus')).toContainText('Sound is unavailable');
    await page.locator('#gotIt').click();
    await page.locator('#practiceButton').click();
    await expect(page.locator('#serveButton')).toBeEnabled();
  } finally {
    await page.close();
  }
}

(async () => {
  const server = process.env.ORIGIN ? null : await require('./serve.cjs').serve();
  const url = process.env.ORIGIN || 'http://127.0.0.1:' + server.address().port + '/';
  let browser;
  try {
    browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
    const mono = await render(browser, url, 100, false);
    const half = await render(browser, url, 50, false);
    const stereo = await render(browser, url, 100, true);
    const muted = await render(browser, url, 100, true, true);
    const warning = await render(browser, url, 100, true, false, 'warning');
    const block = await render(browser, url, 100, true, false, 'block');
    await missingAudio(browser, url);
    assert.deepEqual(mono.left, mono.right);
    for (const [i, peak] of mono.left.entries()) {
      assert.ok(peak > 0.01 && peak < 0.2);
      assert.ok(Math.abs(half.left[i] / peak - 0.5) < 0.001);
    }
    assert.ok(stereo.left[0] > stereo.right[0] * 2);
    assert.ok(stereo.right[1] > stereo.left[1] * 2);
    assert.deepEqual(muted, { left: [0, 0], right: [0, 0] });
    assert.ok(warning.right[0] > warning.left[0] * 2);
    assert.ok(warning.right[1] > 0);
    assert.deepEqual(block.left, block.right);
    assert.ok(block.left[0] > 0.01 && block.left[1] === 0);
    console.log(JSON.stringify({ mono, half, stereo, muted, warning, block, silentFallback: true }));
  } finally {
    await browser?.close();
    server?.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
