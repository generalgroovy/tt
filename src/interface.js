import { readSetting, writeSetting } from './storage.js';

const $ = (id) => document.getElementById(id);
const put = (id, value) => {
  const element = $(id);
  if (element.textContent !== value) element.textContent = value;
};

export function installSettings(game, input) {
  const info = $('infoPanel');
  $('infoButton').addEventListener('click', () => {
    input.setPaused(true);
    const tip = $('fieldNote');
    tip.hidden = game.mode !== 'playing' || game.practiceMode;
    if (!tip.hidden) tip.textContent = game.scale().name + ' · ' + (game.dialogue?.text || game.scale().text);
    info.showModal();
    info.scrollTop = 0;
  });
  for (const [id, key] of [
    ['relativeDrag', 'qp-relative'],
    ['contrast', 'qp-contrast']
  ]) {
    const field = $(id);
    game[id] = field.checked = readSetting(key) === '1';
    field.addEventListener('change', () => {
      game[id] = field.checked;
      writeSetting(key, field.checked ? '1' : '0');
      game.redraw?.();
    });
  }
  const skip = $('skipIntro');
  skip.checked = game.skipIntro;
  skip.addEventListener('change', () => {
    if (skip.checked !== game.skipIntro) game.toggleSkipIntro();
  });
  const motion = $('reducedMotion');
  const pref = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  game.reducedMotion = motion.checked = readSetting('qp-motion', pref ? 'reduced' : 'full') === 'reduced';
  motion.addEventListener('change', () => {
    game.reducedMotion = motion.checked;
    game.redraw?.();
    writeSetting('qp-motion', motion.checked ? 'reduced' : 'full');
  });
  const speed = $('speed');
  const saved = readSetting('qp-speed');
  speed.value = ['0.6', '0.8', '1'].includes(saved) ? saved : '1';
  game.speed = Number(speed.value);
  speed.addEventListener('change', () => {
    game.speed = Number(speed.value);
    writeSetting('qp-speed', game.speed);
  });
  const full = $('fullscreen');
  full.hidden = !document.fullscreenEnabled;
  full.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      full.hidden = true;
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const active = Boolean(document.fullscreenElement);
    full.title = active ? 'Exit fullscreen' : 'Enter fullscreen';
    full.setAttribute('aria-label', full.title);
    full.querySelector('use').setAttribute('href', active ? '#shrink' : '#expand');
  });
}

export function roundName(g) {
  if (g.challenge)
    return (
      (g.challenge.replay ? 'Replay' : g.bossPhase === 'defense' ? 'Defend' : 'Duel') +
      ' · ' +
      g.challenge.seconds +
      's'
    );
  if (g.practice.drill) return 'Returns';
  if (g.practiceMode) return 'Practice';
  if (g.level < 0) return 'Training ' + (g.level + 6) + '/5';
  if (g.isBossLevel()) return 'Boss ' + g.level + ' · ' + (g.bossPhase === 'defense' ? 'Defend' : 'Attack');
  return 'Level ' + g.level;
}

export function syncScoreboard(g) {
  const practice = g.practiceMode;
  const replay = g.challenge?.replay;
  const playback = $('playback');
  if (playback.hidden === Boolean(replay)) playback.hidden = !replay;
  if (replay) $('timeline').value = g.challenge.ticks / replay.ticks;
  put('round', roundName(g));
  put(
    'score',
    g.practice.drill
      ? g.practice.drill.hits + ' / 10'
      : practice
        ? 'Targets ' + g.practice.targets
        : String(g.score).padStart(6, '0')
  );
  put('selfHp', practice ? '∞' : String(g.player.hp) + '/' + g.mods.maxHp);
  put('rivalHp', practice ? '∞' : String(Math.max(0, g.enemy.hp)) + '/' + g.enemy.maxHp);
  const self = (100 * g.player.hp) / g.mods.maxHp + '%';
  const rival = (100 * Math.max(0, g.enemy.hp)) / g.enemy.maxHp + '%';
  if ($('selfBar').style.width !== self) $('selfBar').style.width = self;
  if ($('rivalBar').style.width !== rival) $('rivalBar').style.width = rival;
  const shieldCount = g.mods.phaseShields + g.mods.shield;
  const report = g.practice.drill
    ? g.practice.drill.hits + ' returns in ' + g.practice.drill.attempts + ' shots'
    : practice
      ? 'Practice. Targets ' + g.practice.targets
      : (g.challenge ? 'Duel ' + g.bossPhase : roundName(g)) +
        '. Your health ' +
        g.player.hp +
        '. Rival ' +
        Math.max(0, g.enemy.hp) +
        '. Shields ' +
        shieldCount;
  put('announcer', report);
  $('switchDrill').hidden = !(g.paused && practice);
  put('switchDrill', g.practice.drill ? 'Aim practice' : 'Return drill');
  const clear = g.mode === 'cleared';
  if ($('curtain').hidden === (g.paused || clear)) $('curtain').hidden = !g.paused && !clear;
  if ($('menuButton').hidden === g.paused) $('menuButton').hidden = !g.paused;
  put(
    'menuButton',
    g.challenge ? 'Leave duel' : practice ? 'Return to menu' : 'End rally and return to menu'
  );
  put('stateLabel', clear ? 'Round clear' + (g.recovered ? ' · +' + g.recovered + ' HP' : '') : 'Paused');
  const note = g.notes.at(-1),
    shield = g.mods.phaseShields + g.mods.shield;
  const load = Math.round((Math.abs(g.spinIntent) / 1.18) * 100);
  const detail = load ? 'Spin ' + load + '%' : shield ? 'Shield ×' + shield : '';
  put('eventText', g.paused || practice ? '' : note?.text || detail);
}
