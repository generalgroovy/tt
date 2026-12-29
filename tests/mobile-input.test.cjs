const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setupInput } = require('./input-harness.cjs');

test('a held serve waits for release, ignores tap jitter and does not change aim', async () => {
  const { game, canvas, doc, pointer } = await setupInput();
  const start = [game.player.x, game.player.y];
  assert.equal(pointer('down', 165, 100).defaultPrevented, true);
  assert.equal(doc.activeElement, canvas);
  assert.equal(canvas.hasPointerCapture(1), true);
  pointer('move', 168, 104);
  game.update(.016);
  assert.equal(game.freeServe, true);
  assert.deepEqual([game.player.x, game.player.y], start);
  pointer('up', 169, 105);
  assert.equal(canvas.hasPointerCapture(1), false);
  assert.equal(game.freeServe, false);
  assert.equal(game.balls.length, 1);
  game.prepareFreeServe();
  pointer('up', 169, 105);
  assert.equal(game.freeServe, true);
});

test('drag aims even when a move is coalesced or the finger returns to the start', async () => {
  const { game, pointer, rect } = await setupInput();
  rect.width /= 2;
  rect.height /= 2;
  pointer('down', 60, 90);
  pointer('move', 85, 100);
  game.update(.016);
  assert.deepEqual([game.player.x, game.player.y], [170, 200]);
  pointer('up', 60, 90);
  game.update(.016);
  assert.deepEqual([game.player.x, game.player.y], [120, 180]);
  pointer('down', 60, 90);
  pointer('up', 90, 125);
  game.update(.016);
  assert.deepEqual([game.player.x, game.player.y], [180, 250]);
  assert.equal(game.freeServe, true);
});

test('only the owning contact can aim, cancel or release', async () => {
  const { game, pointer } = await setupInput();
  const other = { pointerId: 2, isPrimary: false };
  pointer('down', 90, 110);
  for (const kind of ['down', 'move', 'cancel', 'up']) pointer(kind, 200, 320, other);
  pointer('move', 150, 200, { pointerType: 'mouse', pointerId: 3 });
  assert.equal(game.pointer.active, false);
  assert.equal(game.freeServe, true);
  pointer('up', 90, 110);
  assert.equal(game.balls.length, 1);
  pointer('down', 200, 320, other);
  pointer('move', 200, 400, other);
  assert.equal(game.pointer.active, false);
});

test('cancel, lost capture, blur, outside release and explicit reset invalidate pending taps', async () => {
  const { game, canvas, input, pointer } = await setupInput();
  for (const abort of [
    () => pointer('cancel', 1, 200),
    () => canvas.releasePointerCapture(1),
    () => canvas.emit('blur'),
    () => pointer('up', -1, 200),
    input.cancel
  ]) {
    pointer('down', 1, 200);
    abort();
    pointer('move', 100, 200);
    pointer('up', 1, 200);
    assert.equal(game.freeServe, true);
    assert.equal(game.pointer.active, false);
    assert.equal(canvas.hasPointerCapture(1), false);
  }
  pointer('down', 80, 200);
  pointer('move', 100, 220);
  pointer('up', -1, 200);
  assert.equal(game.pointer.active, false);
  assert.equal(game.freeServe, true);
});

test('a rally touch aims immediately and cannot release the next held serve', async () => {
  const { game, pointer } = await setupInput();
  game.launchFreeServe();
  pointer('down', 135, 250);
  assert.deepEqual([game.pointer.x, game.pointer.y], [135, 250]);
  game.prepareFreeServe();
  pointer('up', 135, 250);
  assert.equal(game.freeServe, true);
  pointer('down', 135, 250);
  pointer('move', 150, 260);
  pointer('cancel', 150, 260);
  assert.equal(game.pointer.active, false);
});

test('mouse handoff ignores stationary hover after keyboard movement and accumulates small moves', async () => {
  const { game, pointer, key, win } = await setupInput();
  const mouse = { pointerType: 'mouse' };
  pointer('move', 150, 200, mouse);
  game.update(.016);
  key('ArrowDown');
  game.update(.016);
  win.emit('keyup', { code: 'ArrowDown' });
  const y = game.player.y;
  assert.ok(y > 200);
  pointer('move', 150, 200, mouse);
  game.update(.016);
  assert.equal(game.player.y, y);
  for (let x = 151; x <= 153; x++) pointer('move', x, 200, mouse);
  game.update(.016);
  assert.deepEqual([game.player.x, game.player.y], [153, 200]);
  pointer('down', 153, 200, { ...mouse, button: 2 });
  pointer('up', 153, 200, { ...mouse, button: 2 });
  assert.equal(game.freeServe, true);
  pointer('down', 153, 200, mouse);
  pointer('up', 153, 200, mouse);
  assert.equal(game.freeServe, false);
});
