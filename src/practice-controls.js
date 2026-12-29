import { CFG } from './config.js';
import { clamp } from './utils.js';

const SERVE_CHARGE = 0.35;
const LESSONS = [
  '1 / 4 · Move the left paddle with arrows, mouse or drag.',
  '2 / 4 · Tilt the paddle with ↶ / ↷ or A / D.',
  '3 / 4 · Choose Backspin or Topspin, or hold A or D.',
  '4 / 4 · Serve the charged ball. Tap Serve or press Space.',
  'Ready. Aim through the gold ring or select Start game.'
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
    if (this.step !== 4) return null;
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
  if (game.bossEnemyServeBall) return 'Opponent serving · Get ready to return the ball.';
  if (practice.active) return LESSONS[practice.step];
  return game.freeServe
    ? 'Your serve · Angle sets direction. Spin curves the ball.'
    : 'Rally · Return the ball to protect your health.';
}

export function installPracticeControls(game, canvas, input) {
  const practice = game.practice;
  const $ = (id) => document.getElementById(id);
  const panel = $('paddleControls'),
    status = $('practiceStatus');
  const spinButtons = [...document.querySelectorAll('[data-spin]')];
  let lastUi = '';
  const sync = () => {
    const key = [
      game.mode,
      game.paused,
      game.freeServe,
      Boolean(game.bossEnemyServeBall),
      game.player?.angleLocked,
      practice.step,
      practice.spin
    ].join('|');
    if (key === lastUi) return;
    lastUi = key;
    $('runButton').hidden = !(game.mode === 'playing' && practice.active);
    const instruction = controlMessage(game);
    if (status.textContent !== instruction) status.textContent = instruction;
    panel.dataset.lesson = practice.active && !game.paused ? String(practice.step + 1) : '';
    $('angleAuto').setAttribute('aria-pressed', String(!game.player?.angleLocked));
    $('serveButton').disabled = !game.freeServe || game.paused || Boolean(game.bossEnemyServeBall);
    $('pauseControl').textContent = game.paused ? 'Resume' : 'Pause';
    $('pauseControl').classList.toggle('resuming', game.paused);
    panel.querySelectorAll('.control-row button').forEach((button) => (button.disabled = game.paused));
    spinButtons.forEach((button) =>
      button.setAttribute('aria-pressed', String(Number(button.dataset.spin) === practice.spin))
    );
  };
  function bind(id, fn) {
    $(id).addEventListener('click', () => {
      fn();
      sync();
    });
  }
  bind('practiceButton', () => {
    input.cancel();
    practice.start();
  });
  bind('runButton', () => {
    input.cancel();
    game.newRun();
    canvas.focus();
  });
  bind('angleLeft', () => practice.tilt(-1));
  bind('angleRight', () => practice.tilt(1));
  bind('angleAuto', () => {
    game.player.angleLocked = false;
  });
  bind('serveButton', () => {
    input.cancel();
    game.launchFreeServe();
    canvas.focus();
  });
  bind('pauseControl', () => {
    input.setPaused(!game.paused);
    if (!game.paused) canvas.focus();
  });
  spinButtons.forEach((button) =>
    button.addEventListener('click', () => {
      practice.spinTo(Number(button.dataset.spin));
      sync();
    })
  );
  return sync;
}
