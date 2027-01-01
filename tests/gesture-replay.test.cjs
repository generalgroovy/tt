const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setupInput } = require('./input-harness.cjs');

test('playback owns held keys, direct pointer targets and serves while pause and resume still work', async () => {
  const { game, pointer, key, win } = await setupInput();
  game.challenge = { replay: true };
  game.keys.add('ArrowUp');
  const before = { ...game.pointer };
  win.emit('keyup', { code: 'ArrowUp' });
  for (const code of ['Space', 'ArrowDown', 'KeyA', 'KeyL']) key(code);
  pointer('move', 120, 110, { pointerType: 'mouse' });
  pointer('down', 80, 120);
  pointer('up', 80, 120);
  pointer('down', 82, 120);
  pointer('move', 91, 150);
  pointer('up', 91, 150);
  assert.deepEqual(game.pointer, before);
  assert.deepEqual([...game.keys], ['ArrowUp']);
  assert.equal(game.player.angleLocked, false);
  assert.equal(game.freeServe, true);
  key('KeyP');
  assert.equal(game.paused, true);
  pointer('down', 90, 200);
  pointer('up', 90, 200);
  assert.equal(game.paused, false);
  assert.equal(game.freeServe, true);
  key('Escape');
  assert.equal(game.paused, true);
});

test('R retries the challenge exactly once and every open dialog isolates shortcuts', async () => {
  const { game, key, doc } = await setupInput();
  const player = game.player;
  let retries = 0;
  game.challenge = {};
  game.onRetryChallenge = () => retries++;
  doc.querySelector = (selector) => selector === 'dialog[open]' && {};
  for (const code of ['KeyR', 'Space', 'ArrowRight', 'Escape']) key(code);
  assert.equal(retries, 0);
  assert.equal(game.freeServe, true);
  assert.equal(game.paused, false);
  assert.equal(game.keys.size, 0);
  doc.querySelector = () => null;
  key('KeyR');
  key('KeyR', { repeat: true });
  assert.equal(retries, 1);
  assert.equal(game.player, player);
  delete game.onRetryChallenge;
  key('KeyR');
  assert.equal(game.player, player);
});

test('playback disables paddle actions, leaves pause available and unlocks controls on retry', async () => {
  const { game, input, doc, canvas } = await setupInput();
  const { installPracticeControls } = await import('../src/practice-controls.js');
  const elements = {};
  const element = (id) =>
    (elements[id] ??= {
      classList: { toggle() {} },
      dataset: {},
      setAttribute() {},
      addEventListener(type, fn) {
        this[type] = fn;
      }
    });
  const angles = ['angleLeft', 'angleRight', 'angleAuto'].map(element);
  const spin = element('topspin');
  spin.dataset.spin = '1';
  const serve = element('serveButton');
  const pause = element('pauseControl');
  const status = element('practiceStatus');
  element('paddleControls').querySelectorAll = () => [...angles, spin];
  doc.getElementById = element;
  doc.querySelectorAll = () => [spin];
  const sync = installPracticeControls(game, canvas, input);
  sync();
  let serves = 0;
  game.challenge = {
    replay: true,
    serve() {
      serves++;
    }
  };
  angles[0].click(); // A pending click can arrive before the first replay frame.
  sync();
  assert.equal(status.textContent, 'Replay · Watch your last attempt.');
  for (const control of [...angles, spin, serve]) {
    assert.equal(control.disabled, true);
    control.click();
  }
  assert.equal(game.freeServe, true);
  assert.equal(serves, 0);
  assert.equal(game.player.angleLocked, false);
  assert.equal(game.practice.spin, 0);
  pause.click();
  assert.match(status.textContent, /Paused/);
  pause.click();
  assert.match(status.textContent, /Replay/);
  game.challenge.replay = false;
  sync();
  for (const control of [...angles, spin, serve]) assert.equal(control.disabled, false);
  angles[1].click();
  spin.click();
  serve.click();
  assert.equal(game.player.angleLocked, true);
  assert.equal(game.practice.spin, 1);
  assert.equal(game.freeServe, false);
  assert.equal(serves, 1);
});
