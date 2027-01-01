import { FORMATS, validFormat, limitFor, nextBoss, queueFeed } from './challenges.js';
import { STEP } from './timing.js';

export const COURTS = {
  wide: [864, 432],
  tall: [360, 520]
};
const validCourt = (court) => typeof court === 'string' && Object.hasOwn(COURTS, court);
export const DUEL_TICKS = Math.round(60 / STEP);
export const RULESET = 1;
export const dayCode = (date = new Date()) => date.toISOString().slice(0, 10).replaceAll('-', '');
export function cleanCode(text) {
  const code = typeof text === 'string' ? text.trim() : '';
  return /^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/.test(code) ? code.toUpperCase() : '';
}

export function readLink(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const code = cleanCode(params.get('duel'));
  const court = params.get('court');
  const kind = params.get('mode') ?? 'duel';
  if (!code || !validCourt(court) || !validFormat(kind)) return null;
  return kind === 'duel' ? { code, court } : { code, court, kind };
}

// A replay stores the pose the simulation actually saw, not raw events.
// This keeps it portable across input methods and independent of frame rate.
function sample(g, tick) {
  const p = g.player;
  return [tick, p.x, p.y, p.angle, g.spinIntent, p.stamina, p.wait, Number(p.angleLocked)];
}
function applyPose(g, pose) {
  const p = g.player;
  p.oldX = p.x;
  p.oldY = p.y;
  [, p.x, p.y, p.angle, g.spinIntent, p.stamina, p.wait] = pose;
  p.angleLocked = Boolean(pose[7]);
  p.vx = (p.x - p.oldX) / STEP;
  p.vy = (p.y - p.oldY) / STEP;
}

export const MARKS = {
  hit: 'Return',
  point: 'Point',
  shield: 'Shield',
  hurt: 'Health lost',
  phase: 'Boss serve',
  boss: 'Boss cleared',
  ring: 'Target hit',
  miss: 'Missed ring'
};

function validEvents(list, ticks, valid) {
  let prev = -1;
  return (
    Array.isArray(list) &&
    list.length <= 512 &&
    list.every((entry) => {
      if (!Array.isArray(entry) || entry.length !== 2) return false;
      const [t, value] = entry;
      if (!Number.isInteger(t) || t < 0 || t <= prev || t > ticks || !valid(value)) return false;
      prev = t;
      return true;
    })
  );
}

export function decodeReplay(raw) {
  if (typeof raw !== 'string' || raw.length > 1500000) return null;
  try {
    const data = JSON.parse(raw);
    const {
      version,
      code,
      court,
      frames,
      ticks,
      score,
      outcome,
      kind = 'duel',
      marks = [],
      launches = []
    } = data;
    if (
      !validFormat(kind) ||
      !validEvents(marks, ticks, (v) => typeof v === 'string' && Object.hasOwn(MARKS, v)) ||
      !validEvents(launches, ticks, (v) => Number.isFinite(v) && Math.abs(v) <= 1.18) ||
      (launches.length && (kind !== 'precision' || launches[0][0] === 0))
    )
      return null;
    const limit = limitFor(kind);
    if (
      version !== RULESET ||
      !code ||
      cleanCode(code) !== code ||
      !validCourt(court) ||
      (outcome === 'time' && ticks !== limit) ||
      !Number.isInteger(ticks) ||
      ticks < 1 ||
      ticks > limit ||
      !Number.isSafeInteger(score) ||
      score < 0 ||
      !['win', 'loss', 'time'].includes(outcome) ||
      !Array.isArray(frames) ||
      !frames.length ||
      frames.length > ticks + 1
    )
      return null;
    const [w, h] = COURTS[court];
    let last = -1;
    for (const pose of frames) {
      if (!Array.isArray(pose) || pose.length !== 8 || !pose.every(Number.isFinite)) return null;
      const [t, x, y, angle, spin, energy, wait, lock] = pose;
      if (
        !Number.isInteger(t) ||
        t <= last ||
        t > ticks ||
        (last < 0 && t !== 0) ||
        x < 0 ||
        x > w / 3 ||
        y < 0 ||
        y > h ||
        Math.abs(angle) > Math.PI ||
        Math.abs(spin) > 1.18 ||
        energy < 0 ||
        energy > 1 ||
        wait < 0 ||
        wait > 1 ||
        (lock !== 0 && lock !== 1)
      )
        return null;
      last = t;
    }
    return { version, code, court, kind, ticks, score, outcome, frames, marks, launches };
  } catch {
    return null;
  }
}

