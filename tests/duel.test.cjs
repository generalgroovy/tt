const test = require('node:test');
const assert = require('node:assert/strict');

async function gameFor(court, code, replay) {
  const { Game } = await import('../src/game.js');
  const { COURTS } = await import('../src/duel.js');
  const g = new Game({}, {});
  g.newRun(false, { duel: { court, code, replay } });
  assert.deepEqual([g.W, g.H], COURTS[court]);
  return g;
}

test('daily code uses UTC and links never launch a malformed or executable payload', async () => {
  const { cleanCode, dayCode, readLink } = await import('../src/duel.js');
  assert.equal(dayCode(new Date('2027-01-02T00:15:00+02:00')), '20270101');
  assert.equal(cleanCode(' Orbit-5 '), 'ORBIT-5');
  for (const bad of ['', 'ß', '-1', 'x'.repeat(17), {}, 'x:y', 'a/b', 'a&b'])
    assert.equal(cleanCode(bad), '');
  assert.equal(readLink('#duel=HERO&court=__proto__'), null);
  assert.deepEqual(readLink('#duel=Moon&court=tall'), { code: 'MOON', court: 'tall' });
  const { loadBests } = await import('../src/duel-controls.js');
  assert.deepEqual(loadBests('{"score":0}'), []);
  assert.deepEqual(loadBests('[["1/MOON/tall",42],["bad",-2]]'), [['1/MOON/tall', 42]]);
});

test('same code generates the same challenge, independently of other games and aim duration', async () => {
  const a = await gameFor('wide', 'NOVA'),
    b = await gameFor('wide', 'NOVA');
  const c = await gameFor('wide', 'PULSAR');
  assert.notDeepEqual(a.blocks, c.blocks);
  for (let i = 0; i < 600; i++) a.update(1 / 120);
  assert.equal(a.clock, 0);
  assert.equal(a.challenge.seconds, 60);
  assert.deepEqual(a.blocks, b.blocks);
  assert.deepEqual(a.enemy, b.enemy);
  a.launchFreeServe();
  b.launchFreeServe();
  a.reducedMotion = true;
  for (let i = 0; i < 700; i++) {
    a.update(1 / 120);
    c.update(1 / 120);
    b.update(1 / 120);
  }
  assert.deepEqual(a.enemy, b.enemy);
  assert.deepEqual(a.blocks, b.blocks);
  assert.equal(a.score, b.score);
  a.paused = true;
  const ticks = a.challenge.ticks;
  a.update(1 / 120);
  assert.equal(a.challenge.ticks, ticks);
});

for (const court of ['wide', 'tall'])
  test(court + ' replay reproduces player, rival and terminal outcome with effects changed', async () => {
    const { decodeReplay, DUEL_TICKS } = await import('../src/duel.js');
    const g = await gameFor(court, 'ORBIT-5');
    g.keys.add('KeyD');
    for (let i = 0; i < 32; i++) g.update(1 / 120);
    g.keys.clear();
    g.launchFreeServe();
    for (let i = 0; i <= DUEL_TICKS && g.mode === 'playing'; i++) {
      g.pointer = { x: 56, y: g.H / 2 + Math.cos(i / 123) * 115, active: true };
      if (i % 148 < 50) g.keys.add('KeyW');
      else g.keys.clear();
      g.update(1 / 120);
    }
    assert.equal(g.mode, 'duel-result');
    const saved = g.challenge.recording(g.score);
    const tape = decodeReplay(JSON.stringify(saved));
    assert.deepEqual(tape, saved);
    const h = await gameFor(court, tape.code, tape);
    h.reducedMotion = true;
    for (let i = 0; i < tape.ticks; i++) h.update(1 / 120);
    assert.equal(h.mode, 'duel-result');
    assert.equal(h.challenge.matched, true);
    assert.deepEqual(h.blocks, g.blocks);
    assert.deepEqual(h.enemy, g.enemy);
    assert.deepEqual(
      [h.player.x, h.player.y, h.player.hp, h.score],
      [g.player.x, g.player.y, g.player.hp, g.score]
    );
    assert.equal(h.challenge.returns, g.challenge.returns);
    assert.equal(h.challenge.breaks, g.challenge.breaks);
    for (const entry of [
      { version: 0 },
      { court: [court] },
      { frames: [] },
      { frames: [[0, 1e9, 0, 0, 0, 0, 0, 1]] },
      { ticks: 7201 },
      { frames: [tape.frames[0], tape.frames[0]] },
      { score: -1 }
    ])
      assert.equal(decodeReplay(JSON.stringify({ ...tape, ...entry })), null);
    assert.equal(decodeReplay('{broken'), null);
  });

