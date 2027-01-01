// Reproducible sample of real rallies. This is a steering heuristic, not a human player.
const assert = require('node:assert/strict');
const courts = [
  [1366, 600],
  [844, 293],
  [390, 583]
];
const stages = [-5, 0, 10, 35, 40, 70, 83, 100];
const priorities = ['meteor', 'wide', 'heart', 'phaseguard', 'phase', 'renorm', 'echo'];

function pickUpgrade(game) {
  const slots = priorities.map((id) => game.draft.findIndex((r) => r.id === id));
  game.chooseRelic(slots.find((index) => index >= 0) ?? 0);
}

// Enter a stage through ordinary upgrade choices. Skipping earlier fights means a
// fresh health pool, not the losses and healing a continuing player would carry.
function prepare(Game, width, height, level, seed, aid = false) {
  const game = new Game({ style: {} }, { hidden: true });
  game.resize(width, height);
  game.reducedMotion = true;
  game.skipIntro = false;
  game.recoveryAid = aid;
  game.newRun(false, { seed });
  assert.equal(game.assisted, aid, 'expected the requested campaign recovery rule');
  while (game.level < level) {
    const previous = game.level;
    game.createDraft();
    if (game.mode === 'upgrade') pickUpgrade(game);
    assert.equal(game.level, previous + 1);
  }
  assert.equal(game.level, level);
  return game;
}

// Re-aim every 100 ms. Estimate a wall bounce but do not consult future inputs,
// block contacts or the random stream. Arrow keys move the paddle at game speed.
function steer(game) {
  const p = game.player;
  let aim = game.H / 2,
    nearest = Infinity;
  for (const ball of game.balls) {
    if (ball.vx >= 0 || ball.x <= p.x) continue;
    const t = (p.x - ball.x) / ball.vx;
    if (t >= nearest) continue;
    nearest = t;
    aim = game.predictY(ball, Math.min(0.5, t));
  }
  game.keys.clear();
  if (Math.abs(aim - p.y) > 22) game.keys.add(aim > p.y ? 'ArrowDown' : 'ArrowUp');
}

function play(Game, step, width, height, level, seed, seconds = 45) {
  const game = prepare(Game, width, height, level, seed);
  const cues = { point: 0, damage: 0, hit: 0, block: 0 };
  game.cue = (event) => {
    if (Object.hasOwn(cues, event)) cues[event]++;
  };
  const arrivals = [];
  const entered = new WeakMap();
  const interval = Math.round(0.1 / step);
  const limit = Math.round(seconds / step);
  let tick = 0;
  assert.ok(game.launchFreeServe());
  for (; tick < limit && game.mode === 'playing'; tick++) {
    if (tick % interval === 0) steer(game);
    // Measure the time from entering the left half to reaching the paddle
    // plane. Ignore interrupted approaches. New balls in this half count too.
    for (const b of game.balls) {
      if (b.vx >= 0 || b.x > width / 2) {
        entered.delete(b);
      } else if (!entered.has(b)) {
        entered.set(b, tick);
      }
    }
    game.update(step);
    for (const b of game.balls) {
      const start = entered.get(b);
      if (start === undefined || start < 0) continue;
      // The collision solver moves a returned ball out of the paddle in the same step.
      const returned = b.vx > 0 && b.lastHit === 'player' && b.paddleCooldown > 0.05;
      if (returned || b.x <= game.player.x + b.r + game.player.w / 2) {
        arrivals.push(Math.round((tick + 1 - start) * step * 1000));
        entered.set(b, -1);
      }
    }
    assert.ok(Number.isFinite(game.player.hp + game.enemy.hp + game.score));
  }
  assert.ok(['cleared', 'playing', 'gameover'].includes(game.mode));
  return {
    width,
    height,
    level,
    seed,
    result: game.mode,
    seconds: +(tick * step).toFixed(2),
    ...cues,
    arrivals
  };
}

