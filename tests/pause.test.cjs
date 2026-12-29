const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setupInput } = require('./input-harness.cjs');

test('pause exposes Resume, clears held input and stays frozen on Space and key repeats', async () => {
  const { game, button, canvas, doc, key } = await setupInput();
  const player = game.player;
  assert.equal(button.hidden, true);
  key('ArrowDown');
  key('KeyP');
  assert.equal(button.textContent, 'Resume');
  assert.equal(button.hidden, false);
  assert.equal(game.keys.size, 0);
  key('KeyP', { repeat: true });
  key('ArrowLeft');
  key('KeyL');
  key('Space');
  assert.equal(game.paused, true);
  assert.equal(game.freeServe, true);
  assert.equal(game.keys.size, 0);
  assert.equal(player.angleLocked, false);
  button.emit('click');
  assert.equal(button.hidden, true);
  assert.equal(game.paused, false);
  assert.equal(game.player, player);
  assert.equal(doc.activeElement, canvas);
  key('ArrowDown', { repeat: true });
  assert.equal(game.keys.size, 0);
  key('ArrowDown');
  assert.equal(game.keys.has('ArrowDown'), true);
});

test('paused hover, interrupted tap and resume never aim, serve or advance practice', async () => {
  const { game, key, pointer } = await setupInput();
  const { installPractice } = await import('../src/practice-controls.js');
  const practice = installPractice(game);
  practice.start();
  const start = [game.player.x, game.player.y];
  pointer('down', 80, 110);
  key('Escape');
  pointer('move', 100, 200, { pointerType: 'mouse' });
  key('Escape', { repeat: true });
  assert.equal(game.paused, true);
  pointer('up', 80, 110);
  assert.equal(game.paused, true);
  pointer('down', 210, 105);
  pointer('up', 210, 105);
  assert.equal(game.paused, false);
  game.update(30);
  assert.equal(game.freeServe, true);
  assert.equal(game.balls.length, 0);
  assert.deepEqual([game.player.x, game.player.y], start);
  assert.equal(practice.step, 0);
  pointer('down', 210, 105);
  pointer('move', 150, 125);
  pointer('up', 150, 125);
  game.update(.016);
  assert.equal(practice.step, 1);
  assert.equal(game.freeServe, true);
});

test('window blur and hidden document pause once and invalidate a pending gesture across resume', async () => {
  const { game, button, canvas, doc, win, key, pointer } = await setupInput();
  for (const reason of ['hidden', 'blur']) {
    key('KeyA');
    pointer('down', 160, 300);
    if (reason === 'hidden') {
      doc.hidden = true;
      doc.emit('visibilitychange');
      doc.hidden = false;
      doc.emit('visibilitychange');
    } else win.emit('blur');
    assert.equal(game.paused, true);
    assert.equal(game.keys.size, 0);
    assert.equal(canvas.hasPointerCapture(1), false);
    button.emit('click');
    pointer('up', 160, 300);
    assert.equal(game.paused, false);
    assert.equal(game.freeServe, true);
    assert.equal(game.pointer.active, false);
  }
});

test('native controls keep Space and Enter, game buttons permit P and Escape, Info isolates actions', async () => {
  const { game, key, pointer, button, info } = await setupInput();
  const player = game.player;
  key('KeyP', { target: button });
  assert.equal(game.paused, true);
  for (const code of ['Space', 'Enter']) assert.equal(key(code, { target: button }).defaultPrevented, false);
  const pauseControl = { closest: selector => ['button', '#pauseControl'].includes(selector) };
  assert.equal(key('Enter', { target: pauseControl, key: 'Enter' }).defaultPrevented, false);
  assert.equal(key('Enter', { target: pauseControl, key: 'Enter', repeat: true }).defaultPrevented, true);
  assert.equal(game.paused, true);
  info.open = true;
  for (const code of ['Escape', 'KeyP', 'Space', 'KeyR', 'ArrowDown']) key(code);
  button.emit('click');
  pointer('down', 120, 130);
  pointer('up', 120, 130);
  assert.equal(game.paused, true);
  assert.equal(game.player, player);
  info.open = false;
  key('Escape', { target: button });
  assert.equal(game.paused, false);
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey', 'isComposing', 'defaultPrevented', 'repeat']) {
    key('KeyR', { [modifier]: true });
  }
  key('KeyR', { target: { isContentEditable: true } });
  key('KeyR', { target: button });
  key('Space', { target: button });
  assert.equal(game.freeServe, true);
  assert.equal(game.player, player);
  key('KeyR');
  assert.notEqual(game.player, player);
});

test('title activation, repeated Space and stale button clicks cannot serve or restart the new run', async () => {
  const { game, button, pointer, key } = await setupInput();
  game.mode = 'title';
  pointer('down', 200, 200);
  pointer('up', 200, 200);
  const player = game.player;
  assert.equal(game.mode, 'playing');
  button.emit('click');
  key('Space', { repeat: true });
  assert.equal(game.freeServe, true);
  assert.equal(game.player, player);
  pointer('down', 80, 110);
  key('Space');
  assert.equal(game.balls.length, 1);
  game.prepareFreeServe();
  pointer('up', 80, 110);
  assert.equal(game.freeServe, true);
});
