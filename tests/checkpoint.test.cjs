const { test } = require('node:test');
const assert = require('node:assert/strict');

test('checkpoint rejects malformed, excessive, impossible or unknown histories', async () => {
  const { decodeCheckpoint } = await import('../src/checkpoint.js');
  const data = { level: -4, score: 530, hp: 5, shield: 0, phaseShields: 0, relics: ['wide'] };
  assert.deepEqual(decodeCheckpoint(JSON.stringify(data)), data);
  for (const raw of ['', '{', ' '.repeat(4100), 'null', '[]']) assert.equal(decodeCheckpoint(raw), null);
  for (const changes of [
    { level: 100 },
    { level: -5 },
    { score: -1 },
    { hp: 555 },
    { shield: 8 },
    { phaseShields: -1 },
    { relics: ['bogus'] },
    { relics: ['phase'] },
    { relics: ['__proto__'] },
    { relics: [] }
  ]) {
    assert.equal(decodeCheckpoint(JSON.stringify({ ...data, ...changes })), null);
  }
});

test('round checkpoint restores actual choices, health and a held serve, independent of practice and new tabs', async (t) => {
  const { Game } = await import('../src/game.js');
  const { installCheckpoint } = await import('../src/checkpoint.js');
  const map = new Map();
  global.localStorage = { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) };
  global.window = { addEventListener() {} };
  t.after(() => {
    delete global.localStorage;
    delete global.window;
  });
  function setup() {
    const game = new Game({ focus() {} }, {});
    const button = {
      addEventListener(_type, handler) {
        this.resume = handler;
      }
    };
    installCheckpoint(game, button);
    return { game, button };
  }
  const { game, button } = setup();
  assert.ok(button.hidden);
  game.newRun();
  game.score = 655;
  game.player.hp = 3;
  game.mods.shield = 1;
  game.createDraft();
  game.chooseRelic(0);
  assert.equal(button.hidden, false);
  const old = map.get('qp-round-v1');
  game.practice.start();
  game.hurtPlayer(100);
  assert.equal(map.get('qp-round-v1'), old);
  const a = setup(),
    b = setup();
  for (const entry of [a, b]) {
    entry.button.resume();
    const g = entry.game;
    assert.equal(g.level, -4);
    assert.equal(g.score, 655);
    assert.equal(g.player.hp, 3);
    assert.equal(g.mods.shield, 1);
    assert.ok(g.freeServe);
    assert.equal(g.balls.length, 0);
    assert.equal(g.practiceMode, false);
    assert.deepEqual(g.relics, JSON.parse(old).relics);
  }
  b.game.createDraft();
  b.game.chooseRelic(0);
  const newer = map.get('qp-round-v1');
  assert.notEqual(newer, old);
  for (const entry of [a, b]) {
    entry.game.mods.shield = 0;
    entry.game.mods.phaseShields = 0;
    entry.game.hurtPlayer(100);
    assert.equal(entry.game.mode, 'gameover');
    assert.equal(map.get('qp-round-v1'), entry === a ? newer : '');
  }
});
