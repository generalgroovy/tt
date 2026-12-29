const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./game-harness.cjs');

test('equal elapsed time at common refresh rates, bounded stalls and frozen pause', async () => {
  const { createClock, STEP, MAX_STEPS } = await import('../src/timing.js');
  for (const hz of [30, 60, 90, 120, 144]) {
    const game = await loadGame();
    const advance = createClock(game);
    for (let i = 0; i <= hz; i++) advance((1000 * i) / hz);
    assert.ok(Math.abs(game.clock - 1) < 1e-8, hz);
    game.paused = true;
    advance(5000);
    const time = game.clock;
    game.paused = false;
    assert.equal(advance(15000), MAX_STEPS);
    assert.ok(Math.abs(game.clock - time - MAX_STEPS * STEP) < 1e-8);
    const before = game.clock;
    for (let i = 1; i <= hz; i++) advance(15000 + (1000 * i) / hz, 0.6);
    assert.ok(Math.abs(game.clock - before - 0.6) < 1e-8);
  }
});

test('level 100 leaves a legal path around the rival on short courts and restores the original height', async () => {
  const game = await loadGame();
  game.level = 100;
  game.enemy = game.makeEnemy();
  const nominal = game.enemy.baseH;
  for (const h of [196, 224, 293, 600]) {
    game.resize(844, h, 2);
    const p = game.enemy;
    p.y = h / 2;
    const ball = { x: p.x + 20, y: game.arenaTop() + 8, r: 7, prevX: p.x - 30, prevY: game.arenaTop() + 8 };
    assert.equal(game.sweptPaddleHit(p, ball), null);
    assert.ok(p.y + p.h / 2 <= game.enemyZone().y2);
  }
  assert.equal(game.enemy.h, nominal);
});

test('resizing preserves held balls, coordinates, motion bases and practice progress', async () => {
  const g = await loadGame();
  g.practice.start();
  g.resize(390, 620, 2);
  g.update(0.01);
  assert.equal(g.practice.step, 0);
  assert.equal(g.freeServeBall.y, g.player.y);
  const block = g.makeBlock(150, 210, 'moving');
  block.x += 30;
  g.blocks = [block];
  g.resize(390, 620, 1);
  assert.equal(block.baseX, 150);
  assert.equal(block.x, 180);
  g.launchFreeServe();
  const hp = g.enemy.hp;
  g.balls[0].x = 240;
  g.resize(780, 310, 1);
  assert.equal(g.balls[0].x, 480);
  assert.equal(g.balls[0].prevX, 480);
  assert.equal(block.baseX, 300);
  assert.equal(g.enemy.hp, hp);
  assert.equal(g.balls.length, 1);
});

test('fork, pinhole and collapse keep their intended outgoing direction through stabilization', async () => {
  const g = await loadGame(),
    p = g.player;
  g.mods.pathFork = 1;
  g.spinIntent = 1.18;
  const ball = g.makeBall(p.x - 25, p.y, -1000, 0, 0, 'enemy');
  ball.prevX = p.x + 50;
  assert.ok(g.paddleHit(ball, p, true));
  const child = g.balls[1];
  assert.equal(child.lastHit, 'player');
  g.stabilize(child);
  assert.ok(child.vx > 0);
  g.balls = [ball];
  ball.vx = -1000;
  g.pinholeSplit(ball, 300, 200);
  for (const other of g.balls.slice(1)) {
    g.stabilize(other);
    assert.ok(other.vx < 0);
  }
  g.balls[1].vx = 1200;
  g.collapseWave(g.balls[1], 300, 200);
  g.stabilize(g.balls[2]);
  assert.ok(g.balls[2].vx > 0);
});

test('a lethal spike saves the final score, including the block bonus', async () => {
  const g = await loadGame(),
    o = g.makeBlock(300, 200, 'spike');
  const ball = g.makeBall(300, 200, -1000, 0, 0, 'enemy');
  g.blocks = [o];
  g.player.hp = 1;
  g.handleBlock(o, ball, 0, 300, 200);
  assert.equal(g.mode, 'gameover');
  assert.equal(g.best, g.score);
  assert.ok(g.score > 80);
});

test('broad phase agrees with exact swept tests on seeded paths including tangencies', async () => {
  const { firstBlockContact } = await import('../src/skill-depth.js');
  const { sweepCircleRect } = await import('../src/collision.js');
  const { circleRect } = await import('../src/utils.js');
  let state = 42;
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const block = { x: 100, y: 100, w: 20, h: 18 };
  for (let n = 0; n < 2000; n++) {
    const from = { x: random() * 200, y: random() * 200 };
    const b = { x: random() * 200, y: random() * 200, r: 7, prevX: from.x, prevY: from.y };
    if (n === 0) {
      b.y = from.y = b.prevY = 93;
      b.x = 180;
      from.x = b.prevX = 10;
    }
    assert.equal(
      Boolean(firstBlockContact([block], b)),
      Boolean(sweepCircleRect(from, b, 7, block) || circleRect(b, block))
    );
  }
});

test('invalid live coordinates and a stationary ball recover before the next collision', async () => {
  const g = await loadGame();
  g.launchFreeServe();
  const b = g.balls[0];
  g.clock = NaN;
  b.x = Infinity;
  g.player.y = NaN;
  g.update(0.01);
  assert.ok(Number.isFinite(g.clock + b.x + b.y + g.player.y));
  b.vx = b.vy = 0;
  g.update(0.01);
  assert.ok(b.vx > 0);
});
