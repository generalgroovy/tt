import { installReview } from './campaign.js';
import { installReplay, advanceSeek } from './replay-controls.js';
import { installDuels } from './duel-controls.js';
import { installCheckpoint } from './checkpoint.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { installInput } from './input.js';
import { installPracticeControls } from './practice-controls.js';
import { installUpgradeControls } from './upgrade-controls.js';
import { installSound } from './audio.js';
import { createClock } from './timing.js';
import { installCues, installSettings, syncRecord, syncScoreboard } from './interface.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const game = new Game(canvas, $('actionButton'));
const renderer = new Renderer(game, canvas.getContext('2d'));
const input = installInput(game, canvas, $('actionButton'));
const syncControls = installPracticeControls(game, canvas, input);
const syncUpgrades = installUpgradeControls(game, canvas);
const advance = createClock(game);
game.cue = installCues(game, installSound($('soundButton')));
installSettings(game, input);
installReview(game);
installCheckpoint(game, $('continueButton'));
const syncPlayback = installReplay(game, input);
const showResult = installDuels(game, input, returnHome);

let lastMode,
  dirty = true;
game.redraw = () => {
  dirty = true;
};
let previousViewport,
  starting = false;
function resize() {
  const area = $('field').getBoundingClientRect();
  if (!area.width || !area.height) return;
  const wide = window.innerWidth > window.innerHeight;
  if (
    previousViewport !== undefined &&
    previousViewport !== wide &&
    game.mode === 'playing' &&
    (!game.freeServe || game.challenge?.started) &&
    !game.practiceMode &&
    !starting
  )
    input.setPaused(true);
  previousViewport = wide;
  if (game.challenge) {
    // The logical court is fixed for the challenge and its recording, even on rotation.
    const { width, height } = game.challenge;
    const scale = Math.min(area.width / width, area.height / height);
    canvas.style.width = width * scale + 'px';
    canvas.style.height = height * scale + 'px';
    game.resize(width, height, scale * (window.devicePixelRatio || 1));
    dirty = true;
    return;
  }
  canvas.style.width = '';
  canvas.style.height = '';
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
  starting = true;
  resize();
  starting = false;
  canvas.focus({ preventScroll: true });
};
function syncMode() {
  if (game.mode === lastMode) return;
  lastMode = game.mode;
  document.body.dataset.mode = game.mode;
  // beforeRound already cleared old input. A new key may be held by the
  // time this first animation frame runs, especially after Practice opens.
  if (game.mode !== 'playing') input.cancel();
  const home = ['title', 'victory', 'gameover'].includes(game.mode);
  $('home').hidden = !home;
  $('match').hidden = home || game.mode === 'upgrade';
  if (home) {
    if (game.mode !== 'title') game.archiveRun?.(game.mode);
    syncRecord(game);
    $('result').hidden = game.mode === 'title';
    const end = game.mode === 'victory' ? 'Victory' : 'Run ended';
    $('result').textContent =
      game.mode === 'title' ? '' : game.err || end + '  ·  ' + game.score.toLocaleString('en') + ' points';
    if (game.mode !== 'title') $('actionButton').focus();
  } else if (game.mode === 'duel-result') {
    showResult();
  } else if (game.mode === 'playing') {
    resize();
  }
  dirty = true;
}

function returnHome() {
  if (game.mode === 'playing') game.archiveRun?.('left');
  game.saveBest();
  game.paused = false;
  game.challenge = null;
  game.mode = 'title';
  game.syncButton();
  syncMode();
  $('actionButton').focus();
}
$('menuButton').addEventListener('click', () => {
  if (game.paused) returnHome();
});
$('switchDrill').addEventListener('click', () => {
  if (!game.paused || !game.practiceMode) return;
  input.cancel();
  if (game.practice.drill) game.practice.start();
  else game.practice.startDrill();
  canvas.focus();
});
new ResizeObserver(resize).observe($('field'));
window.addEventListener('resize', resize);

// Static screens skip all canvas work. A single frame owner survives restarts.
function frame(now) {
  try {
    syncMode();
    if (advanceSeek(game)) dirty = true;
    const steps = advance(now, game.challenge?.replay ? game.challenge.rate : game.speed);
    syncMode();
    syncControls();
    syncPlayback();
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
// The menu can paint before nested modules arrive, especially in an iframe.
// Enable only the six launch controls once the court and its listeners are ready.
for (const id of [
  'infoButton',
  'soundButton',
  'fullscreen',
  'actionButton',
  'duelButton',
  'practiceButton'
]) {
  $(id).disabled = false;
}
requestAnimationFrame(frame);
