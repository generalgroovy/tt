import { readSetting, writeSetting } from './storage.js';

const KEY = 'qp-run-review';
const $ = (id) => document.getElementById(id);
const number = (n) => n.toLocaleString('en');
const roundName = (n) => (n < 0 ? 'Training ' + (n + 6) : (n % 10 === 0 ? 'Boss ' : 'Level ') + n);
const integer = (n, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max;

// Statistics start on the first serve. A checkpoint starts a fresh segment.
// The simulation never reads these values to decide a shot or reward.
export class CampaignLog {
  constructor() {
    this.rounds = [];
    this.current = null;
    this.resumed = false;
  }
  serve(g) {
    if (this.current?.level === g.level) return;
    const row = {
      level: g.level,
      hp: g.player.hp,
      endHp: g.player.hp,
      returns: 0,
      misses: 0,
      spikes: 0,
      saves: 0,
      recovered: 0,
      seconds: 0,
      cleared: false,
      speed: g.speed ?? 1,
      court: g.W > g.H ? 'wide' : 'tall'
    };
    this.current = row;
    this.rounds.push(row);
  }
  step(g, dt) {
    if (!this.current) return;
    this.current.seconds += dt;
    if (this.current.speed !== (g.speed ?? 1)) this.current.speed = 0;
    if (this.current.court !== (g.W > g.H ? 'wide' : 'tall')) this.current.court = 'mixed';
  }
  count(name, n = 1) {
    if (this.current) this.current[name] += n;
  }
  clear(g) {
    if (!this.current) return;
    this.current.endHp = g.player.hp;
    this.current.cleared = true;
    this.current.recovered = g.recovered;
  }
  snapshot(g, result) {
    if (!this.current) return null;
    if (!this.current.cleared) this.current.endHp = Math.max(0, g.player.hp);
    return {
      result,
      assisted: g.assisted,
      resumed: this.resumed,
      score: g.score,
      rounds: this.rounds.map((r) => ({ ...r, seconds: Math.round(r.seconds * 10) / 10 }))
    };
  }
}

export function readReport(raw) {
  if (typeof raw !== 'string' || raw.length > 40000) return null;
  try {
    const { result, assisted, resumed, score, rounds } = JSON.parse(raw);
    if (
      !['victory', 'gameover', 'left', 'paused', 'restart'].includes(result) ||
      typeof assisted !== 'boolean' ||
      typeof resumed !== 'boolean' ||
      !integer(score) ||
      !Array.isArray(rounds) ||
      !rounds.length ||
      rounds.length > 106
    )
      return null;
    const filtered = [];
    for (const r of rounds) {
      const { level, hp, endHp, returns, misses, spikes, saves, recovered, seconds, cleared, speed, court } =
        r;
      if (
        !Number.isInteger(level) ||
        level < -5 ||
        level > 100 ||
        (filtered.length && level !== filtered.at(-1).level + 1) ||
        !integer(hp, 12) ||
        !hp ||
        !integer(endHp, 12) ||
        !integer(recovered, 12) ||
        ![returns, misses, spikes, saves].every((n) => integer(n, 1e7)) ||
        typeof cleared !== 'boolean' ||
        !Number.isFinite(seconds) ||
        seconds < 0 ||
        seconds > 1e8 ||
        ![0, 0.6, 0.8, 1].includes(speed) ||
        !['wide', 'tall', 'mixed'].includes(court)
      )
        return null;
      filtered.push({
        level,
        hp,
        endHp,
        returns,
        misses,
        spikes,
        saves,
        recovered,
        seconds,
        cleared,
        speed,
        court
      });
    }
    return { result, assisted, resumed, score, rounds: filtered };
  } catch {
    return null;
  }
}

export function installReview(game) {
  const dialog = $('runReview');
  let last = readReport(readSetting(KEY)),
    shown = null;
  function refresh() {
    game.reviewAvailable = Boolean(last);
    $('openReview').hidden = !last;
    $('openReview').textContent = last && !writeOk ? 'View last run in this tab' : 'View last run';
  }
  let writeOk = true;
  refresh();
  game.archiveRun = (result) => {
    const report = game.campaign?.snapshot(game, result);
    if (!report) return;
    last = report;
    writeOk = writeSetting(KEY, JSON.stringify(last));
    refresh();
  };
  function show(report) {
    if (!report) return;
    shown = report;
    const rows = report.rounds;
    const sum = (key) => rows.reduce((s, r) => s + r[key], 0);
    const lost = sum('misses') + sum('spikes');
    const hardest = rows.reduce((a, b) => (a.misses + a.spikes > b.misses + b.spikes ? a : b));
    const status = {
      gameover: 'Run ended',
      victory: 'Victory',
      paused: 'Paused',
      left: 'Left campaign',
      restart: 'Restarted'
    };
    $('reviewMode').textContent =
      status[report.result] + ' · ' + (report.assisted ? 'Full recovery' : 'Standard');
    $('reviewSummary').textContent =
      number(report.score) +
      ' points · ' +
      rows.filter((r) => r.cleared).length +
      ' rounds cleared ' +
      (report.resumed ? 'since Continue' : 'since starting') +
      ' · ' +
      Math.round(sum('seconds')) +
      's in play';
    $('reviewCounts').textContent =
      sum('returns') + ' returns · ' + sum('saves') + ' shield saves · ' + sum('recovered') + ' HP restored';
    $('reviewHint').textContent = lost
      ? 'Most damage in ' +
        roundName(hardest.level) +
        ' (' +
        (hardest.misses + hardest.spikes) +
        ' HP). ' +
        (sum('spikes') > sum('misses')
          ? 'Watch for spike blocks and look for hazard protection.'
          : 'Try Practice → Pause → Return drill to work on defending.')
      : 'No health lost yet. Keep an eye on incoming shots after a block deflection.';
    const body = $('reviewRows');
    body.replaceChildren();
    for (const row of [...rows].reverse()) {
      const tr = document.createElement('tr');
      for (const value of [
        roundName(row.level),
        row.hp + ' → ' + row.endHp,
        row.returns,
        row.misses,
        row.spikes
      ]) {
        const cell = document.createElement(tr.childElementCount ? 'td' : 'th');
        cell.textContent = value;
        tr.append(cell);
      }
      body.append(tr);
    }
    $('paceRating').value = '';
    dialog.showModal();
    dialog.scrollTop = 0;
    $('reviewTable').scrollTop = 0;
  }
  $('openReview').addEventListener('click', () => show(last));
  $('reviewNow').addEventListener('click', () => show(game.campaign?.snapshot(game, 'paused')));
  $('saveReview').addEventListener('click', () => {
    if (!shown) return;
    const data = { ...shown, pace: $('paceRating').value || null };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quantum-pong-run.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
}
