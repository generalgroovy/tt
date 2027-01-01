const { test } = require('node:test');
const assert = require('node:assert/strict');

async function challenge(kind, court = 'wide', replay = null) {
  const { Game } = await import('../src/game.js');
  const g = new Game({}, {});
  g.reducedMotion = true;
  g.recoveryAid = true;
  g.newRun(false, { duel: { kind, court, code: 'RING-8', replay } });
  g.onUpgrade = g.onFinish = () => assert.fail('Campaign callback in challenge');
  return g;
}

function simulate(g, control) {
  for (let i = 0; i < 11000 && g.mode === 'playing'; i++) {
    if (control) control(g, i);
    g.update(1 / 120);
  }
  assert.equal(g.mode, 'duel-result');
  assert.equal(g.assisted, false);
  assert.equal(g.best, 0);
}

function aim(g, t) {
  const d = g.challenge;
  // Aiming is intentional. The simulation owns every crossing and collision.
  if (d.kind === 'precision') {
    if (g.freeServe) {
      g.player.angleLocked = true;
      g.player.manualAngle = 0;
      g.pointer = { x: 65, y: d.ring.y, active: true };
      if (t % 20 === 19) g.launchFreeServe();
    }
    return;
  }
  if (!d.started) g.launchFreeServe();
  const b = g.balls.find((ball) => ball.vx < 0);
  if (b) g.pointer = { x: 60, y: b.y, active: true };
}

for (const kind of ['duel', 'rush', 'precision', 'survival'])
  for (const court of ['wide', 'tall']) {
    test(kind + ' / ' + court + ' replays match through seeks, pause and visual changes', async () => {
      const { decodeReplay } = await import('../src/duel.js');
      const { advanceSeek, seekReplay } = await import('../src/replay-controls.js');
      const g = await challenge(kind, court);
      const d = g.challenge;
      g.update(1 / 120);
      assert.equal(d.ticks, 0);
      simulate(g, aim);
      const original = d.recording(g.score);
      const tape = decodeReplay(JSON.stringify(original));
      assert.deepEqual(tape, original);
      assert.equal(d.marks.length > 0, true);
      if (kind === 'precision') {
        assert.equal(d.outcome, 'win');
        assert.equal(d.targets, 8);
        assert.equal(d.launches.length, 7);
      }
      if (kind === 'survival') {
        assert.equal(d.outcome, 'win');
        assert.ok(d.returns >= 10);
        assert.equal(d.ticks, 5400);
      }
      if (kind === 'rush') assert.ok(d.bosses > 0);
      const h = await challenge(kind, court, tape);
      h.reducedMotion = false;
      const events = [];
      h.cue = (e) => events.push(e);
      h.challenge.rate = 1.5;
      for (const fraction of [0.7, 0.2, 0, 0.54]) {
        const tick = Math.floor(d.ticks * fraction);
        seekReplay(h, tick);
        let batches = 0,
          now = 0;
        while (h.challenge.seekTo != null && batches++ < 500) advanceSeek(h, () => (now += 7));
        assert.equal(h.challenge.ticks, tick);
        assert.equal(h.paused, true);
        assert.equal(h.challenge.rate, 1.5);
      }
      assert.deepEqual(events, []);
      h.paused = false;
      simulate(h);
      assert.equal(h.challenge.matched, true);
      assert.equal(h.challenge.returns, d.returns);
      assert.equal(h.challenge.targets, d.targets);
      assert.equal(h.challenge.shots, d.shots);
      assert.equal(h.challenge.bosses, d.bosses);
      assert.deepEqual(tape, original);
      console.log(kind, court, d.outcome, d.ticks, g.score, d.bosses, d.returns);
    });
  }

test('older duel links and recordings stay playable, malformed modes, events and shots are ignored', async () => {
  const { readLink, decodeReplay } = await import('../src/duel.js');
  const g = await challenge('duel');
  simulate(g, aim);
  const old = g.challenge.recording(g.score);
  delete old.kind;
  delete old.launches;
  delete old.marks;
  const h = await challenge('duel', 'wide', decodeReplay(JSON.stringify(old)));
  simulate(h);
  assert.equal(h.challenge.matched, true);
  assert.equal(readLink('#duel=A&court=wide&mode=constructor'), null);
  assert.deepEqual(readLink('#duel=astro&court=tall&mode=precision'), {
    code: 'ASTRO',
    court: 'tall',
    kind: 'precision'
  });
  for (const field of [
    { kind: '__proto__' },
    { kind: [] },
    { marks: [[2, 'bad']] },
    { marks: [[-1, 'point']] },
    {
      marks: [
        [2, 'point'],
        [2, 'hurt']
      ]
    },
    { launches: [[1, 0]] },
    { kind: 'precision', launches: [[4, 9]] }
  ])
    assert.equal(decodeReplay(JSON.stringify({ ...old, ...field })), null);
});

test('record library separates formats and courts, keeps stronger attempts and bounds history', async () => {
  const { scoreKey, retainRecord } = await import('../src/replay-library.js');
  assert.equal(scoreKey('NOVA', 'wide', 'duel'), '1/NOVA/wide');
  assert.notEqual(scoreKey('NOVA', 'tall', 'duel'), scoreKey('NOVA', 'tall', 'rush'));
  let rows = [];
  const base = { code: 'NOVA', court: 'wide', kind: 'duel', score: 40 };
  rows = retainRecord(rows, base, 1);
  rows = retainRecord(rows, { ...base, score: 10 }, 2);
  assert.equal(rows[0].tape.score, 40);
  for (let i = 0; i < 18; i++) rows = retainRecord(rows, { ...base, code: 'DAY-' + i }, i + 3);
  assert.equal(rows.length, 12);
  assert.equal(rows.at(-1).tape.code, 'DAY-6');
});

test('precision misses cost time, a second launch is recorded and rotation can preserve the timer', async () => {
  const g = await challenge('precision', 'tall');
  g.launchFreeServe();
  while (!g.freeServe) g.update(1 / 120);
  assert.equal(g.challenge.targets, 0);
  assert.equal(g.challenge.shots, 1);
  const before = g.challenge.ticks;
  g.update(1 / 120);
  assert.equal(g.challenge.ticks, before + 1);
  g.paused = true;
  g.update(1 / 120);
  assert.equal(g.challenge.ticks, before + 1);
  g.paused = false;
  g.launchFreeServe();
  simulate(g);
  assert.equal(g.challenge.outcome, 'time');
  assert.equal(g.challenge.ticks, 5400);
  assert.equal(g.player.hp, 5);
});

test('survival on both courts accelerates and loses on the third undefended feed', async () => {
  for (const court of ['wide', 'tall']) {
    const g = await challenge('survival', court);
    const speed = (t) => {
      const ball = { vx: -1500, vy: 0, spin: 0 };
      g.challenge.ticks = t;
      g.stabilize(ball);
      return Math.abs(ball.vx);
    };
    assert.ok(speed(5100) > speed(0));
    g.launchFreeServe();
    simulate(g);
    assert.equal(g.challenge.outcome, 'loss');
    assert.equal(g.challenge.damage, 3);
  }
});
