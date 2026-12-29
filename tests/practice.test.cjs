const { test } = require('node:test');
const assert = require('node:assert/strict');

async function setup() {
  const { Game } = await import('../src/game.js');
  const game = new Game({ style: {} }, {});
  game.practice.start();
  return { game, practice: game.practice };
}

test('performed actions teach a charged shot, with no blocks, health loss or record writes', async () => {
  const { game, practice } = await setup();
  assert.equal(practice.step, 0);
  assert.equal(game.blocks.length, 0);
  assert.equal(game.targetBlocks(), 0);
  game.player.x += 30;
  game.update(0.01);
  assert.equal(practice.step, 1);
  practice.tilt(1);
  game.player.angle = game.player.manualAngle;
  game.update(0.01);
  assert.equal(practice.step, 2);
  practice.spinTo(1);
  for (let n = 0; n < 35; n++) game.update(0.01);
  assert.equal(practice.step, 3);
  assert.equal(game.freeServe, true);
  game.launchFreeServe();
  assert.equal(practice.step, 4);
  game.hurtPlayer(1);
  game.hitEnemy(5);
  game.score = 500;
  game.saveBest();
  assert.equal(game.player.hp, 5);
  assert.equal(game.enemy.hp, game.enemy.maxHp);
  assert.equal(game.best, 0);
  game.newRun();
  assert.equal(practice.active, false);
  assert.equal(practice.spin, 0);
  assert.ok(game.targetBlocks() > 0);
  game.hurtPlayer(1);
  game.hitEnemy(1, 100, 100);
  game.saveBest();
  assert.equal(game.player.hp, 4);
  assert.equal(game.enemy.hp, 1);
  assert.ok(game.best > 0);
});

test('touch spin latches, keyboard wins temporarily, neutral clears charge and tilt is bounded', async () => {
  const { game, practice } = await setup();
  const { CFG } = await import('../src/config.js');
  practice.spinTo(-1);
  game.updateSpinIntent(0, 0.1);
  const before = game.spinIntent;
  assert.ok(before < 0);
  game.updateSpinIntent(1, 0.02);
  assert.ok(game.spinIntent > before);
  practice.spinTo(0);
  assert.equal(game.spinIntent, 0);
  for (let i = 0; i < 100; i++) practice.tilt(1);
  assert.equal(game.player.manualAngle, CFG.paddle.maxAngle);
  game.paused = true;
  game.player.x += 50;
  practice.spinTo(-1);
  practice.tilt(-1);
  game.update(0.01);
  assert.equal(practice.step, 0);
  assert.equal(practice.spin, 0);
  assert.equal(game.player.manualAngle, CFG.paddle.maxAngle);
});

test('control guidance explains pause, opponent serve, practice progress and normal rally', async () => {
  const { game } = await setup();
  const { controlMessage } = await import('../src/practice-controls.js');
  assert.match(controlMessage(game), /1 \/ 4/);
  game.paused = true;
  assert.match(controlMessage(game), /Paused.*Resume/);
  game.newRun();
  assert.match(controlMessage(game), /Your serve/);
  game.freeServe = false;
  assert.match(controlMessage(game), /Rally.*protect your health/);
  game.bossEnemyServeBall = {};
  assert.match(controlMessage(game), /Opponent serving/);
});

test('practice gates count only outbound crossings and reset without changing the saved score', async () => {
  const { game, practice } = await setup();
  assert.equal(practice.target(), null);
  practice.step = 4;
  const { x, y } = practice.target();
  practice.checkTarget({ x: x - 10, prevX: x + 10, y, prevY: y });
  practice.checkTarget({ x: x + 10, prevX: x - 10, y: y + 60, prevY: y + 60 });
  assert.equal(practice.targets, 0);
  game.launchFreeServe();
  for (let n = 0; n < 120; n++) game.update(0.008);
  assert.equal(practice.targets, 1);
  assert.notEqual(practice.target().y, y);
  practice.start();
  assert.equal(practice.targets, 0);
  assert.equal(game.best, 0);
});