// Exercise the real transition path. No forced clears or mid-run resets.
// Count only healing applied at round completion.
function campaign(Game, step, width, height, seed, full, aid = false) {
  const game = prepare(Game, width, height, -5, seed, aid);
  const interval = Math.round(0.1 / step);
  const limit = Math.round((full ? 1800 : 300) / step);
  let round,
    fights = 0,
    bosses = 0,
    tick = 0,
    recovered = 0,
    damage = 0,
    lowestHp = game.player.hp;
  game.cue = (event) => {
    if (event === 'damage') damage++;
  };
  const finished = () => game.mode === 'victory' || game.mode === 'gameover';
  while (tick < limit && !finished()) {
    if (!full && game.level === 11) break;
    if (game.mode === 'upgrade') {
      pickUpgrade(game);
      assert.notEqual(game.mode, 'upgrade', 'draft must advance');
      continue;
    }
    // Sample on entry, after upgrade effects. This also covers automatic grants.
    // The defense phase stays in the same round as the first boss phase.
    if (game.mode === 'playing' && game.level !== round?.level) {
      round = { level: game.level, hp: game.player.hp, maxHp: game.mods.maxHp, damage };
      fights++;
      if (game.isBossLevel()) bosses++;
    }
    if (game.freeServe && !game.bossEnemyServeBall) assert.ok(game.launchFreeServe());
    if (tick % interval === 0) steer(game);
    const before = game.mode;
    game.update(step);
    if (before === 'playing' && game.mode === 'cleared') recovered += game.recovered;
    lowestHp = Math.min(lowestHp, game.player.hp);
    tick++;
  }
  const result = finished() ? game.mode : !full && game.level === 11 ? 'reached' : 'timeout';
  return {
    court: width + 'x' + height,
    seed,
    aid,
    result,
    level: game.level,
    seconds: Math.round(tick * step),
    lowestHp,
    remainingHp: game.player.hp,
    recovered,
    damage,
    fights,
    bosses,
    lossStartHp: result === 'gameover' ? round.hp : null,
    lossMaxHp: result === 'gameover' ? round.maxHp : null,
    lossDamage: result === 'gameover' ? damage - round.damage : null
  };
}

function sample(Game, step, trials) {
  const rows = [];
  for (const [width, height] of courts) {
    for (const level of stages) {
      const runs = Array.from({ length: trials }, (_, index) =>
        play(Game, step, width, height, level, 'balance-' + (index + 1))
      );
      const times = runs.flatMap((r) => r.arrivals).sort((a, b) => a - b);
      const total = (key) => runs.reduce((n, r) => n + r[key], 0);
      const count = (mode) => runs.filter((r) => r.result === mode).length;
      rows.push({
        court: width + 'x' + height,
        level,
        cleared: count('cleared'),
        lost: count('gameover'),
        timeout: count('playing'),
        goals: total('point'),
        damage: total('damage'),
        contacts: total('hit'),
        blocks: total('block'),
        arrivals: times.length,
        medianMs: times[Math.floor(times.length / 2)] ?? null,
        under100ms: times.filter((ms) => ms < 100).length
      });
    }
  }
  return rows;
}

module.exports = { play, campaign, sample };

if (require.main === module) {
  (async () => {
    const { Game } = await import('../src/game.js');
    const { STEP } = await import('../src/timing.js');
    const args = process.argv.slice(2);
    const full = args.includes('--campaign');
    const short = args.includes('--opening');
    const aid = args.includes('--aid');
    assert.ok(!(full && short), 'Choose either --campaign or --opening.');
    assert.ok(
      !aid || full || short,
      'Use --aid with --campaign or --opening to measure recovery between fights.'
    );
    const counts = args.filter((arg) => !['--json', '--opening', '--campaign', '--aid'].includes(arg));
    const trials = Number(counts[0] ?? (full ? 1 : 3));
    assert.ok(counts.length <= 1, 'Provide one trial count.');
    assert.ok(Number.isInteger(trials) && trials >= 1 && trials <= 32, 'Choose 1 to 32 trials per stage.');
    const rows =
      full || short
        ? courts.flatMap(([w, h]) =>
            Array.from({ length: trials }, (_, i) =>
              campaign(Game, STEP, w, h, 'balance-' + (i + 1), full, aid)
            )
          )
        : sample(Game, STEP, trials);
    if (args.includes('--json')) console.log(JSON.stringify(rows));
    else console.table(rows);
  })().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
