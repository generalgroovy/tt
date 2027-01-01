const { test } = require('node:test');
const assert = require('node:assert/strict');
const { play } = require('./balance.cjs');

test('seeded controls and genuine gameplay reproduce the same opening on a short court', async () => {
  const { Game } = await import('../src/game.js');
  const { STEP } = await import('../src/timing.js');
  const opening = () => play(Game, STEP, 844, 293, 0, 'balance-1', 12);
  const run = opening();
  assert.ok(run.hit + run.block + run.point + run.damage > 0, 'expected a live rally');
  assert.ok(run.seconds > 0 && run.seconds <= 12);
  assert.deepEqual(opening(), run);
});