export class Duel {
  constructor({ code, court, replay = null, kind = replay?.kind ?? 'duel' }) {
    if (!validFormat(kind)) throw Error('Invalid challenge format');
    if (!code || cleanCode(code) !== code || !validCourt(court)) throw Error('Invalid duel');
    this.code = code;
    this.court = court;
    [this.width, this.height] = COURTS[court];
    this.kind = kind;
    this.rules = FORMATS[kind];
    this.limit = limitFor(kind);
    this.seed = kind + '-' + RULESET + '-' + court + '-' + code;
    this.simple = kind === 'survival' || kind === 'precision';
    this.targets = this.centres = this.shots = this.bosses = this.damage = 0;
    this.marks = [];
    this.launches = [];
    this.nextLaunch = 0;
    this.ticks = 0;
    this.frames = [];
    this.index = 0;
    this.replay = replay;
    this.rate = 1;
    this.started = false;
    this.returns = 0;
    this.breaks = 0;
  }
  get seconds() {
    return Math.ceil((this.limit - this.ticks) * STEP);
  }
  mark(label) {
    if (this.replay || this.marks.length >= 512) return;
    if (this.marks.at(-1)?.[0] === this.ticks) this.marks.pop();
    this.marks.push([this.ticks, label]);
  }
  serve(g) {
    if (this.started) {
      if (!this.replay && this.kind === 'precision') this.launches.push([this.ticks, g.spinIntent]);
      return;
    }
    if (this.replay) applyPose(g, this.replay.frames[0]);
    else this.frames.push(sample(g, 0));
    this.started = true;
  }
  playerStep(g, dt) {
    this.ticks++;
    if (this.replay) {
      const poses = this.replay.frames;
      if (poses[this.index + 1]?.[0] === this.ticks) this.index++;
      applyPose(g, poses[this.index]);
    } else {
      g.updatePlayer(dt);
      const pose = sample(g, this.ticks);
      const previous = this.frames.at(-1);
      if (pose.some((v, i) => i && previous[i] !== v)) this.frames.push(pose);
    }
  }
  afterStep(g) {
    const expired = this.ticks >= this.limit;
    if (this.kind === 'precision' && this.replay) {
      const shot = this.replay.launches?.[this.nextLaunch];
      if (shot && shot[0] === this.ticks) {
        this.nextLaunch++;
        g.spinIntent = shot[1];
        g.launchFreeServe();
      }
    }
    const lost = g.mode === 'gameover';
    let win = g.mode === 'cleared';
    if (this.kind === 'rush' && win) {
      this.bosses++;
      this.mark('boss');
      win = this.bosses === 3;
      if (!win && !expired) nextBoss(g);
    }
    if (this.kind === 'precision') win = this.targets >= 8;
    if (this.kind === 'survival') {
      win = expired && !lost;
      if (!expired && !lost && !g.balls.length && !g.bossEnemyServeBall) queueFeed(g);
    }
    if (!win && !lost && !expired && (!this.replay || this.ticks < this.replay.ticks)) return;
    this.outcome = win ? 'win' : lost ? 'loss' : 'time';
    this.bonus = win
      ? this.seconds * 50 +
        (this.kind === 'precision' ? 0 : g.player.hp * 100) +
        (this.kind === 'survival' ? 1000 : 0)
      : 0;
    g.score += this.bonus;
    g.mode = 'duel-result';
    if (this.replay) {
      this.matched =
        this.ticks === this.replay.ticks &&
        this.outcome === this.replay.outcome &&
        g.score === this.replay.score;
    }
  }
  recording(score) {
    return {
      version: RULESET,
      kind: this.kind,
      marks: this.marks,
      launches: this.launches,
      code: this.code,
      court: this.court,
      frames: this.frames,
      score,
      ticks: this.ticks,
      outcome: this.outcome
    };
  }
}
