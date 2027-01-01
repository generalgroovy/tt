import { CFG, Colors } from './config.js';
import { STEP } from './timing.js';

export const FORMATS = {
  duel: {
    name: 'Daily duel',
    short: 'Duel',
    seconds: 60,
    win: 'Boss defeated',
    brief:
      'Beat both boss phases in 60 seconds. The clock starts on your serve. Save time and health for bonus points.'
  },
  rush: {
    name: 'Boss rush',
    short: 'Rush',
    seconds: 90,
    win: 'Three bosses down',
    brief:
      'Defeat three two-phase bosses in 90 seconds. Recover 1 HP between bosses. The next rival serves first.'
  },
  precision: {
    name: 'Precision',
    short: 'Aim',
    seconds: 45,
    win: 'Eight rings hit',
    brief:
      'Hit eight gold rings in 45 seconds. Aim, serve and repeat. The centre scores extra. A miss costs time.'
  },
  survival: {
    name: 'Survival',
    short: 'Survive',
    seconds: 45,
    win: 'You survived',
    brief:
      'Defend for 45 seconds with three lives. The rival serves faster as you play. Watch the pink ball and protect the left side.'
  }
};
export const validFormat = (value) => typeof value === 'string' && Object.hasOwn(FORMATS, value);
export const limitFor = (kind) => Math.round(FORMATS[kind].seconds / STEP);

const rushHp = [3, 5, 7];
export function configureChallenge(g) {
  const d = g.challenge;
  if (d.kind === 'duel' || d.kind === 'rush') {
    g.enemy.hp = g.enemy.maxHp = d.kind === 'duel' ? 7 : rushHp[d.bosses];
  } else if (d.kind === 'survival') {
    g.mods.maxHp = g.player.maxHp = g.player.hp = 3;
  } else {
    nextRing(g);
  }
}

// Once a boss falls, open the next encounter on the same clock, without
// a campaign transition or any draft/checkpoint callbacks.
export function nextBoss(g) {
  g.level = g.challenge.bosses * 10;
  g.mode = 'playing';
  g.levelClearLock = false;
  g.bossPhase = 'offense';
  g.player.hp = Math.min(g.mods.maxHp, g.player.hp + 1);
  g.enemy = g.makeEnemy();
  configureChallenge(g);
  g.fillBlocks();
  g.clampActors();
  g.windUp();
  g.notify('BOSS ' + (g.challenge.bosses + 1) + ' / 3', Colors.gold);
}

function nextRing(g) {
  const d = g.challenge;
  const previous = d.ring?.y ?? g.H / 2;
  const y = previous >= g.H / 2 ? g.rand(0.18, 0.46) : g.rand(0.54, 0.82);
  d.ring = { x: g.W * 0.62, y: g.H * y, r: Math.max(21, g.H * (0.092 - d.targets * 0.004)) };
}

// Interpolate at the gate for both fast shots and near-edge hits.
export function crossRing(g, b) {
  const d = g.challenge,
    t = d.ring;
  if (b.prevX >= t.x || b.x < t.x) return false;
  const y = b.prevY + ((t.x - b.prevX) / (b.x - b.prevX)) * (b.y - b.prevY);
  const gap = Math.abs(y - t.y);
  d.shots++;
  if (gap <= t.r) {
    d.targets++;
    const centre = gap <= t.r / 3;
    if (centre) d.centres++;
    const label = centre ? 'BULLSEYE' : 'ON TARGET';
    d.mark('ring');
    g.addScore(centre ? 400 : 250, t.x, t.y, label);
    g.notify(label, Colors.gold, 0.65);
    g.burst(t.x, t.y, Colors.gold, 12);
    g.cue?.('target');
    if (d.targets < 8) nextRing(g);
  } else {
    d.mark('miss');
    g.combo = 0;
    g.notify(y < t.y ? 'TOO HIGH' : 'TOO LOW', Colors.pink, 0.7);
    g.cue?.('damage', -1);
  }
  g.prepareFreeServe();
  return true;
}

// The serve is telegraphed on the right, with a shorter windup as time runs out.
// Choose both lanes from the gameplay stream, independent of the player's pose.
export function queueFeed(g) {
  const d = g.challenge;
  const progress = d.ticks / d.limit;
  const e = g.enemy;
  const lane = () => g.rand(g.H * 0.17, g.H * 0.83);
  e.y = d.shots ? lane() : g.H / 2;
  e.x = g.W - 50;
  const y = d.shots ? lane() : g.H / 2;
  g.freeServe = true;
  g.freeServeBall = null;
  g.bossEnemyServeBall = {
    x: e.x - 38,
    y: e.y,
    r: CFG.ball.r,
    spin: 0,
    pulse: 0,
    timer: 0.72 - 0.44 * progress,
    aim: Math.atan2(y - e.y, e.x - 38 - Math.min(70, g.W / 4)),
    speed: 630 + progress * 640
  };
  d.shots++;
}

export function results(d) {
  if (d.kind === 'precision')
    return [
      ['Rings', d.targets + '/8'],
      ['Centres', d.centres],
      ['Shots', d.shots]
    ];
  if (d.kind === 'survival')
    return [
      ['Returns', d.returns],
      ['Misses', d.damage],
      ['Survived', Math.floor(d.ticks * STEP) + 's']
    ];
  return [
    ['Returns', d.returns],
    d.kind === 'rush' ? ['Bosses', d.bosses + '/3'] : ['Blocks', d.breaks],
    ['Time left', d.seconds + 's']
  ];
}