test('winning, losing and expiring duels cannot award campaign points or change checkpoints', async () => {
  for (const outcome of ['win', 'loss', 'time']) {
    const g = await gameFor('tall', 'BEAM');
    g.onFinish = g.onUpgrade = () => assert.fail('Campaign callback in duel');
    g.launchFreeServe();
    if (outcome === 'time') g.challenge.ticks = 7199;
    if (outcome === 'win') {
      g.hitEnemy(7, 0, 0);
      assert.equal(g.bossPhase, 'defense');
      assert.equal(g.enemy.hp, 3);
      assert.equal(g.enemy.maxHp, 3);
      g.hitEnemy(3, 0, 0);
    }
    if (outcome === 'loss') g.hurtPlayer(5);
    // Simulate the end-of-tick decision after a forced win or loss.
    if (outcome === 'time') g.update(1 / 120);
    else g.challenge.afterStep(g);
    assert.equal(g.mode, 'duel-result');
    assert.equal(g.challenge.outcome, outcome);
    assert.equal(g.challenge.bonus, outcome === 'win' ? 3500 : 0);
    g.saveBest();
    assert.equal(g.best, 0);
  }
});

test('return drill grades ten incoming shots and restarts without campaign consequences', async () => {
  const { loadGame } = require('./game-harness.cjs');
  const g = await loadGame();
  g.practice.startDrill();
  for (let n = 0; n < 10; n++) {
    assert.ok(g.launchFreeServe());
    assert.ok(g.balls[0].vx < 0);
    assert.equal(g.launchFreeServe(), false);
    for (let i = 0; i < 500 && !g.freeServe; i++) g.update(1 / 120);
    assert.equal(g.practice.drill.attempts, n + 1);
    assert.equal(g.freeServe, true);
  }
  assert.ok(g.practice.drill.hits > 0 && g.practice.drill.hits < 10);
  assert.equal(g.score, 0);
  assert.equal(g.player.hp, 5);
  g.launchFreeServe();
  assert.equal(g.practice.drill.attempts, 0);
  g.newRun();
  assert.equal(g.practice.drill, null);
});

test('narrow courts pace inbound shots, boss health recovery and grant skipping', async () => {
  const { loadGame } = require('./game-harness.cjs');
  const g = await loadGame();
  g.level = 100;
  g.resize(390, 583);
  const b = g.makeBall(195, 253, -3000, 0, 0, 'enemy');
  g.stabilize(b);
  assert.ok((195 - 70) / Math.abs(b.vx) >= 0.219);
  g.level = 0;
  g.beginRound();
  g.player.hp = 2;
  g.hitEnemy(999, 0, 0);
  assert.equal(g.player.hp, 2);
  g.mods.ballSpeed = 2.15;
  g.bossEnemyServeBall.timer = 0;
  g.update(1 / 120);
  assert.ok(Math.hypot(g.balls[0].vx, g.balls[0].vy) < 620);
  g.hitEnemy(999, 0, 0);
  assert.equal(g.player.hp, 4);
  const { draftUpgrades } = await import('../src/upgrade-model.js');
  g.createDraft = () => {
    g.draft = draftUpgrades([], g);
    g.mode = 'upgrade';
  };
  const score = g.score;
  let saved = 0;
  g.onUpgrade = () => saved++;
  for (let i = 0; i < 55; i++) g.update(1 / 120);
  assert.equal(g.mode, 'playing');
  assert.equal(g.score, score + 500);
  assert.equal(saved, 1);
  assert.equal(g.relics.at(-1), 'bonus');
});

test('slowing a replay after slow frames never catches up a hidden backlog', async () => {
  const { createClock, STEP, MAX_STEPS } = await import('../src/timing.js');
  const advance = createClock({ mode: 'playing', update: (dt) => assert.equal(dt, STEP) });
  advance(0);
  for (let i = 1; i <= 20; i++) assert.equal(advance(50 * i, 1.5), MAX_STEPS);
  assert.equal(advance(1000 + 1000 / 60, 0.5), 1);
  assert.equal(advance(1000 + 2000 / 60, 1.5), 3);
});
