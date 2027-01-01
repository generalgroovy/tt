import { CFG } from './config.js';
import { clamp } from './utils.js';

const SERVE_CHARGE = 0.35;
const LESSONS = [
  '1 / 4 · Move the left paddle with arrows, mouse or drag.',
  '2 / 4 · Tilt the paddle with ↶ / ↷ or A / D.',
  '3 / 4 · Choose Backspin or Topspin, or hold A or D.',
  '4 / 4 · Serve the charged ball. Tap Serve or press Space.',
  'Ready. Aim through the gold ring. Pause for return drills.'
];

// Practice shares the regular simulation. The game calls these hooks explicitly
// so there is no second loop, replacement method or hidden practice timer.
export class Practice {
  #game;
  constructor(game) {
    this.#game = game;
    this.reset();
  }
  reset() {
    this.step = -1;
    this.spin = 0;
    this.targets = 0;
    this.drill = null;
  }
  get active() {
    return this.step >= 0;
  }
  start() {
    this.#game.newRun(true);
    this.step = 0;
    this.x = this.#game.player.x;
    this.y = this.#game.player.y;
  }
  startDrill() {
    this.start();
    this.step = 4;
    this.drill = { attempts: 0, hits: 0, last: '' };
  }
  feed() {
    const g = this.#game;
    const d = this.drill;
    if (d.attempts === 10) Object.assign(d, { hits: 0, attempts: 0, last: '' });
    // The same ten feeds, progressing from straight shots to angled returns.
    const lane = [0.5, 0.28, 0.72, 0.35, 0.18, 0.8, 0.42, 0.66, 0.21, 0.76][d.attempts];
    const x = g.W - 98;
    const y = g.H * (d.attempts < 3 ? lane : 1 - lane);
    const speed = 610 + 46 * d.attempts;
    const angle = Math.atan2(g.H * lane - y, x - Math.min(70, g.W / 4));
    g.freeServe = false;
    g.freeServeBall = null;
    g.makeBall(x, y, -speed * Math.cos(angle), speed * Math.sin(angle), 0, 'enemy');
    g.cue?.('serve', 1);
    return true;
  }
  grade(hit) {
    const g = this.#game;
    const d = this.drill;
    d.attempts++;
    d.hits += Number(hit);
    d.last = hit ? 'Returned' : 'Missed';
    if (!hit) g.cue?.('damage', -1);
    g.prepareFreeServe();
  }
  spinTo(value) {
    if (this.#game.paused) return;
    this.spin = clamp(value, -1, 1);
    if (!this.spin) this.#game.spinIntent = 0;
  }
  tilt(direction) {
    const p = this.#game.player;
    if (!p || this.#game.paused) return;
    if (!p.angleLocked) p.manualAngle = p.angle;
    p.angleLocked = true;
    p.manualAngle = clamp(
      p.manualAngle + (direction * Math.PI) / 12,
      -CFG.paddle.maxAngle,
      CFG.paddle.maxAngle
    );
  }
  update() {
    const g = this.#game,
      p = g.player;
    if (this.step === 0 && Math.hypot(p.x - this.x, p.y - this.y) > 25) this.step = 1;
    else if (this.step === 1 && p.angleLocked && Math.abs(p.angle) > 0.15) this.step = 2;
    else if (this.step === 2 && Math.abs(g.spinIntent) > 0.6) {
      this.step = 3;
      g.prepareFreeServe();
    } else if (this.step === 3 && Math.abs(g.spinIntent) < SERVE_CHARGE) this.step = 2;
  }
  onServe() {
    if (this.step === 3 && Math.abs(this.#game.spinIntent) >= SERVE_CHARGE) this.step = 4;
  }
  target() {
    if (this.step !== 4 || this.drill) return null;
    const { W, H } = this.#game;
    return { x: W * 0.62, y: H * [0.5, 0.28, 0.72, 0.4, 0.6][this.targets % 5], r: clamp(H * 0.07, 16, 36) };
  }
  checkTarget(ball) {
    const t = this.target();
    if (!t || ball.prevX >= t.x || ball.x < t.x) return;
    // Interpolate at the gate so a fast shot cannot jump over the target.
    const y = ball.prevY + ((ball.y - ball.prevY) * (t.x - ball.prevX)) / (ball.x - ball.prevX);
    if (Math.abs(t.y - y) > t.r) return;
    this.targets++;
    this.#game.cue?.('target');
    this.#game.burst(t.x, t.y, '#ffdb68', 14);
  }
}

export function installPractice(game) {
  return game.practice;
}

export function controlMessage(game, practice = game.practice) {
  if (game.paused) return 'Paused · Resume when you are ready.';
  const d = game.challenge;
  if (d?.replay) return 'Replay · Seek or choose a key play to pause.';
  if (d?.kind === 'survival')
    return !d.started
      ? 'Start when ready. Defend the left side.'
      : game.bossEnemyServeBall
        ? 'Watch the pink serve.'
        : 'Return the incoming shot.';
  if (d?.kind === 'precision')
    return game.freeServe ? 'Aim through the ring. Serve when ready.' : 'Hit the centre for extra points.';
  if (game.bossEnemyServeBall) return 'Opponent serving · Get ready to return the ball.';
  if (practice.drill) {
    const { attempts, hits, last } = practice.drill;
    if (!game.freeServe) return 'Shot ' + (attempts + 1) + ' / 10 · Return the incoming ball.';
    if (attempts === 10) return hits + ' of 10 returned · Retry or pause to change drills.';
    return attempts
      ? last + ' · Next shot ' + (attempts + 1) + ' / 10. Tap Next or press Space.'
      : 'Defend ten shots from the right. Tap Start or press Space.';
  }
  if (game.relativeDrag && practice.step === 0) return '1 / 4 · Drag anywhere to move the left paddle.';
  if (practice.active) return LESSONS[practice.step];
  return game.freeServe
    ? 'Your serve · Angle sets direction. Spin curves the ball.'
    : 'Rally · Return the ball to protect your health.';
}

export function installPracticeControls(game, canvas, input) {
  const practice = game.practice;
  const doc = canvas.ownerDocument;
  const $ = (id) => doc.getElementById(id);
  const panel = $('paddleControls'),
    status = $('practiceStatus');
  const paddleButtons = [...panel.querySelectorAll('.control-row button')];
  const spinButtons = [...doc.querySelectorAll('[data-spin]')];
  const locked = () => game.paused || Boolean(game.challenge?.replay);
  let lastUi = '';
  const sync = () => {
    const key = [
      game.mode,
      game.paused,
      Boolean(game.challenge?.replay),
      game.challenge?.kind,
      game.challenge?.started,
      game.relativeDrag,
      game.freeServe,
      Boolean(game.bossEnemyServeBall),
      game.player?.angleLocked,
      practice.step,
      practice.drill?.attempts,
      practice.spin
    ].join('|');
    if (key === lastUi) return;
    lastUi = key;
    $('runButton').hidden = !(game.mode === 'playing' && practice.active);
    const instruction = controlMessage(game);
    if (status.textContent !== instruction) status.textContent = instruction;
    panel.dataset.lesson = practice.active && !game.paused ? String(practice.step + 1) : '';
    $('angleAuto').setAttribute('aria-pressed', String(!game.player?.angleLocked));
    $('serveButton').textContent =
      game.challenge?.kind === 'survival'
        ? game.challenge.started
          ? 'Defend'
          : 'Start'
        : practice.drill
          ? practice.drill.attempts === 10
            ? 'Retry'
            : practice.drill.attempts
              ? 'Next'
              : 'Start'
          : 'Serve';
    $('serveButton').disabled = !game.freeServe || locked() || Boolean(game.bossEnemyServeBall);
    $('pauseControl').textContent = game.paused ? 'Resume' : 'Pause';
    $('pauseControl').classList.toggle('resuming', game.paused);
    paddleButtons.forEach((button) => (button.disabled = locked()));
    spinButtons.forEach((button) =>
      button.setAttribute('aria-pressed', String(Number(button.dataset.spin) === practice.spin))
    );
  };
  function bind(button, fn) {
    button.addEventListener('click', () => {
      if (button.disabled) return;
      fn();
      sync();
    });
  }
  function bindPaddle(button, fn) {
    // A replay can start between the last UI sync and a pending click.
    bind(button, () => {
      if (game.mode === 'playing' && !locked()) fn();
    });
  }
  bind($('practiceButton'), () => {
    input.cancel();
    practice.start();
  });
  bind($('runButton'), () => {
    input.cancel();
    game.newRun();
    canvas.focus();
  });
  bindPaddle($('angleLeft'), () => practice.tilt(-1));
  bindPaddle($('angleRight'), () => practice.tilt(1));
  bindPaddle($('angleAuto'), () => {
    game.player.angleLocked = false;
  });
  bindPaddle($('serveButton'), () => {
    input.cancel();
    game.launchFreeServe();
    canvas.focus();
  });
  bind($('pauseControl'), () => {
    input.setPaused(!game.paused);
    if (!game.paused) canvas.focus();
  });
  spinButtons.forEach((button) => bindPaddle(button, () => practice.spinTo(Number(button.dataset.spin))));
  return sync;
}
