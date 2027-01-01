const { test } = require('node:test');
const assert = require('node:assert/strict');
const { campaign, play } = require('./balance.cjs');

test('seeded controls and genuine gameplay reproduce the same opening on a short court', async () => {
  const { Game } = await import('../src/game.js');
  const { STEP } = await import('../src/timing.js');
  const opening = () => play(Game, STEP, 844, 293, 0, 'balance-1', 12);
  const run = opening();
  assert.ok(run.hit + run.block + run.point + run.damage > 0, 'expected a live rally');
  assert.ok(run.seconds > 0 && run.seconds <= 12);
  assert.deepEqual(opening(), run);
});

test('opening diagnostics count one fight per boss and track actual campaign recovery', async () => {
  const { Game } = await import('../src/game.js');
  const { STEP } = await import('../src/timing.js');
  const run = (aid) => campaign(Game, STEP, 1366, 600, 'balance-1', false, aid);
  const normal = run(false);
  const assisted = run(true);
  for (const result of [normal, assisted]) {
    assert.equal(result.result, 'reached');
    assert.equal(result.level, 11);
    assert.equal(result.fights, 16);
    assert.equal(result.bosses, 2);
    assert.equal(result.lossStartHp, null);
    assert.equal(result.lossDamage, null);
  }
  assert.equal(normal.aid, false);
  assert.equal(assisted.aid, true);
  assert.ok(assisted.recovered > normal.recovered);
  assert.ok(assisted.remainingHp > normal.remainingHp);
});

test('a fatal fight reports its starting health separately from total damage', async () => {
  const { Game } = await import('../src/game.js');
  const { STEP } = await import('../src/timing.js');
  // Force one terminal event so this check survives future changes in tuning.
  class FirstRoundLoss extends Game {
    update() {
      this.hurtPlayer(this.player.hp);
    }
  }
  const result = campaign(FirstRoundLoss, STEP, 844, 293, 'loss', false, true);
  assert.equal(result.result, 'gameover');
  assert.equal(result.fights, 1);
  assert.equal(result.bosses, 0);
  assert.equal(result.lossStartHp, result.lossMaxHp);
  assert.ok(result.lossStartHp > 0);
  assert.equal(result.lossDamage, 1);
  assert.equal(result.recovered, 0);
});
