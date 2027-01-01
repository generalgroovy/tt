const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setupInput } = require('./input-harness.cjs');

async function relative() {
  const controls = await setupInput();
  controls.game.relativeDrag = true;
  return controls;
}

test('relative drag moves from the paddle, accumulates before a tick and allows regripping', async () => {
  const { game, pointer, rect } = await relative();
  game.practice.start();
  const { controlMessage } = await import('../src/practice-controls.js');
  assert.match(controlMessage(game), /Drag anywhere/);
  const { x, y } = game.player;
  rect.width /= 2;
  rect.height /= 2;
  pointer('down', 320, 100);
  pointer('move', 322, 104);
  assert.equal(game.pointer.active, false);
  pointer('move', 330, 110);
  pointer('move', 335, 120);
  pointer('up', 336, 121);
  game.update(1 / 120);
  assert.deepEqual([game.player.x, game.player.y], [x + 32, y + 63]);
  assert.equal(game.practice.step, 1);
  pointer('down', 80, 250);
  pointer('up', 70, 235);
  game.update(1 / 120);
  assert.deepEqual([game.player.x, game.player.y], [x + 12, y + 18]);
  assert.equal(game.freeServe, true);
});

test('a relative tap serves without a jump and a rally touch starts where the paddle is', async () => {
  const { game, pointer } = await relative();
  const { x, y } = game.player;
  pointer('down', 730, 35);
  pointer('up', 734, 38);
  assert.equal(game.freeServe, false);
  pointer('down', 815, 80);
  game.update(1 / 120);
  assert.deepEqual([game.player.x, game.player.y], [x, y]);
  pointer('move', 818, 82);
  pointer('up', 818, 82);
  game.update(1 / 120);
  assert.deepEqual([game.player.x, game.player.y], [x + 3, y + 3]);
});

test('relative drag reverses immediately after overshooting a boundary', async () => {
  const { game, pointer } = await relative();
  const limit = game.playerZone().y2 - game.player.h / 2;
  pointer('down', 500, 60);
  pointer('move', 500, 480);
  assert.equal(game.pointer.y, limit);
  pointer('up', 500, 474);
  game.update(1 / 120);
  assert.equal(game.player.y, limit - 9);
  assert.equal(game.freeServe, true);
});

test('a second contact, a cancelled drag and a keyboard handoff cannot reuse stale offsets', async () => {
  const { game, pointer, input, key, win } = await relative();
  const { x, y } = game.player;
  pointer('down', 600, 150);
  pointer('move', 800, 200, { pointerId: 2, isPrimary: false });
  pointer('move', 610, 160);
  game.update(1 / 120);
  assert.deepEqual([game.player.x, game.player.y], [x + 10, y + 15]);
  input.cancel();
  pointer('up', 810, 250);
  pointer('down', 80, 100);
  pointer('move', 95, 110);
  key('ArrowDown');
  game.update(1 / 120);
  win.emit('keyup', { code: 'ArrowDown' });
  const afterKey = game.player.y;
  pointer('up', 95, 120);
  game.update(1 / 120);
  assert.deepEqual([game.player.x, game.player.y], [x + 10, afterKey + 15]);
  assert.equal(game.freeServe, true);
});

test('relative mode leaves mouse hover and pen dragging absolute', async () => {
  const { game, pointer } = await relative();
  pointer('move', 145, 130, { pointerType: 'mouse' });
  game.update(1 / 120);
  assert.deepEqual([game.player.x, game.player.y], [145, 130]);
  pointer('down', 122, 160, { pointerType: 'pen' });
  pointer('up', 128, 185, { pointerType: 'pen' });
  game.update(1 / 120);
  assert.deepEqual([game.player.x, game.player.y], [128, 185]);
  assert.equal(game.freeServe, true);
});

test('crossing the tap radius consumes serve and resume even after returning to the start', async () => {
  const { game, pointer, rect, input } = await setupInput();
  pointer('down', 125, 125);
  pointer('move', 125, 125, {
    getCoalescedEvents: () => [{ clientX: rect.left + 160, clientY: rect.top + 125 }]
  });
  pointer('up', 125, 125);
  assert.equal(game.freeServe, true);
  input.setPaused(true);
  pointer('down', 120, 110);
  pointer('move', 200, 150);
  pointer('up', 120, 110);
  assert.equal(game.paused, true);
  pointer('down', 120, 110);
  pointer('up', 120, 110);
  assert.equal(game.paused, false);
  assert.equal(game.freeServe, true);
});
