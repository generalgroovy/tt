import { CFG, Relics } from './config.js';
import { readSetting, writeSetting } from './storage.js';
import { capMods, UPGRADE_RULES } from './upgrade-model.js';

// Store a short history of choices, never a graph of linked blocks or live balls.
// Rebuilding modifiers through the catalogue keeps caps and defaults authoritative.
const KEY = 'qp-round-v1';
const bounded = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;

export function decodeCheckpoint(raw) {
  if (!raw || raw.length > 4096) return null;
  try {
    const { level, score, hp, shield, phaseShields, relics, assisted } = JSON.parse(raw);
    if (
      (assisted !== undefined && typeof assisted !== 'boolean') ||
      !bounded(level, CFG.minLevel + 1, CFG.maxLevel) ||
      !bounded(score, 0, Number.MAX_SAFE_INTEGER) ||
      !bounded(hp, 1, 12) ||
      !bounded(shield, 0, 6) ||
      !bounded(phaseShields, 0, 6) ||
      !Array.isArray(relics) ||
      !relics.length
    )
      return null;
    const start = level - relics.length;
    if (start !== CFG.minLevel && start !== 0) return null;
    for (const [index, id] of relics.entries()) {
      if (id !== 'bonus' && !Relics.some((r) => r.id === id)) return null;
      if (UPGRADE_RULES[id][0] > Math.max(0, start + index)) return null;
    }
    return { level, score, hp, shield, phaseShields, relics, ...(assisted ? { assisted: true } : {}) };
  } catch {
    return null;
  }
}

export function installCheckpoint(game, button) {
  let owned = null;
  function refresh() {
    const saved = decodeCheckpoint(readSetting(KEY));
    button.hidden = !saved;
    if (saved)
      button.textContent =
        'Continue · ' +
        (saved.level < 0 ? 'Training ' + (saved.level + 6) : 'Level ' + saved.level) +
        (saved.assisted ? ' · Aid' : '');
    return saved;
  }
  game.onNewRun = () => {
    owned = null;
  };
  game.onUpgrade = () => {
    const { level, score, player, mods, relics } = game;
    const raw = JSON.stringify({
      level,
      score,
      hp: player.hp,
      shield: mods.shield,
      phaseShields: mods.phaseShields,
      ...(game.assisted ? { assisted: true } : {}),
      relics
    });
    if (writeSetting(KEY, raw)) owned = raw;
    refresh();
  };
  game.onFinish = () => {
    // Ending a different run, or an older tab, must not erase a newer save.
    if (owned && readSetting(KEY) === owned) writeSetting(KEY, '');
    owned = null;
    refresh();
  };
  function resume() {
    if (!['title', 'gameover', 'victory'].includes(game.mode)) return;
    const saved = refresh();
    if (!saved) return;
    game.newRun(false, { recoveryAid: Boolean(saved.assisted) });
    game.campaign.resumed = true;
    owned = readSetting(KEY);
    game.relics = saved.relics;
    for (const id of saved.relics) {
      const reward = Relics.find((item) => item.id === id);
      reward?.apply(game.mods, game);
      capMods(game.mods, game.player);
    }
    game.mods.shield = saved.shield;
    game.mods.phaseShields = saved.phaseShields;
    game.player.hp = Math.min(game.mods.maxHp, saved.hp);
    game.level = saved.level;
    game.score = saved.score;
    game.notes = [];
    game.beginRound();
    game.canvas.focus();
  }
  button.addEventListener('click', resume);
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) refresh();
  });
  refresh();
}
