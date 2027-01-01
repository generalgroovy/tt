import { readSetting, writeSetting } from './storage.js';

const $ = (id) => document.getElementById(id);
const put = (id, value) => {
  const element = $(id);
  if (element.textContent !== value) element.textContent = value;
};

// Audio and captions receive the same semantic cue, even on a silent device.
// A brief priority window keeps routine points from hiding a boss warning.
export function installCues(game, sound) {
  const words = {
    warning: 'Boss serving',
    shield: 'Shield used',
    damage: 'Health lost',
    target: 'On target',
    point: 'Point scored'
  };
  return (name, ...args) => {
    sound?.(name, ...args);
    if (!game.captions || !words[name]) return;
    if (name === 'point' && game.caption?.urgent && game.caption.until > game.clock) return;
    const miss = name === 'damage' && (game.practiceMode || game.challenge?.kind === 'precision');
    game.caption = { text: miss ? 'Missed' : words[name], until: game.clock + 0.9, urgent: name !== 'point' };
  };
}

export function syncRecord(game) {
  const aid = game.recoveryAid;
  put('recordType', aid ? 'Best with recovery' : 'Best score');
  put('bestScore', String(aid ? game.assistedBest : game.best).padStart(6, '0'));
}

export function installSettings(game, input) {
  const info = $('infoPanel');
  $('infoButton').addEventListener('click', () => {
    input.setPaused(true);
    const tip = $('fieldNote');
    $('openReview').hidden = !game.reviewAvailable;
    tip.hidden = game.mode !== 'playing' || game.practiceMode;
    if (!tip.hidden)
      tip.textContent =
        game.challenge?.rules.brief ?? game.scale().name + ' · ' + (game.dialogue?.text || game.scale().text);
    info.showModal();
    info.scrollTop = 0;
  });
  for (const [id, key] of [
    ['captions', 'qp-captions'],
    ['recoveryAid', 'qp-recovery'],
    ['contrast', 'qp-contrast']
  ]) {
    const field = $(id);
    game[id] = field.checked = readSetting(key) === '1';
    field.addEventListener('change', () => {
      game[id] = field.checked;
      writeSetting(key, field.checked ? '1' : '0');
      if (id === 'recoveryAid') syncRecord(game);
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
  if (g.challenge) {
    const d = g.challenge;
    let name = d.rules.short;
    if (d.kind === 'rush') name = 'Boss ' + Math.min(d.bosses + 1, 3) + '/3';
    if (d.replay) name = 'Replay';
    else if (d.kind === 'duel' && g.bossPhase === 'defense') name = 'Defend';
    return name + ' · ' + d.seconds + 's';
  }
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
  const d = g.challenge;
  const caption = g.captions && g.caption && g.caption.until > g.clock && !g.paused;
  if ($('cueCaption').hidden === Boolean(caption)) $('cueCaption').hidden = !caption;
  put('cueCaption', caption ? g.caption.text : '');
  const rings = d?.kind === 'precision',
    survival = d?.kind === 'survival';
  const review = Boolean(replay);
  if ($('curtain').classList.contains('review') !== review) $('curtain').classList.toggle('review', review);
  put('round', roundName(g));
  put(
    'score',
    g.practice.drill
      ? g.practice.drill.hits + ' / 10'
      : practice
        ? 'Targets ' + g.practice.targets
        : String(g.score).padStart(6, '0')
  );
  put('selfHp', practice || rings ? '∞' : String(g.player.hp) + '/' + g.mods.maxHp);
  put('rivalLabel', rings ? 'Rings' : survival ? 'Returns' : 'Rival');
  put(
    'rivalHp',
    rings
      ? d.targets + '/8'
      : survival
        ? String(d.returns)
        : practice
          ? '∞'
          : String(Math.max(0, g.enemy.hp)) + '/' + g.enemy.maxHp
  );
  const self = (100 * g.player.hp) / g.mods.maxHp + '%';
  const rival = rings
    ? (100 * d.targets) / 8 + '%'
    : survival
      ? (100 * d.ticks) / d.limit + '%'
      : (100 * Math.max(0, g.enemy.hp)) / g.enemy.maxHp + '%';
  if ($('selfBar').style.width !== self) $('selfBar').style.width = self;
  if ($('rivalBar').style.width !== rival) $('rivalBar').style.width = rival;
  const shieldCount = g.mods.phaseShields + g.mods.shield;
  const report = g.practice.drill
    ? g.practice.drill.hits + ' returns in ' + g.practice.drill.attempts + ' shots'
    : practice
      ? 'Practice. Targets ' + g.practice.targets
      : rings
        ? 'Rings hit ' + d.targets + ' of eight'
        : survival
          ? 'Returns ' + d.returns + '. Lives ' + g.player.hp
          : (d ? d.rules.name + ' ' + g.bossPhase : roundName(g)) +
            '. Your health ' +
            g.player.hp +
            '. Rival ' +
            Math.max(0, g.enemy.hp) +
            '. Shields ' +
            shieldCount;
  put('announcer', report);
  $('reviewNow').hidden = !(g.paused && g.campaign?.current);
  $('switchDrill').hidden = !(g.paused && practice);
  put('switchDrill', g.practice.drill ? 'Aim practice' : 'Return drill');
  const clear = g.mode === 'cleared';
  if ($('curtain').hidden === (g.paused || clear)) $('curtain').hidden = !g.paused && !clear;
  if ($('menuButton').hidden === g.paused) $('menuButton').hidden = !g.paused;
  put(
    'menuButton',
    replay
      ? 'Exit replay'
      : g.challenge
        ? d.kind === 'duel'
          ? 'Leave duel'
          : 'Leave challenge'
        : practice
          ? 'Return to menu'
          : 'End rally and return to menu'
  );
  put('stateLabel', clear ? 'Round clear' + (g.recovered ? ' · +' + g.recovered + ' HP' : '') : 'Paused');
  const note = g.notes.at(-1),
    shield = g.mods.phaseShields + g.mods.shield;
  const load = Math.round((Math.abs(g.spinIntent) / 1.18) * 100);
  const detail = load ? 'Spin ' + load + '%' : shield ? 'Shield ×' + shield : '';
  const context =
    replay && d.seekTo != null
      ? 'Seeking…'
      : replay
        ? d.rules.name
        : g.assisted && !d && !practice && (g.paused || g.freeServe)
          ? 'Recovery on'
          : '';
  put('eventText', context || (g.paused || practice ? '' : note?.text || detail));
}
