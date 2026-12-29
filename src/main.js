import { installCheckpoint } from './checkpoint.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { installInput } from './input.js';
import { installPracticeControls } from './practice-controls.js';
import { installUpgradeControls } from './upgrade-controls.js';
import { installSound } from './audio.js';
import { createClock } from './timing.js';
import { installSettings, syncScoreboard } from './interface.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const game = new Game(canvas, $('actionButton'));
const renderer = new Renderer(game, canvas.getContext('2d'));
const input = installInput(game, canvas, $('actionButton'));
const syncControls = installPracticeControls(game, canvas, input);
const syncUpgrades = installUpgradeControls(game, canvas);
const advance = createClock(game);
game.cue = installSound($('soundButton'));
installSettings(game, input);
installCheckpoint(game, $('continueButton'));

let lastMode,
  dirty = true;
function resize() {
  const box = canvas.getBoundingClientRect();
  if (!box.width || !box.height) return;
  if (game.W !== Math.round(box.width) || game.H !== Math.round(box.height)) input.cancel();
  game.resize(box.width, box.height, window.devicePixelRatio || 1);
  dirty = true;
}

// Measure before spawning a new field so even the first serve uses this court.
game.beforeRound = () => {
  $('match').hidden = false;
  $('home').hidden = true;
  input.cancel();
  resize();
};
function syncMode() {
  if (game.mode === lastMode) return;
  lastMode = game.mode;
  document.body.dataset.mode = game.mode;
  input.cancel();
  const home = ['title', 'victory', 'gameover'].includes(game.mode);
  $('home').hidden = !home;
  $('match').hidden = home || game.mode === 'upgrade';
  if (home) {
    $('bestScore').textContent = String(game.best).padStart(6, '0');
    $('result').hidden = game.mode === 'title';
    const end = game.mode === 'victory' ? 'Victory' : 'Run ended';
    $('result').textContent =
      game.mode === 'title' ? '' : game.err || end + '  ·  ' + game.score.toLocaleString('en') + ' points';
    if (game.mode !== 'title') $('actionButton').focus();
  } else if (game.mode === 'playing') {
    resize();
    canvas.focus({ preventScroll: true });
  }
  dirty = true;
}

$('menuButton').addEventListener('click', () => {
  if (!game.paused) return;
  game.saveBest();
  game.paused = false;
  game.mode = 'title';
  game.syncButton();
  syncMode();
  $('actionButton').focus();
});
new ResizeObserver(resize).observe($('field'));
window.addEventListener('resize', resize);

// Static screens skip all canvas work. A single frame owner survives restarts.
function frame(now) {
  try {
    syncMode();
    const steps = advance(now, game.speed);
    syncMode();
    syncControls();
    syncUpgrades();
    if (!$('match').hidden) {
      syncScoreboard(game);
      if (dirty || steps) renderer.draw();
      dirty = false;
    }
  } catch (error) {
    console.error(error);
    game.paused = false;
    game.mode = 'gameover';
    game.err = 'Play stopped unexpectedly. Restart to try again.';
    game.syncButton();
    syncMode();
  }
  requestAnimationFrame(frame);
}

game.syncButton();
syncMode();
requestAnimationFrame(frame);
