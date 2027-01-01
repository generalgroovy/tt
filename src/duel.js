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
  return code && validCourt(court) ? { code, court } : null;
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

export function decodeReplay(raw) {
  if (!raw || raw.length > 1200000) return null;
  try {
    const data = JSON.parse(raw);
    const { version, code, court, frames, ticks, score, outcome } = data;
    if (
      version !== RULESET ||
      !code ||
      cleanCode(code) !== code ||
      !validCourt(court) ||
      (outcome === 'time' && ticks !== DUEL_TICKS) ||
      !Number.isInteger(ticks) ||
      ticks < 1 ||
      ticks > DUEL_TICKS ||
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
    return { version, code, court, ticks, score, outcome, frames };
  } catch {
    return null;
  }
}

export class Duel {
  constructor({ code, court, replay = null }) {
    if (!code || cleanCode(code) !== code || !validCourt(court)) throw Error('Invalid duel');
    this.code = code;
    this.court = court;
    [this.width, this.height] = COURTS[court];
    this.seed = 'duel-' + RULESET + '-' + court + '-' + code;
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
    return Math.ceil((DUEL_TICKS - this.ticks) * STEP);
  }
  serve(g) {
    if (this.started) return;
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
    const win = g.mode === 'cleared';
    if (
      !win &&
      g.mode !== 'gameover' &&
      this.ticks < DUEL_TICKS &&
      (!this.replay || this.ticks < this.replay.ticks)
    )
      return;
    this.outcome = win ? 'win' : g.mode === 'gameover' ? 'loss' : 'time';
    this.bonus = win ? this.seconds * 50 + g.player.hp * 100 : 0;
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
      code: this.code,
      court: this.court,
      frames: this.frames,
      score,
      ticks: this.ticks,
      outcome: this.outcome
    };
  }
}
