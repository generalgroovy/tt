const { test } = require('node:test');
const assert = require('node:assert/strict');

async function load(t) {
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
    const g = new Game({ focus() {} }, {});
    const button = {
      addEventListener(_, fn) {
        this.resume = fn;
      }
    };
    installCheckpoint(g, button);
    return { g, button };
  }
  return { setup, map, ...setup() };
}

test('recovery is chosen at start, cannot rescue a lethal hit and has its own record', async (t) => {
  const { g, map } = await load(t);
  g.recoveryAid = true;
  g.newRun();
  g.recoveryAid = false;
  g.player.hp = 1;
  g.hitEnemy(50, 0, 0);
  assert.equal(g.recovered, 4);
  assert.equal(g.player.hp, 5);
  g.saveBest();
  assert.equal(g.best, 0);
  assert.equal(g.assistedBest, g.score);
  assert.equal(map.get('qp-aided-best'), String(g.score));
  g.newRun();
  g.player.hp = 1;
  g.hitEnemy(50, 0, 0);
  assert.equal(g.player.hp, 2);
  g.recoveryAid = true;
  g.newRun();
  g.hurtPlayer(5);
  assert.equal(g.mode, 'gameover');
  assert.equal(g.player.hp, 0);
  g.newRun(true);
  assert.equal(g.assisted, false);
  assert.equal(g.campaign, null);
});

test('legacy saves and assisted saves retain original rules after the setting changes', async (t) => {
  const { setup, map } = await load(t);
  const { decodeCheckpoint } = await import('../src/checkpoint.js');
  for (const aid of [true, false]) {
    const { g } = setup();
    g.recoveryAid = aid;
    g.newRun();
    g.createDraft();
    g.chooseRelic(0);
    const raw = map.get('qp-round-v1');
    assert.equal(Boolean(decodeCheckpoint(raw).assisted), aid);
    assert.equal(decodeCheckpoint(JSON.stringify({ ...JSON.parse(raw), assisted: 'true' })), null);
    const other = setup();
    other.g.recoveryAid = !aid;
    other.button.resume();
    assert.equal(other.g.assisted, aid);
    assert.equal(other.g.campaign.resumed, true);
    assert.equal(other.g.campaign.rounds.length, 0);
    other.g.newRun();
    assert.equal(other.g.assisted, !aid);
  }
});

test('round review excludes aiming, pause and absorbed damage, and records recovery', async (t) => {
  const { g } = await load(t);
  const { readReport } = await import('../src/campaign.js');
  g.newRun();
  g.update(1 / 120);
  assert.equal(g.campaign.snapshot(g, 'paused'), null);
  g.launchFreeServe();
  g.mods.shield = 1;
  g.hurtPlayer(1);
  g.hurtPlayer(1, 'spikes');
  g.hurtPlayer(1);
  for (let i = 0; i < 15; i++) g.update(1 / 120);
  g.paused = true;
  for (let i = 0; i < 30; i++) g.update(1 / 120);
  g.paused = false;
  g.player.inv = 0;
  g.hurtPlayer(1);
  g.hitEnemy(50, 0, 0);
  const report = g.campaign.snapshot(g, 'paused');
  const row = report.rounds[0];
  assert.deepEqual(
    [row.hp, row.endHp, row.saves, row.spikes, row.misses, row.recovered, row.seconds],
    [5, 4, 1, 1, 1, 1, 0.1]
  );
  assert.equal(row.cleared, true);
  const safe = readReport(JSON.stringify({ ...report, other: 'redacted' }));
  assert.deepEqual(safe, report);
  for (const variant of [
    { result: 'unknown' },
    { rounds: [row, row] },
    { rounds: [{ ...row, spikes: -1 }] },
    { rounds: [{ ...row, hp: 1000 }] }
  ])
    assert.equal(readReport(JSON.stringify({ ...report, ...variant })), null);
  assert.equal(readReport('bad'), null);
});

test('a blocked database keeps playable records in memory without modifying campaign progress', async (t) => {
  const { ReplayLibrary } = await import('../src/replay-library.js');
  const { g, map } = await load(t);
  map.set('qp-round-v1', 'existing data');
  const library = new ReplayLibrary();
  g.newRun(false, { duel: { code: 'SUN', court: 'wide', kind: 'survival' } });
  g.launchFreeServe();
  while (g.mode === 'playing') g.update(1 / 120);
  const recording = g.challenge.recording(g.score);
  library.save(recording);
  await library.ready;
  assert.equal(library.temporary, true);
  assert.deepEqual(library.rows[0].tape, recording);
  assert.equal(map.get('qp-round-v1'), 'existing data');
});

test('silent captions preserve urgent signals, differentiate misses and stay off when disabled', async () => {
  const { installCues } = await import('../src/interface.js');
  const g = { clock: 0 };
  const cue = installCues(g, undefined);
  cue('damage');
  assert.equal(g.caption, undefined);
  g.captions = true;
  cue('warning');
  cue('point');
  assert.equal(g.caption.text, 'Boss serving');
  g.clock = 1;
  cue('shield');
  assert.equal(g.caption.text, 'Shield used');
  cue('damage');
  assert.equal(g.caption.text, 'Health lost');
  g.challenge = { kind: 'precision' };
  cue('damage');
  assert.equal(g.caption.text, 'Missed');
});
